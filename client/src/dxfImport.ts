// Importação da base da Embasa (6): parser DXF ASCII no cliente para usar
// a rede existente do entorno como camada de referência sob o croqui.
// Lê LINE, LWPOLYLINE, POLYLINE/VERTEX, CIRCLE, ARC (aproximado), TEXT/
// MTEXT e INSERT simples (expandindo a geometria do bloco quando a
// definição está no arquivo). DWG binário não é lido no navegador: o
// usuário exporta DXF ASCII no AutoCAD (Salvar como → DXF).

import type { BaseImportada, EntidadeBase } from "./melhorias";

export const LIMITE_DXF_MB = 8;
const MAX_ENTIDADES = 2500;
const MAX_PONTOS_TOTAL = 45000;
const MAX_PONTOS_ENTIDADE = 2000;

interface ParDxf {
  codigo: number;
  valor: string;
}

function decodificarTextoDxf(texto: string): string {
  return texto
    .replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/\\P/g, " ")
    .replace(/\{\\[^;]*;/g, "")
    .replace(/[{}]/g, "")
    .trim();
}

interface EntidadeBruta {
  tipo: string;
  pares: ParDxf[];
  vertices?: ParDxf[][];
}

function agruparEntidades(pares: ParDxf[], secaoAlvo: string): EntidadeBruta[] {
  const entidades: EntidadeBruta[] = [];
  let secao = "";
  let atual: EntidadeBruta | null = null;
  let verticeAtual: ParDxf[] | null = null;
  for (let i = 0; i < pares.length; i++) {
    const par = pares[i] as ParDxf;
    if (par.codigo === 0 && par.valor === "SECTION") {
      secao = pares[i + 1]?.valor ?? "";
      continue;
    }
    if (par.codigo === 0 && par.valor === "ENDSEC") {
      if (atual && secao === secaoAlvo) entidades.push(atual);
      atual = null;
      secao = "";
      continue;
    }
    if (secao !== secaoAlvo) continue;
    if (par.codigo === 0) {
      if (par.valor === "VERTEX" && atual?.tipo === "POLYLINE") {
        verticeAtual = [];
        atual.vertices = atual.vertices ?? [];
        atual.vertices.push(verticeAtual);
        continue;
      }
      if (par.valor === "SEQEND") {
        verticeAtual = null;
        continue;
      }
      if (atual) entidades.push(atual);
      atual = { tipo: par.valor, pares: [] };
      verticeAtual = null;
      continue;
    }
    if (verticeAtual) verticeAtual.push(par);
    else if (atual) atual.pares.push(par);
  }
  if (atual && secao === secaoAlvo) entidades.push(atual);
  return entidades;
}

const numDe = (pares: ParDxf[], codigo: number, padrao = 0): number => {
  const par = pares.find((p) => p.codigo === codigo);
  const n = par ? Number(par.valor) : NaN;
  return Number.isFinite(n) ? n : padrao;
};
const textoDe = (pares: ParDxf[], codigo: number): string =>
  pares.find((p) => p.codigo === codigo)?.valor ?? "";
const layerDe = (pares: ParDxf[]): string => textoDe(pares, 8).trim() || "0";
const r2 = (v: number) => Math.round(v * 100) / 100;

