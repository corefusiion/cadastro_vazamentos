// Foto da intervenção: compressão/redimensionamento no cliente (para não
// pesar o banco) e leitura de EXIF (data/hora e GPS) de JPEG de celular,
// sem dependência externa.

export interface ExifFoto {
  /** "2026-12-15T10:32" ou "" */
  dataHora: string;
  lat: number;
  lon: number;
}

const vazio: ExifFoto = { dataHora: "", lat: 0, lon: 0 };

/** Lê DateTimeOriginal e GPS do EXIF de um JPEG (APP1/TIFF). */
export async function lerExif(arquivo: File): Promise<ExifFoto> {
  try {
    if (!/jpe?g/i.test(arquivo.type) && !/\.jpe?g$/i.test(arquivo.name)) return vazio;
    const buf = await arquivo.arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return vazio;
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marcador = view.getUint16(offset);
      const tamanho = view.getUint16(offset + 2);
      if (marcador === 0xffe1 && tamanho > 8) {
        const assinatura = String.fromCharCode(
          view.getUint8(offset + 4), view.getUint8(offset + 5),
          view.getUint8(offset + 6), view.getUint8(offset + 7),
        );
        if (assinatura === "Exif") return lerTiff(view, offset + 10);
      }
      if ((marcador & 0xff00) !== 0xff00 || tamanho < 2) break;
      offset += 2 + tamanho;
    }
    return vazio;
  } catch {
    return vazio;
  }
}

function lerTiff(view: DataView, base: number): ExifFoto {
  const resultado: ExifFoto = { ...vazio };
  if (base + 8 > view.byteLength) return resultado;
  const ordem = String.fromCharCode(view.getUint8(base), view.getUint8(base + 1));
  const le = ordem === "II";
  if (!le && ordem !== "MM") return resultado;
  const u16 = (o: number) => view.getUint16(base + o, le);
  const u32 = (o: number) => view.getUint32(base + o, le);
  if (u16(2) !== 42) return resultado;

  const tamanhos: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  interface Entrada { tag: number; tipo: number; qtd: number; valorOffset: number }
  const lerIfd = (offsetIfd: number): Entrada[] => {
    const entradas: Entrada[] = [];
    if (offsetIfd <= 0 || base + offsetIfd + 2 > view.byteLength) return entradas;
    const qtd = u16(offsetIfd);
    for (let i = 0; i < qtd; i++) {
      const o = offsetIfd + 2 + i * 12;
      if (base + o + 12 > view.byteLength) break;
      entradas.push({ tag: u16(o), tipo: u16(o + 2), qtd: u32(o + 4), valorOffset: o + 8 });
    }
    return entradas;
  };
  const dadosOffset = (e: Entrada): number => {
    const total = (tamanhos[e.tipo] ?? 1) * e.qtd;
    return total <= 4 ? e.valorOffset : u32(e.valorOffset);
  };
  const lerTexto = (e: Entrada): string => {
    const o = dadosOffset(e);
    let texto = "";
    for (let i = 0; i < e.qtd && base + o + i < view.byteLength; i++) {
      const c = view.getUint8(base + o + i);
      if (c === 0) break;
      texto += String.fromCharCode(c);
    }
    return texto.trim();
  };
  const lerRacionais = (e: Entrada): number[] => {
    const o = dadosOffset(e);
    const valores: number[] = [];
    for (let i = 0; i < e.qtd; i++) {
      const num = u32(o + i * 8);
      const den = u32(o + i * 8 + 4);
      valores.push(den ? num / den : 0);
    }
    return valores;
  };
  const gpsDecimal = (valores: number[], ref: string): number => {
    if (valores.length < 3) return 0;
    const dec = (valores[0] ?? 0) + (valores[1] ?? 0) / 60 + (valores[2] ?? 0) / 3600;
    return ref === "S" || ref === "W" ? -dec : dec;
  };

  const ifd0 = lerIfd(u32(4));
  let exifIfd: Entrada[] = [];
  let gpsIfd: Entrada[] = [];
  for (const e of ifd0) {
    if (e.tag === 0x8769) exifIfd = lerIfd(u32(e.valorOffset));
    if (e.tag === 0x8825) gpsIfd = lerIfd(u32(e.valorOffset));
    if (e.tag === 0x0132) resultado.dataHora = converterDataExif(lerTexto(e));
  }
  for (const e of exifIfd) {
    if (e.tag === 0x9003) resultado.dataHora = converterDataExif(lerTexto(e)) || resultado.dataHora;
  }
  let latRef = "N";
  let lonRef = "E";
  let latValores: number[] = [];
  let lonValores: number[] = [];
  for (const e of gpsIfd) {
    if (e.tag === 1) latRef = lerTexto(e) || "N";
    if (e.tag === 2) latValores = lerRacionais(e);
    if (e.tag === 3) lonRef = lerTexto(e) || "E";
    if (e.tag === 4) lonValores = lerRacionais(e);
  }
  resultado.lat = gpsDecimal(latValores, latRef);
  resultado.lon = gpsDecimal(lonValores, lonRef);
  if (Math.abs(resultado.lat) > 90 || Math.abs(resultado.lon) > 180) {
    resultado.lat = 0;
    resultado.lon = 0;
  }
  return resultado;
}

function converterDataExif(texto: string): string {
  // "2026:12:15 10:32:05" -> "2026-12-15T10:32"
  const m = texto.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : "";
}

export interface FotoComprimida {
  dataBase64: string;
  mimeType: "image/jpeg";
  largura: number;
  altura: number;
  tamanhoKb: number;
}

/**
 * Redimensiona para no máximo 1280 px no maior lado e recomprime em JPEG
 * (qualidade 0,78) — foto de celular de vários MB vira ~150–350 KB.
 */
export async function comprimirFoto(arquivo: File): Promise<FotoComprimida> {
  const bitmap = await carregarImagem(arquivo);
  const MAX = 1280;
  const escala = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const largura = Math.max(1, Math.round(bitmap.width * escala));
  const altura = Math.max(1, Math.round(bitmap.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível processar a imagem neste navegador.");
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  if ("close" in bitmap) bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.78),
  );
  if (!blob) throw new Error("Não foi possível comprimir a imagem.");
  const dataBase64 = await blobParaBase64(blob);
  return {
    dataBase64,
    mimeType: "image/jpeg",
    largura,
    altura,
    tamanhoKb: Math.round(blob.size / 102.4) / 10,
  };
}

async function carregarImagem(arquivo: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(arquivo);
  } catch {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () =>
          reject(
            new Error(
              "Formato de imagem não reconhecido. Se a foto é HEIC (iPhone), exporte/compartilhe como JPG e tente de novo.",
            ),
          );
        img.src = url;
      });
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  }
}

export function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const resultado = String(leitor.result ?? "");
      resolve(resultado.includes(",") ? resultado.slice(resultado.indexOf(",") + 1) : resultado);
    };
    leitor.onerror = () => reject(new Error("Falha ao ler a imagem."));
    leitor.readAsDataURL(blob);
  });
}

export async function urlParaDataUrl(url: string): Promise<string> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  return `data:${blob.type || "image/jpeg"};base64,${await blobParaBase64(blob)}`;
}

export async function urlParaBytes(url: string): Promise<Uint8Array> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return new Uint8Array(await resp.arrayBuffer());
}

export const dataHoraLocalDe = (d: Date): string => {
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const dataHoraBr = (isoLocal: string): string => {
  const m = isoLocal.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : isoLocal || "—";
};
