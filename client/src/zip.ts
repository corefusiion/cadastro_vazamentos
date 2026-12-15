// Gerador de .zip no cliente (método "store", sem compressão) para baixar
// de uma vez todas as folhas e DXFs de um lote. Sem dependência externa:
// monta os cabeçalhos locais, o diretório central e o registro final
// conforme a especificação ZIP (APPNOTE), com CRC-32 de cada arquivo.

export interface ArquivoZip {
  nome: string;
  /** Texto (folha/DXF/relatório) ou bytes (fotos da intervenção). */
  conteudo: string | Uint8Array;
}

const TABELA_CRC: number[] = (() => {
  const tabela: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela.push(c >>> 0);
  }
  return tabela;
})();

function crc32(dados: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < dados.length; i++) {
    crc = (TABELA_CRC[(crc ^ (dados[i] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Data/hora no formato DOS usado pelo ZIP (resolução de 2 segundos). */
function dataDos(d: Date): { hora: number; data: number } {
  const ano = Math.min(2107, Math.max(1980, d.getFullYear()));
  return {
    hora: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    data: ((ano - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

export function gerarZip(arquivos: ArquivoZip[]): Blob {
  const codificador = new TextEncoder();
  const { hora, data } = dataDos(new Date());
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let deslocamento = 0;

  for (const arquivo of arquivos) {
    const nomeBytes = codificador.encode(arquivo.nome);
    const dados = typeof arquivo.conteudo === "string" ? codificador.encode(arquivo.conteudo) : arquivo.conteudo;
    const crc = crc32(dados);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // assinatura do cabeçalho local
    local.setUint16(4, 20, true); // versão necessária
    local.setUint16(6, 0x0800, true); // flag: nomes em UTF-8
    local.setUint16(8, 0, true); // método 0 = store (sem compressão)
    local.setUint16(10, hora, true);
    local.setUint16(12, data, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, dados.length, true); // tamanho comprimido
    local.setUint32(22, dados.length, true); // tamanho original
    local.setUint16(26, nomeBytes.length, true);
    local.setUint16(28, 0, true); // sem campo extra
    partes.push(new Uint8Array(local.buffer), nomeBytes, dados);

    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true); // assinatura do diretório central
    dir.setUint16(4, 20, true); // versão que criou
    dir.setUint16(6, 20, true); // versão necessária
    dir.setUint16(8, 0x0800, true);
    dir.setUint16(10, 0, true);
    dir.setUint16(12, hora, true);
    dir.setUint16(14, data, true);
    dir.setUint32(16, crc, true);
    dir.setUint32(20, dados.length, true);
    dir.setUint32(24, dados.length, true);
    dir.setUint16(28, nomeBytes.length, true);
    // 30 extra, 32 comentário, 34 disco, 36 atributos internos = 0
    dir.setUint32(38, 0, true); // atributos externos
    dir.setUint32(42, deslocamento, true);
    central.push(new Uint8Array(dir.buffer), nomeBytes);

    deslocamento += 30 + nomeBytes.length + dados.length;
  }

  const tamanhoCentral = central.reduce((s, p) => s + p.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); // fim do diretório central
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamanhoCentral, true);
  fim.setUint32(16, deslocamento, true);

  return new Blob(
    [...partes, ...central, new Uint8Array(fim.buffer)] as BlobPart[],
    { type: "application/zip" },
  );
}

export function baixarBlob(nome: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