function converterEntidade(bruta: EntidadeBruta): EntidadeBase | null {
  const { tipo, pares } = bruta;
  const layer = layerDe(pares);
  if (tipo === "LINE") {
    return {
      tipo: "linha",
      layer,
      pontos: [
        [r2(numDe(pares, 10)), r2(numDe(pares, 20))],
        [r2(numDe(pares, 11)), r2(numDe(pares, 21))],
      ],
    };
  }
  if (tipo === "LWPOLYLINE") {
    const pontos: [number, number][] = [];
    let x: number | null = null;
    for (const par of pares) {
      if (par.codigo === 10) x = Number(par.valor);
      else if (par.codigo === 20 && x !== null) {
        pontos.push([r2(x), r2(Number(par.valor))]);
        x = null;
        if (pontos.length >= MAX_PONTOS_ENTIDADE) break;
      }
    }
    if (pontos.length < 2) return null;
    return { tipo: "polilinha", layer, pontos, fechada: (numDe(pares, 70) & 1) === 1 };
  }
  if (tipo === "POLYLINE") {
    const pontos = (bruta.vertices ?? [])
      .map((v) => [r2(numDe(v, 10)), r2(numDe(v, 20))] as [number, number])
      .slice(0, MAX_PONTOS_ENTIDADE);
    if (pontos.length < 2) return null;
    return { tipo: "polilinha", layer, pontos, fechada: (numDe(pares, 70) & 1) === 1 };
  }
  if (tipo === "CIRCLE") {
    const raio = numDe(pares, 40);
    if (raio <= 0) return null;
    return {
      tipo: "circulo",
      layer,
      pontos: [[r2(numDe(pares, 10)), r2(numDe(pares, 20))]],
      raio: r2(raio),
    };
  }
  if (tipo === "ARC") {
    const cx = numDe(pares, 10);
    const cy = numDe(pares, 20);
    const raio = numDe(pares, 40);
    let ini = numDe(pares, 50);
    let fim = numDe(pares, 51);
    if (raio <= 0) return null;
    if (fim < ini) fim += 360;
    const pontos: [number, number][] = [];
    const passos = Math.max(4, Math.min(36, Math.ceil((fim - ini) / 10)));
    for (let i = 0; i <= passos; i++) {
      const ang = ((ini + ((fim - ini) * i) / passos) * Math.PI) / 180;
      pontos.push([r2(cx + raio * Math.cos(ang)), r2(cy + raio * Math.sin(ang))]);
    }
    return { tipo: "polilinha", layer, pontos };
  }
  if (tipo === "TEXT" || tipo === "MTEXT") {
    const texto = decodificarTextoDxf(
      tipo === "MTEXT"
        ? pares.filter((p) => p.codigo === 3 || p.codigo === 1).map((p) => p.valor).join("")
        : textoDe(pares, 1),
    );
    if (!texto) return null;
    return {
      tipo: "texto",
      layer,
      pontos: [[r2(numDe(pares, 10)), r2(numDe(pares, 20))]],
      texto: texto.slice(0, 120),
      altura: r2(numDe(pares, 40, 2.5)) || 2.5,
      rotacao: r2(numDe(pares, 50)),
    };
  }
  return null;
}

function transformar(
  entidade: EntidadeBase,
  ox: number,
  oy: number,
  escalaX: number,
  escalaY: number,
  rotacaoGraus: number,
  layerInsert: string,
): EntidadeBase {
  const rad = (rotacaoGraus * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const pontos = entidade.pontos.map(([x, y]) => {
    const sx = x * escalaX;
    const sy = y * escalaY;
    return [r2(ox + sx * cos - sy * sin), r2(oy + sx * sin + sy * cos)] as [number, number];
  });
  return {
    ...entidade,
    layer: entidade.layer === "0" ? layerInsert : entidade.layer,
    pontos,
    raio: entidade.raio ? r2(entidade.raio * Math.abs(escalaX)) : entidade.raio,
    altura: entidade.altura ? r2(entidade.altura * Math.abs(escalaY)) : entidade.altura,
    rotacao: entidade.rotacao !== undefined ? r2(entidade.rotacao + rotacaoGraus) : entidade.rotacao,
  };
}

export interface ResultadoImportacao {
  base: BaseImportada;
  aviso: string;
}

export function importarDxfBase(nomeArquivo: string, conteudo: string): ResultadoImportacao {
  if (/\.dwg$/i.test(nomeArquivo) || /^AC10\d\d/.test(conteudo.slice(0, 6))) {
    throw new Error(
      "Arquivo DWG não é lido no navegador. No AutoCAD, abra o desenho da base e use “Salvar como” → DXF (ASCII), depois importe o .dxf aqui.",
    );
  }
  if (conteudo.startsWith("AutoCAD Binary DXF")) {
    throw new Error(
      "Este é um DXF binário. No AutoCAD, salve novamente como DXF ASCII (o padrão do “Salvar como → DXF”) e importe de novo.",
    );
  }
  const linhas = conteudo.split(/\r\n|\r|\n/);
  const pares: ParDxf[] = [];
  for (let i = 0; i + 1 < linhas.length; i += 2) {
    const codigo = Number((linhas[i] ?? "").trim());
    if (!Number.isInteger(codigo)) {
      throw new Error(
        "Não reconheci o formato deste arquivo como DXF ASCII. Exporte do AutoCAD com “Salvar como” → DXF e tente de novo.",
      );
    }
    pares.push({ codigo, valor: linhas[i + 1] ?? "" });
  }
  if (!pares.some((p) => p.codigo === 0 && p.valor === "SECTION")) {
    throw new Error("Arquivo DXF sem seções reconhecíveis (SECTION). Confira a exportação no AutoCAD.");
  }

  // Definições de bloco (para expandir INSERT simples).
  const blocos = new Map<string, EntidadeBase[]>();
  {
    const brutasBlocos = agruparEntidades(pares, "BLOCKS");
    let blocoAtual = "";
    for (const bruta of brutasBlocos) {
      if (bruta.tipo === "BLOCK") {
        blocoAtual = textoDe(bruta.pares, 2).trim();
        if (blocoAtual && !blocos.has(blocoAtual)) blocos.set(blocoAtual, []);
        continue;
      }
      if (bruta.tipo === "ENDBLK") {
        blocoAtual = "";
        continue;
      }
      if (!blocoAtual || blocoAtual.startsWith("*")) continue;
      const convertida = converterEntidade(bruta);
      if (convertida) blocos.get(blocoAtual)?.push(convertida);
    }
  }

  const brutas = agruparEntidades(pares, "ENTITIES");
  const entidades: EntidadeBase[] = [];
  let ignoradas = 0;
  let truncado = false;
  let totalPontos = 0;
  const empurrar = (e: EntidadeBase): boolean => {
    if (entidades.length >= MAX_ENTIDADES || totalPontos + e.pontos.length > MAX_PONTOS_TOTAL) {
      truncado = true;
      return false;
    }
    entidades.push(e);
    totalPontos += e.pontos.length;
    return true;
  };

  for (const bruta of brutas) {
    if (truncado) break;
    if (bruta.tipo === "INSERT") {
      const nomeBloco = textoDe(bruta.pares, 2).trim();
      const definicao = blocos.get(nomeBloco);
      const ox = numDe(bruta.pares, 10);
      const oy = numDe(bruta.pares, 20);
      if (definicao && definicao.length > 0) {
        const escalaX = numDe(bruta.pares, 41, 1) || 1;
        const escalaY = numDe(bruta.pares, 42, escalaX) || escalaX;
        const rotacao = numDe(bruta.pares, 50);
        for (const parte of definicao) {
          if (!empurrar(transformar(parte, ox, oy, escalaX, escalaY, rotacao, layerDe(bruta.pares)))) break;
        }
      } else {
        // Bloco sem definição no arquivo: marca o ponto com o nome.
        empurrar({
          tipo: "texto",
          layer: layerDe(bruta.pares),
          pontos: [[r2(ox), r2(oy)]],
          texto: nomeBloco || "INSERT",
          altura: 2,
          rotacao: r2(numDe(bruta.pares, 50)),
        });
        ignoradas += 1;
      }
      continue;
    }
    if (bruta.tipo === "ATTRIB" || bruta.tipo === "SEQEND") continue;
    const convertida = converterEntidade(bruta);
    if (convertida) empurrar(convertida);
    else ignoradas += 1;
  }

  if (entidades.length === 0) {
    throw new Error(
      "Nenhuma entidade aproveitável (LINE, LWPOLYLINE, CIRCLE, TEXT, INSERT) foi encontrada na seção ENTITIES deste DXF.",
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of entidades) {
    for (const [x, y] of e.pontos) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  const centroX = (minX + maxX) / 2;
  const centroY = (minY + maxY) / 2;
  const coordenadas: BaseImportada["coordenadas"] =
    centroX >= 100000 && centroX <= 900000 && centroY >= 6000000 && centroY <= 10100000
      ? "utm"
      : "locais";
  const layers = [...new Set(entidades.map((e) => e.layer))].sort();
  const base: BaseImportada = {
    nomeArquivo,
    importadoEm: new Date().toISOString(),
    coordenadas,
    totalEntidades: entidades.length,
    ignoradas,
    truncado,
    layers,
    entidades,
    extensao: { minX: r2(minX), minY: r2(minY), maxX: r2(maxX), maxY: r2(maxY) },
  };
  const aviso =
    `Base importada: ${entidades.length} entidade(s) em ${layers.length} layer(s) ` +
    `(${layers.slice(0, 6).join(", ")}${layers.length > 6 ? "…" : ""}), ` +
    (coordenadas === "utm"
      ? "coordenadas UTM reconhecidas — a camada encaixa no croqui georreferenciado."
      : "coordenadas locais — a camada é ancorada no ponto da intervenção (confira o encaixe; para precisão, exporte a base já em UTM).") +
    (ignoradas ? ` ${ignoradas} entidade(s) não suportada(s) foram ignoradas.` : "") +
    (truncado
      ? ` Arquivo grande: a camada foi limitada a ${MAX_ENTIDADES} entidades/${MAX_PONTOS_TOTAL} pontos para não pesar a ficha — recorte o entorno no AutoCAD e importe de novo se faltar rede.`
      : "");
  return { base, aviso };
}
