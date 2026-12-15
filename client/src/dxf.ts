// Exportar DXF no padrão da Embasa, extraído do DWG oficial da folha
// 150460 (Rua Mons. Gaspar Sadoc, Costa Azul): mesmos nomes de layers e
// cores ACI, blocos de peças com atributos MATCHKEY/NUMERO, estilos de
// texto ROMANS/EMBASA/ARIAL e coordenadas UTM SIRGAS2000 (fuso 24S)
// quando a ficha está georreferenciada — assim a planta converge com a
// base GIS da Embasa. Sem georreferenciamento, coordenadas locais em
// metros. DXF ASCII R2000 (AC1015), gerado com código próprio: o
// AutoCAD abre e salva como DWG.

import {
  caminhoAoLongoVia,
  larguraVia,
  trechoRede,
  type Entorno,
  type GeoFonte,
} from "./geo";
import { parseRedesExistentes, rotuloRede, fmt } from "./croqui";
import { SIMBOLOS } from "./simbolos";
import type { BaseImportada, EdicaoCroqui } from "./melhorias";

export interface PecaDxf {
  tipo: string;
  dn: string;
  material: string;
  pavimento: string;
  referencia: string;
  prof?: string;
}

export interface PontoDxf {
  numeroPeca: string;
  pontos: string;
  distancia: string;
  coordenada: string;
  prof: string;
  larg: string;
  comp: string;
}

export interface FichaDxf {
  ordemServico?: string;
  referencia?: string;
  amarracaoMeioFioM?: number;
  amarracaoPontoFixo?: string;
  amarracaoDistanciaM?: number;
  responsavelObra?: string;
  responsavelFuncao?: string;
  empreiteira: string;
  equipe: string;
  dataServico: string; // ISO
  zona: string;
  numeroCroqui: string;
  matriculaSS: string;
  numeroSicar: string;
  folhaNumero: string;
  escala: string;
  logradouro: string;
  numeroRef: string;
  bairro: string;
  municipio: string;
  transversal: string;
  tipoServico: string;
  material: string;
  diametroMm: number;
  trechoM: number;
  escCompM: number;
  escLargM: number;
  escProfM: number;
  pavimento: string;
  profundidadeRedeM: number;
  ladoRua: "norte" | "centro" | "sul";
  temRegistro: boolean;
  temRamal: boolean;
  redesExistentes: string;
  observacoes: string;
  obsAdministrativo: string;
  pecasLista: PecaDxf[];
  pontos: PontoDxf[];
  geoFonte: GeoFonte;
  geoLat: number;
  geoLon: number;
  utmE: number;
  utmN: number;
  entorno: Entorno | null;
  /** Edição manual do croqui (editor); null = automático. */
  edicao?: EdicaoCroqui | null;
  /** Camada de referência importada do DXF da base da Embasa. */
  baseImportada?: BaseImportada | null;
  /** Quantidade de fotos anexadas (vai como texto na folha do DXF). */
  fotosQtd?: number;
}

// Layers do padrão Embasa (nome | cor ACI | linetype)
const LAYERS: [string, number, string][] = [
  ["0", 7, "Continuous"],
  ["TUBOAGUA", 5, "Continuous"],
  ["TEXTOTUBOAGUA", 5, "Continuous"],
  ["TEXTO", 5, "Continuous"],
  ["LUVA", 5, "Continuous"],
  ["TE", 5, "Continuous"],
  ["REDUCAO", 5, "Continuous"],
  ["REGISTRO", 5, "Continuous"],
  ["VALVULA", 5, "Continuous"],
  ["HIDRANTE", 5, "Continuous"],
  ["CAP", 5, "Continuous"],
  ["CRUZETA", 5, "Continuous"],
  ["CURVA_90", 5, "Continuous"],
  ["CURVA_45", 5, "Continuous"],
  ["CURVA_22", 5, "Continuous"],
  ["DESCARGA", 5, "Continuous"],
  ["FERRULLE", 5, "Continuous"],
  ["COORDENADA", 5, "Continuous"],
  ["_QUADRAS", 8, "Continuous"],
  ["_LOTES", 8, "Continuous"],
  ["_CASAS", 8, "Continuous"],
  ["_TEXTO_RUAS", 8, "Continuous"],
  ["_VIAEXISTENTE", 8, "Continuous"],
  ["EIXO_DA_RUA", 1, "Continuous"],
  ["REDE_PROJ", 4, "DASHED"],
  ["NUMERO", 7, "Continuous"],
  ["NUM_PECAS", 7, "Continuous"],
  ["MATCHKEY_A", 7, "Continuous"],
  ["TEXTO_EXTENSAOAGUA", 7, "Continuous"],
  ["TP_TEXTO_OBSERVAÇÕES", 2, "Continuous"],
  ["PADRAO", 7, "Continuous"],
  ["Defpoints", 7, "Continuous"],
];

const ESTILOS: [string, string][] = [
  ["Standard", "txt"],
  ["ROMANS", "romans.shx"],
  ["EMBASA", "ARIALN.TTF"],
  ["ARIAL", "arial.ttf"],
];

// Blocos de peças do padrão Embasa, com a geometria real extraída do DWG
// oficial (ver simbolos.ts). Cada bloco carrega os atributos MATCHKEY e
// NUMERO, como no modelo.
const BLOCOS = [
  "TE", "TE_B", "LUVA", "REDUCAO", "REGISTRO", "VALVULA", "HIDRANTE",
  "CAP", "CRUZETA", "CURVA_90_B", "CURVA_45_B", "CURVA_22_F", "DESCARGA",
  "FERRULLE", "ADAPTADOR", "TUBO", "PECA_GENERICA",
] as const;

function blocoELayerDaPeca(tipo: string): { bloco: string; layer: string } {
  const t = tipo.trim().toUpperCase();
  if (t.startsWith("LUVA")) return { bloco: "LUVA", layer: "LUVA" };
  if (t.startsWith("ADAPTADOR")) return { bloco: "ADAPTADOR", layer: "LUVA" };
  if (t.startsWith("REDU")) return { bloco: "REDUCAO", layer: "REDUCAO" };
  if (t === "TÊ B" || t === "TE_B" || t === "TE B") return { bloco: "TE_B", layer: "TE" };
  if (t.startsWith("TÊ") || t.startsWith("TE")) return { bloco: "TE", layer: "TE" };
  if (t.startsWith("TUBO")) return { bloco: "TUBO", layer: "TUBOAGUA" };
  if (t.startsWith("REGISTRO")) return { bloco: "REGISTRO", layer: "REGISTRO" };
  if (t.startsWith("VÁLVULA") || t.startsWith("VALVULA")) return { bloco: "VALVULA", layer: "VALVULA" };
  if (t.startsWith("HIDRANTE")) return { bloco: "HIDRANTE", layer: "HIDRANTE" };
  if (t.startsWith("CAP")) return { bloco: "CAP", layer: "CAP" };
  if (t.startsWith("CRUZETA")) return { bloco: "CRUZETA", layer: "CRUZETA" };
  if (t.startsWith("CURVA 90") || t.startsWith("CURVA_90")) return { bloco: "CURVA_90_B", layer: "CURVA_90" };
  if (t.startsWith("CURVA 45") || t.startsWith("CURVA_45")) return { bloco: "CURVA_45_B", layer: "CURVA_45" };
  if (t.startsWith("CURVA 22") || t.startsWith("CURVA_22")) return { bloco: "CURVA_22_F", layer: "CURVA_22" };
  if (t.startsWith("DESCARGA")) return { bloco: "DESCARGA", layer: "DESCARGA" };
  if (t.startsWith("FERRU")) return { bloco: "FERRULLE", layer: "FERRULLE" };
  return { bloco: "PECA_GENERICA", layer: "PADRAO" };
}

/** Escapa texto p/ DXF ASCII: acentos viram \U+XXXX (padrão R2000+). */
function esc(texto: string): string {
  let saida = "";
  for (const ch of texto.replace(/[\r\n\t]+/g, " ")) {
    const code = ch.codePointAt(0) ?? 63;
    if (code < 32) continue;
    if (code > 126) saida += `\\U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
    else saida += ch;
  }
  return saida;
}

const n6 = (v: number): string => {
  const s = v.toFixed(4);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, ".0") : s;
};

/**
 * Tipo do valor conforme o código de grupo DXF (especificação oficial):
 * códigos inteiros (flags, cores ACI, contagens...) DEVEM ser escritos
 * sem casa decimal — "6.0" num código 70 é inválido e leitores como o
 * AutoCAD podem recusar o arquivo ou abrir reparando. Códigos reais
 * (coordenadas, ângulos, escalas) vão como decimais.
 */
function codigoInteiro(codigo: number): boolean {
  return (
    (codigo >= 60 && codigo <= 79) || // int16: flags, cores ACI, contagens
    (codigo >= 90 && codigo <= 99) || // int32: nº de vértices etc.
    (codigo >= 160 && codigo <= 169) || // int64
    (codigo >= 170 && codigo <= 179) || // int16
    (codigo >= 270 && codigo <= 289) || // int16
    (codigo >= 290 && codigo <= 299) || // booleano (0/1)
    (codigo >= 370 && codigo <= 389) || // int16: espessura de linha etc.
    (codigo >= 400 && codigo <= 409) || // int16
    (codigo >= 420 && codigo <= 429) || // int32: cor verdadeira
    (codigo >= 440 && codigo <= 459) || // int32/long: transparência etc.
    (codigo >= 1060 && codigo <= 1071) // XDATA int16/int32
  );
}

function codigoReal(codigo: number): boolean {
  return (
    (codigo >= 10 && codigo <= 59) || // coordenadas, raios, ângulos
    (codigo >= 110 && codigo <= 149) ||
    (codigo >= 210 && codigo <= 239) || // direção de extrusão
    (codigo >= 460 && codigo <= 469) ||
    (codigo >= 1010 && codigo <= 1059) // XDATA real
  );
}

type Par = [number, string | number];

class DxfBuilder {
  private linhas: string[] = [];
  private proximoHandle = 0x10;

  handle(): string {
    return (this.proximoHandle++).toString(16).toUpperCase();
  }

  get handSeed(): string {
    return this.proximoHandle.toString(16).toUpperCase();
  }

  par(codigo: number, valor: string | number): void {
    this.linhas.push(String(codigo).padStart(3, " "));
    if (typeof valor !== "number") {
      this.linhas.push(esc(valor));
    } else if (codigoInteiro(codigo)) {
      // Inteiro sem casa decimal, como manda a especificação do DXF.
      this.linhas.push(String(Math.trunc(valor)));
    } else {
      this.linhas.push(n6(valor));
    }
  }

  pares(...ps: Par[]): void {
    for (const [c, v] of ps) this.par(c, v);
  }

  secao(nome: string): void {
    this.pares([0, "SECTION"], [2, nome]);
  }

  fimSecao(): void {
    this.par(0, "ENDSEC");
  }

  texto(): string {
    return this.linhas.join("\r\n") + "\r\n";
  }
}

interface EntidadeCtx {
  dono: string; // handle do BLOCK_RECORD dono
}

function entidadeBase(b: DxfBuilder, tipo: string, layer: string, ctx: EntidadeCtx): void {
  b.pares([0, tipo], [5, b.handle()], [330, ctx.dono], [100, "AcDbEntity"], [8, layer]);
}

function linha(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  x1: number, y1: number, x2: number, y2: number,
): void {
  entidadeBase(b, "LINE", layer, ctx);
  b.pares([100, "AcDbLine"], [10, x1], [20, y1], [30, 0], [11, x2], [21, y2], [31, 0]);
}

function polilinha(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  pontos: [number, number][], fechada = false, largura = 0,
  bulges: number[] = [],
): void {
  if (pontos.length < 2) return;
  entidadeBase(b, "LWPOLYLINE", layer, ctx);
  b.pares([100, "AcDbPolyline"], [90, pontos.length], [70, fechada ? 1 : 0]);
  if (largura > 0) b.par(43, largura);
  pontos.forEach(([x, y], i) => {
    b.pares([10, x], [20, y]);
    const bulge = bulges[i] ?? 0;
    if (Math.abs(bulge) > 1e-9) b.par(42, bulge);
  });
}

function circulo(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  x: number, y: number, r: number,
): void {
  entidadeBase(b, "CIRCLE", layer, ctx);
  b.pares([100, "AcDbCircle"], [10, x], [20, y], [30, 0], [40, r]);
}

function arco(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  x: number, y: number, r: number, iniGraus: number, fimGraus: number,
): void {
  entidadeBase(b, "ARC", layer, ctx);
  b.pares(
    [100, "AcDbCircle"], [10, x], [20, y], [30, 0], [40, r],
    [100, "AcDbArc"], [50, iniGraus], [51, fimGraus],
  );
}

function texto(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  x: number, y: number, altura: number, conteudo: string,
  opcoes: { rotacao?: number; estilo?: string; centro?: boolean } = {},
): void {
  if (!conteudo.trim()) return;
  entidadeBase(b, "TEXT", layer, ctx);
  b.pares(
    [100, "AcDbText"], [10, x], [20, y], [30, 0], [40, altura],
    [1, conteudo], [50, opcoes.rotacao ?? 0], [7, opcoes.estilo ?? "ROMANS"],
  );
  if (opcoes.centro) b.pares([72, 1], [11, x], [21, y], [31, 0]);
  b.pares([100, "AcDbText"], [73, 0]);
}

function attdef(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string,
  x: number, y: number, altura: number, tag: string, prompt: string, invisivel: boolean,
): void {
  entidadeBase(b, "ATTDEF", layer, ctx);
  b.pares(
    [100, "AcDbText"], [10, x], [20, y], [30, 0], [40, altura],
    [1, ""], [7, "ROMANS"],
    [100, "AcDbAttributeDefinition"], [3, prompt], [2, tag], [70, invisivel ? 1 : 0],
  );
}

/**
 * Geometria de cada bloco de peça: a mesma do DWG oficial da Embasa
 * (pontos e bulges extraídos do modelo, em simbolos.ts), inserida em
 * escala 1 como no desenho original.
 */
function geometriaBloco(b: DxfBuilder, ctx: EntidadeCtx, nome: string): void {
  const L = "0"; // herda o layer do INSERT
  const def = SIMBOLOS[nome];
  if (!def) {
    circulo(b, ctx, L, 0, 0, 1.8);
    circulo(b, ctx, L, 0, 0, 0.55);
    return;
  }
  for (const e of def.entidades) {
    if (e.tipo === "polilinha") {
      polilinha(b, ctx, L, e.pontos, false, 0, e.bulges);
    } else if (e.tipo === "circulo") {
      circulo(b, ctx, L, e.centro[0], e.centro[1], e.raio);
    } else if (e.tipo === "arco") {
      arco(b, ctx, L, e.centro[0], e.centro[1], e.raio, e.iniGraus, e.fimGraus);
    } else {
      linha(b, ctx, L, e.de[0], e.de[1], e.para[0], e.para[1]);
    }
  }
}

function insertPeca(
  b: DxfBuilder, ctx: EntidadeCtx, layer: string, bloco: string,
  x: number, y: number, rotacaoGraus: number, matchkey: string, numero: string,
): void {
  entidadeBase(b, "INSERT", layer, ctx);
  b.pares(
    [100, "AcDbBlockReference"], [66, 1], [2, bloco],
    [10, x], [20, y], [30, 0], [41, 1], [42, 1], [43, 1], [50, rotacaoGraus],
  );
  const atributos: [string, string, string, number, number, number][] = [
    // tag, valor, layer, dx, dy, flags (1 = invisível)
    ["MATCHKEY", matchkey, "MATCHKEY_A", 0, -1.6, 1],
    ["NUMERO", numero, "NUM_PECAS", 0, 1.15, 0],
  ];
  for (const [tag, valor, attLayer, dx, dy, flags] of atributos) {
    entidadeBase(b, "ATTRIB", attLayer, ctx);
    b.pares(
      [100, "AcDbText"], [10, x + dx], [20, y + dy], [30, 0], [40, 0.55],
      [1, valor], [7, "ROMANS"],
      [100, "AcDbAttribute"], [2, tag], [70, flags],
    );
  }
  entidadeBase(b, "SEQEND", layer, ctx);
}

const dataBr = (iso: string): string => {
  const [a = "", m = "", d = ""] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
};

export function gerarDxf(f: FichaDxf): string {
  const georreferenciado = f.utmE > 0 && f.utmN > 0;
  const centro: [number, number] = georreferenciado ? [f.utmE, f.utmN] : [0, 0];
  const trecho = trechoRede(f.entorno, centro, f.trechoM, f.ladoRua, f.edicao);
  const { geo } = trecho;
  const rotuloNova = rotuloRede(`DN${fmt(f.diametroMm, 0)} ${f.material}`);
  const redesExistentes = parseRedesExistentes(f.redesExistentes);

  // Extensões do desenho (para $EXTMIN/$EXTMAX e moldura da folha)
  const raio = Math.max(95, f.trechoM / 2 + 45);
  const extMin: [number, number] = [centro[0] - raio, centro[1] - raio - 78];
  const extMax: [number, number] = [centro[0] + raio, centro[1] + raio];

  // Handles das tabelas/blocos precisam existir antes das entidades:
  // montamos TABLES+BLOCKS+ENTITIES num builder e o HEADER por último
  // (para o $HANDSEED sair maior que todos os handles usados).
  const bb = new DxfBuilder();
  const handles = { proximo: 0x10 };
  const capturar = (builder: DxfBuilder) => {
    handles.proximo = (builder as unknown as { proximoHandle: number }).proximoHandle;
  };

  // ---------------- TABLES ----------------
  bb.secao("TABLES");

  const tabela = (nome: string, quantidade: number): string => {
    const h = bb.handle();
    bb.pares([0, "TABLE"], [2, nome], [5, h], [330, "0"], [100, "AcDbSymbolTable"], [70, quantidade]);
    return h;
  };
  const entrada = (tipo: string, donoTabela: string, subclasse: string, nome: string): void => {
    bb.pares(
      [0, tipo], [5, bb.handle()], [330, donoTabela],
      [100, "AcDbSymbolTableRecord"], [100, subclasse], [2, nome],
    );
  };

  // VPORT
  {
    const dono = tabela("VPORT", 1);
    entrada("VPORT", dono, "AcDbViewportTableRecord", "*ACTIVE");
    bb.pares(
      [70, 0], [10, 0], [20, 0], [11, 1], [21, 1],
      [12, centro[0]], [22, centro[1] - 30],
      [13, 0], [23, 0], [14, 10], [24, 10], [15, 10], [25, 10],
      [16, 0], [26, 0], [36, 1], [17, 0], [27, 0], [37, 0],
      [40, (raio + 45) * 2], [41, 1.4], [42, 50], [43, 0], [44, 0],
      [50, 0], [51, 0], [71, 0], [72, 100], [73, 1], [74, 3],
      [75, 0], [76, 0], [77, 0], [78, 0],
    );
    bb.par(0, "ENDTAB");
  }

  // LTYPE
  {
    const linetypes: [string, string, number[]][] = [
      ["ByBlock", "", []],
      ["ByLayer", "", []],
      ["Continuous", "Solid line", []],
      ["DASHED", "Dashed __ __ __", [1.5, -0.75]],
    ];
    const dono = tabela("LTYPE", linetypes.length);
    for (const [nome, descricao, padrao] of linetypes) {
      entrada("LTYPE", dono, "AcDbLinetypeTableRecord", nome);
      const total = padrao.reduce((s, v) => s + Math.abs(v), 0);
      bb.pares([70, 0], [3, descricao], [72, 65], [73, padrao.length], [40, total]);
      for (const v of padrao) bb.pares([49, v], [74, 0]);
    }
    bb.par(0, "ENDTAB");
  }

  // LAYER (padrão Embasa + layers originais da base importada)
  const sanitizarLayer = (nome: string): string =>
    nome.replace(/[<>/\\":;?*|=`,]/g, "_").slice(0, 255) || "BASE_IMPORTADA";
  const layersBase = new Map<string, string>();
  for (const layer of f.baseImportada?.layers ?? []) {
    const limpo = sanitizarLayer(layer);
    if (!LAYERS.some(([nome]) => nome === limpo)) layersBase.set(layer, limpo);
  }
  const todasLayers: [string, number, string][] = [
    ...LAYERS,
    ...[...new Set(layersBase.values())].map(
      (nome) => [nome, 8, "Continuous"] as [string, number, string],
    ),
  ];
  {
    const dono = tabela("LAYER", todasLayers.length);
    for (const [nome, cor, linetype] of todasLayers) {
      entrada("LAYER", dono, "AcDbLayerTableRecord", nome);
      bb.pares([70, nome === "Defpoints" ? 1 : 0], [62, cor], [6, linetype]);
    }
    bb.par(0, "ENDTAB");
  }

  // STYLE
  {
    const dono = tabela("STYLE", ESTILOS.length);
    for (const [nome, fonte] of ESTILOS) {
      entrada("STYLE", dono, "AcDbTextStyleTableRecord", nome);
      bb.pares([70, 0], [40, 0], [41, 1], [50, 0], [71, 0], [42, 2.5], [3, fonte], [4, ""]);
    }
    bb.par(0, "ENDTAB");
  }

  // VIEW / UCS (vazias)
  for (const nome of ["VIEW", "UCS"]) {
    tabela(nome, 0);
    bb.par(0, "ENDTAB");
  }

  // APPID
  {
    const dono = tabela("APPID", 1);
    entrada("APPID", dono, "AcDbRegAppTableRecord", "ACAD");
    bb.par(70, 0);
    bb.par(0, "ENDTAB");
  }

  // DIMSTYLE
  {
    const dono = tabela("DIMSTYLE", 1);
    bb.pares(
      [0, "DIMSTYLE"], [105, bb.handle()], [330, dono],
      [100, "AcDbSymbolTableRecord"], [100, "AcDbDimStyleTableRecord"],
      [2, "Standard"], [70, 0],
    );
    bb.par(0, "ENDTAB");
  }

  // BLOCK_RECORD
  const blockRecordHandles = new Map<string, string>();
  {
    const nomes = ["*Model_Space", "*Paper_Space", ...BLOCOS];
    const dono = tabela("BLOCK_RECORD", nomes.length);
    for (const nome of nomes) {
      const h = bb.handle();
      blockRecordHandles.set(nome, h);
      bb.pares(
        [0, "BLOCK_RECORD"], [5, h], [330, dono],
        [100, "AcDbSymbolTableRecord"], [100, "AcDbBlockTableRecord"],
        [2, nome], [70, 0], [280, 1], [281, 0],
      );
    }
    bb.par(0, "ENDTAB");
  }
  bb.fimSecao();

  const modelSpace = blockRecordHandles.get("*Model_Space") as string;
  const ctxModelo: EntidadeCtx = { dono: modelSpace };

  // ---------------- BLOCKS ----------------
  bb.secao("BLOCKS");
  const blocoCabecalho = (nome: string, flags: number): EntidadeCtx => {
    const dono = blockRecordHandles.get(nome) as string;
    bb.pares(
      [0, "BLOCK"], [5, bb.handle()], [330, dono],
      [100, "AcDbEntity"], [8, "0"], [100, "AcDbBlockBegin"],
      [2, nome], [70, flags], [10, 0], [20, 0], [30, 0], [3, nome], [1, ""],
    );
    return { dono };
  };
  const blocoFim = (ctx: EntidadeCtx): void => {
    bb.pares(
      [0, "ENDBLK"], [5, bb.handle()], [330, ctx.dono],
      [100, "AcDbEntity"], [8, "0"], [100, "AcDbBlockEnd"],
    );
  };
  blocoFim(blocoCabecalho("*Model_Space", 0));
  blocoFim(blocoCabecalho("*Paper_Space", 0));
  for (const nome of BLOCOS) {
    const ctx = blocoCabecalho(nome, 2); // 2 = possui definições de atributo
    geometriaBloco(bb, ctx, nome);
    attdef(bb, ctx, "MATCHKEY_A", 0, -1.6, 0.55, "MATCHKEY", "Chave GIS (SICAR + numero da peca)", true);
    attdef(bb, ctx, "NUM_PECAS", 0, 1.15, 0.55, "NUMERO", "Numero da peca", false);
    blocoFim(ctx);
  }
  bb.fimSecao();

  // ---------------- ENTITIES ----------------
  bb.secao("ENTITIES");
  const cx = centro[0];
  const cy = centro[1];
  const dir = geo.dir;
  const perp = geo.perp;
  const aoLongo = (base: [number, number], aoLongoM: number, lateralM: number): [number, number] => [
    base[0] + dir[0] * aoLongoM + perp[0] * lateralM,
    base[1] + dir[1] * aoLongoM + perp[1] * lateralM,
  ];

  if (f.entorno && f.entorno.vias.length > 0) {
    // Entorno real (OSM): edificações e vias no traçado verdadeiro.
    for (const ed of f.entorno.edificacoes) {
      polilinha(bb, ctxModelo, "_CASAS", ed.pontos, true);
    }
    for (const via of f.entorno.vias) {
      polilinha(bb, ctxModelo, "_VIAEXISTENTE", via.pontos, false, larguraVia(via.tipo));
      polilinha(bb, ctxModelo, "EIXO_DA_RUA", via.pontos);
      if (via.nome && via.pontos.length >= 2) {
        // Rótulo no segmento mais longo da via.
        let melhorI = 0;
        let melhorComp = 0;
        for (let i = 0; i + 1 < via.pontos.length; i++) {
          const p1 = via.pontos[i] as [number, number];
          const p2 = via.pontos[i + 1] as [number, number];
          const comp = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
          if (comp > melhorComp) {
            melhorComp = comp;
            melhorI = i;
          }
        }
        if (melhorComp > 18) {
          const p1 = via.pontos[melhorI] as [number, number];
          const p2 = via.pontos[melhorI + 1] as [number, number];
          let ang = (Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI;
          if (ang > 90) ang -= 180;
          if (ang < -90) ang += 180;
          texto(
            bb, ctxModelo, "_TEXTO_RUAS",
            (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2,
            2.2, via.nome.toUpperCase(), { rotacao: ang, estilo: "ARIAL", centro: true },
          );
        }
      }
    }
  } else {
    // Croqui esquemático: quadras/lotes/casas e via reta.
    const ruaY = cy;
    for (const ladoY of [1, -1]) {
      for (let i = -3; i < 3; i++) {
        const x0 = cx + i * 32;
        const y0 = ruaY + ladoY * 9;
        const y1 = ruaY + ladoY * 44;
        polilinha(bb, ctxModelo, "_QUADRAS", [[x0, y0], [x0 + 30, y0], [x0 + 30, y1], [x0, y1]], true);
        polilinha(
          bb, ctxModelo, "_LOTES",
          [[x0 + 15, y0], [x0 + 15, y1]],
        );
        const casaY0 = ruaY + ladoY * 16;
        const casaY1 = ruaY + ladoY * 30;
        polilinha(
          bb, ctxModelo, "_CASAS",
          [[x0 + 4, casaY0], [x0 + 12, casaY0], [x0 + 12, casaY1], [x0 + 4, casaY1]],
          true,
        );
      }
    }
    // Via principal + transversal
    polilinha(bb, ctxModelo, "_VIAEXISTENTE", [[cx - raio, ruaY], [cx + raio, ruaY]], false, 12);
    linha(bb, ctxModelo, "EIXO_DA_RUA", cx - raio, ruaY, cx + raio, ruaY);
    linha(bb, ctxModelo, "_QUADRAS", cx - raio, ruaY + 6, cx + raio, ruaY + 6);
    linha(bb, ctxModelo, "_QUADRAS", cx - raio, ruaY - 6, cx + raio, ruaY - 6);
    if (f.transversal) {
      const tx = cx - raio * 0.55;
      polilinha(bb, ctxModelo, "_VIAEXISTENTE", [[tx, cy - raio], [tx, cy + raio]], false, 10);
      linha(bb, ctxModelo, "EIXO_DA_RUA", tx, cy - raio, tx, cy + raio);
      texto(bb, ctxModelo, "_TEXTO_RUAS", tx, cy - raio * 0.45, 2.6, f.transversal.toUpperCase(), {
        rotacao: 90, estilo: "ARIAL", centro: true,
      });
    }
    texto(
      bb, ctxModelo, "_TEXTO_RUAS", cx + raio * 0.35, ruaY + 1.2, 3,
      `${f.logradouro}${f.numeroRef ? `, ${f.numeroRef}` : ""}`.toUpperCase(),
      { estilo: "ARIAL", centro: true },
    );
  }

  // Rede existente importada da base da Embasa, nos layers originais.
  if (f.baseImportada) {
    const base = f.baseImportada;
    const centroBase: [number, number] = [
      (base.extensao.minX + base.extensao.maxX) / 2,
      (base.extensao.minY + base.extensao.maxY) / 2,
    ];
    const converter = (pt: [number, number]): [number, number] => {
      if (base.coordenadas === "utm" && georreferenciado) return pt;
      // Base local ancorada no centro; base UTM sem ficha georreferenciada
      // é trazida para a origem para não explodir as extensões do desenho.
      return [centro[0] + (pt[0] - centroBase[0]), centro[1] + (pt[1] - centroBase[1])];
    };
    for (const e of base.entidades) {
      const layer = layersBase.get(e.layer) ?? sanitizarLayer(e.layer);
      const pontos = e.pontos.map(converter);
      if (e.tipo === "circulo") {
        const [x, y] = pontos[0] as [number, number];
        circulo(bb, ctxModelo, layer, x, y, e.raio ?? 1);
      } else if (e.tipo === "texto") {
        const [x, y] = pontos[0] as [number, number];
        texto(bb, ctxModelo, layer, x, y, e.altura ?? 2.5, e.texto ?? "", {
          rotacao: e.rotacao ?? 0,
        });
      } else if (e.tipo === "linha" && pontos.length >= 2) {
        const [p1, p2] = pontos as [[number, number], [number, number]];
        linha(bb, ctxModelo, layer, p1[0], p1[1], p2[0], p2[1]);
      } else {
        polilinha(bb, ctxModelo, layer, pontos, e.fechada ?? false);
      }
    }
  }

  // Redes existentes (seguindo a curva da via, rotuladas DN+material)
  const offsetsExistentes = [-3.2, 3.2, -1.6, 1.6, 0];
  redesExistentes.forEach((rotulo, i) => {
    const off = offsetsExistentes[i] ?? 0;
    polilinha(bb, ctxModelo, "TUBOAGUA", caminhoAoLongoVia(geo, -raio * 0.92, raio * 0.92, off));
    const mRotulo = i % 2 === 0 ? -raio * 0.45 : raio * 0.45;
    const posRotulo = caminhoAoLongoVia(geo, mRotulo, mRotulo, off + 1.4)[0] as [number, number];
    texto(bb, ctxModelo, "TEXTOTUBOAGUA", posRotulo[0], posRotulo[1], 2.4, rotulo, {
      rotacao: geo.anguloGraus, centro: true,
    });
  });

  // Rede nova: continuação existente + trecho executado/projetado,
  // seguindo o traçado real da via.
  const metadeTrecho = Math.max(f.trechoM, 4) / 2;
  const deMTrecho = -metadeTrecho + (f.edicao?.trechoInicioM ?? 0);
  const ateMTrecho = metadeTrecho + (f.edicao?.trechoFimM ?? 0);
  polilinha(bb, ctxModelo, "TUBOAGUA", caminhoAoLongoVia(geo, -raio * 0.92, deMTrecho, trecho.lateral));
  polilinha(bb, ctxModelo, "TUBOAGUA", caminhoAoLongoVia(geo, ateMTrecho, raio * 0.92, trecho.lateral));
  polilinha(bb, ctxModelo, "REDE_PROJ", trecho.caminho);
  const posRotuloNova = aoLongo(
    trecho.centro,
    f.edicao?.rotuloAoLongoM ?? 0,
    2.2 + (f.edicao?.rotuloLateralM ?? 0),
  );
  texto(bb, ctxModelo, "TEXTOTUBOAGUA", posRotuloNova[0], posRotuloNova[1], 2.6, rotuloNova, {
    rotacao: geo.anguloGraus, centro: true,
  });
  texto(
    bb, ctxModelo, "TEXTO_EXTENSAOAGUA",
    aoLongo(trecho.centro, 0, -4.2)[0], aoLongo(trecho.centro, 0, -4.2)[1],
    2.2, `${fmt(f.trechoM)} m - ${f.tipoServico.toUpperCase()}`,
    { rotacao: geo.anguloGraus, centro: true },
  );

  // Peças: um INSERT por peça da lista, com MATCHKEY/NUMERO
  const pecas = f.pecasLista.filter((p) => p.tipo.trim());
  pecas.forEach((peca, i) => {
    const t = pecas.length === 1 ? 0.5 : i / (pecas.length - 1);
    const m = deMTrecho + t * (ateMTrecho - deMTrecho) + (f.edicao?.pecasM[i] ?? 0);
    const [x, y] = caminhoAoLongoVia(geo, m, m, trecho.lateral)[0] as [number, number];
    const numeroInformado = f.pontos[i]?.numeroPeca.replace(/\D/g, "") ?? "";
    const numero = numeroInformado || String(i + 1);
    const matchkey = f.numeroSicar
      ? `${f.numeroSicar.replace(/\D/g, "")}${numero.padStart(4, "0")}`
      : numero;
    const { bloco, layer } = blocoELayerDaPeca(peca.tipo);
    insertPeca(bb, ctxModelo, layer, bloco, x, y, geo.anguloGraus, matchkey, numero);
    if (peca.dn) {
      const posDn = aoLongo([x, y], 0, -2.6);
      texto(bb, ctxModelo, "NUM_PECAS", posDn[0], posDn[1], 1.4, `DN${peca.dn}`, {
        rotacao: geo.anguloGraus, centro: true,
      });
    }
  });

  if (f.temRegistro) {
    const pos = aoLongo(trecho.a, -7, 0);
    const numero = String(pecas.length + 1);
    const matchkey = f.numeroSicar
      ? `${f.numeroSicar.replace(/\D/g, "")}${numero.padStart(4, "0")}`
      : numero;
    insertPeca(bb, ctxModelo, "REGISTRO", "REGISTRO", pos[0], pos[1], geo.anguloGraus, matchkey, numero);
  }
  if (f.temRamal) {
    const base = aoLongo(trecho.b, 7, 0);
    const fimRamal = aoLongo(base, 0, 8);
    polilinha(bb, ctxModelo, "TUBOAGUA", [base, fimRamal]);
    polilinha(
      bb, ctxModelo, "PADRAO",
      [
        aoLongo(fimRamal, -1.4, 0), aoLongo(fimRamal, 1.4, 0),
        aoLongo(fimRamal, 1.4, 1.6), aoLongo(fimRamal, -1.4, 1.6),
      ],
      true,
    );
  }

  // Círculo de destaque da intervenção + pontos A/B/A1/B1
  const destaqueCentro = aoLongo(
    trecho.centro,
    f.edicao?.destaqueAoLongoM ?? 0,
    f.edicao?.destaqueLateralM ?? 0,
  );
  circulo(
    bb, ctxModelo, "PADRAO", destaqueCentro[0], destaqueCentro[1],
    Math.max(6, Math.max(14, f.trechoM / 2 + 8) + (f.edicao?.destaqueRaioExtraM ?? 0)),
  );
  const pontosMarcados: [string, [number, number]][] = [
    ["A", trecho.a], ["B", trecho.b], ["A1", trecho.a1], ["B1", trecho.b1],
  ];
  for (const [rotulo, pos] of pontosMarcados) {
    circulo(bb, ctxModelo, "NUM_PECAS", pos[0], pos[1], 1.7);
    texto(bb, ctxModelo, "NUM_PECAS", pos[0], pos[1] - 0.55, 1.5, rotulo, { centro: true });
  }
  linha(bb, ctxModelo, "COORDENADA", trecho.a[0], trecho.a[1], trecho.a1[0], trecho.a1[1]);
  linha(bb, ctxModelo, "COORDENADA", trecho.b[0], trecho.b[1], trecho.b1[0], trecho.b1[1]);

  // Coordenada do ponto
  if (georreferenciado) {
    texto(
      bb, ctxModelo, "COORDENADA", cx, cy - Math.max(16, f.trechoM / 2 + 11), 2,
      `E ${fmt(f.utmE)}  N ${fmt(f.utmN)}  UTM SIRGAS2000 24S`,
      { centro: true },
    );
  }

  // Norte
  const norteX = cx + raio - 8;
  const norteY = cy + raio - 12;
  circulo(bb, ctxModelo, "PADRAO", norteX, norteY, 4.5);
  polilinha(bb, ctxModelo, "PADRAO", [[norteX, norteY + 3.4], [norteX - 1.3, norteY - 1.6], [norteX, norteY - 0.4], [norteX + 1.3, norteY - 1.6]], true);
  texto(bb, ctxModelo, "PADRAO", norteX, norteY + 5.6, 2.6, "N", { centro: true, estilo: "ARIAL" });

  // Moldura + textos da folha (cabeçalho, legenda, tabelas, observações)
  polilinha(bb, ctxModelo, "PADRAO", [
    [extMin[0], extMin[1]], [extMax[0], extMin[1]],
    [extMax[0], extMax[1]], [extMin[0], extMax[1]],
  ], true);

  const tx = extMin[0] + 4;
  let ty = extMin[1] + 70;
  const linhaTexto = (conteudo: string, altura = 2.3, layer = "TEXTO", estilo = "ROMANS") => {
    if (conteudo.trim()) texto(bb, ctxModelo, layer, tx, ty, altura, conteudo.toUpperCase(), { estilo });
    ty -= altura * 1.75;
  };

  linhaTexto("EMBASA - GEOPROCESSAMENTO - UMBO", 3.2, "PADRAO", "EMBASA");
  linhaTexto("CONTROLE DE ATUALIZACAO CADASTRAL DE REDE DE AGUA", 2.6, "PADRAO", "EMBASA");
  linhaTexto(`TIPO DE SERVICO: ${f.tipoServico}`, 2.8, "TEXTO_EXTENSAOAGUA", "EMBASA");
  if (f.ordemServico?.trim() || f.referencia?.trim()) {
    linhaTexto(
      `ORDEM DE SERVICO: ${f.ordemServico ?? ""}    REFERENCIA: ${f.referencia ?? ""}`,
    );
  }
  linhaTexto(`EMPRESA EXECUTORA: ${f.empreiteira}    EQUIPE: ${f.equipe}    DATA: ${dataBr(f.dataServico)}`);
  linhaTexto(
    `ENDERECO: ${f.logradouro}${f.numeroRef ? `, ${f.numeroRef}` : ""} - ${f.bairro} - ${f.municipio}`,
  );
  linhaTexto(
    `ZONA: ${f.zona}    CROQUI: ${f.numeroCroqui}    MATRICULA/SS: ${f.matriculaSS}    SICAR: ${f.numeroSicar}    FOLHA: ${f.folhaNumero}    ESCALA: ${f.escala}`,
  );
  linhaTexto(
    `REDE NOVA: ${rotuloNova}    TRECHO: ${fmt(f.trechoM)} m    PROF. REDE: ${fmt(f.profundidadeRedeM)} m    PAVIMENTO: ${f.pavimento}`,
  );
  linhaTexto(
    `ESCAVACAO: COMP ${fmt(f.escCompM)} m  LARG ${fmt(f.escLargM)} m  PROF ${fmt(f.escProfM)} m`,
  );
  if ((f.amarracaoMeioFioM ?? 0) > 0) {
    linhaTexto(`AMARRACAO: DISTANCIA AO ALINHAMENTO PREDIAL/MEIO-FIO: ${fmt(f.amarracaoMeioFioM ?? 0)} m`);
  }
  if (f.amarracaoPontoFixo?.trim() || (f.amarracaoDistanciaM ?? 0) > 0) {
    linhaTexto(
      `AMARRACAO: DISTANCIA AO PONTO FIXO (${f.amarracaoPontoFixo ?? ""}): ${fmt(f.amarracaoDistanciaM ?? 0)} m`,
    );
  }
  if (f.responsavelObra?.trim()) {
    linhaTexto(
      `RESPONSAVEL PELA OBRA/FISCALIZACAO: ${f.responsavelObra}${f.responsavelFuncao?.trim() ? ` - ${f.responsavelFuncao}` : ""}`,
    );
  }
  if (georreferenciado) {
    linhaTexto(
      `COORDENADA DA INTERVENCAO: E ${fmt(f.utmE)}  N ${fmt(f.utmN)}  UTM SIRGAS2000 24S  (LAT ${f.geoLat.toFixed(7)}  LON ${f.geoLon.toFixed(7)})`,
      2.1, "COORDENADA",
    );
    linhaTexto(
      f.geoFonte === "endereco"
        ? "FONTE DA COORDENADA: BUSCA PELO ENDERECO (OPENSTREETMAP/NOMINATIM)"
        : f.geoFonte === "simulacao"
          ? "FONTE DA COORDENADA: SIMULACAO (REGISTRO FICTICIO DE TESTE)"
          : "FONTE DA COORDENADA: INFORMADA (MATRICULA/SISTEMA EMBASA)",
      2.1, "COORDENADA",
    );
  } else {
    linhaTexto(
      "SEM GEORREFERENCIAMENTO: DESENHO EM COORDENADAS LOCAIS (METROS)",
      2.1, "COORDENADA",
    );
  }
  ty -= 1.5;
  linhaTexto("PECAS EMPREGADAS (BLOCO - DN - MATERIAL - PAVIMENTO - REFERENCIA):", 2.4, "PADRAO", "EMBASA");
  pecas.forEach((p, i) => {
    const { bloco } = blocoELayerDaPeca(p.tipo);
    linhaTexto(
      `${i + 1}. ${p.tipo} [${bloco}]  DN${p.dn}  ${p.material}  ${p.pavimento}  ${p.referencia}${p.prof?.trim() ? `  PROF ${p.prof} m` : ""}`,
      2.1,
    );
  });
  ty -= 1.5;
  linhaTexto("PONTOS (N PECA - PONTOS - DISTANCIA - COORDENADA - PROF - LARG - COMP):", 2.4, "PADRAO", "EMBASA");
  for (const p of f.pontos) {
    if (![p.numeroPeca, p.pontos, p.distancia, p.coordenada, p.prof, p.larg, p.comp].some((v) => v.trim())) continue;
    linhaTexto(
      `${p.numeroPeca}  ${p.pontos}  ${p.distancia}  ${p.coordenada}  ${p.prof}  ${p.larg}  ${p.comp}`,
      2.1,
    );
  }
  ty -= 1.5;
  if (f.observacoes.trim()) {
    linhaTexto(`OBSERVACAO: ${f.observacoes}`, 2.3, "TP_TEXTO_OBSERVAÇÕES");
  }
  if (f.obsAdministrativo.trim()) {
    linhaTexto(`OBSERVACAO DO ADMINISTRATIVO: ${f.obsAdministrativo}`, 2.3, "TP_TEXTO_OBSERVAÇÕES");
  }
  if (f.baseImportada) {
    linhaTexto(
      `CAMADA DE REFERENCIA IMPORTADA DA BASE EMBASA: ${f.baseImportada.nomeArquivo} (${f.baseImportada.totalEntidades} ENTIDADES, LAYERS ORIGINAIS)`,
      1.9, "PADRAO",
    );
  }
  if ((f.fotosQtd ?? 0) > 0) {
    linhaTexto(
      `REGISTRO FOTOGRAFICO: ${f.fotosQtd} FOTO(S) DA INTERVENCAO ANEXADA(S) A FICHA`,
      1.9, "PADRAO",
    );
  }
  linhaTexto(
    "LEGENDA: TUBOAGUA = REDE EXISTENTE | REDE_PROJ (TRACEJADO) = TRECHO NOVO/SUBSTITUIDO | CIRCULO = AREA DA INTERVENCAO",
    1.9, "PADRAO",
  );

  bb.fimSecao();

  // ---------------- OBJECTS ----------------
  bb.secao("OBJECTS");
  bb.pares(
    [0, "DICTIONARY"], [5, bb.handle()], [330, "0"],
    [100, "AcDbDictionary"], [281, 1],
  );
  bb.fimSecao();
  bb.par(0, "EOF");

  capturar(bb);

  // ---------------- HEADER (por último, p/ $HANDSEED) ----------------
  const cab = new DxfBuilder();
  (cab as unknown as { proximoHandle: number }).proximoHandle = handles.proximo;
  cab.secao("HEADER");
  const variavel = (nome: string, pares: Par[]) => {
    cab.par(9, nome);
    cab.pares(...pares);
  };
  variavel("$ACADVER", [[1, "AC1015"]]);
  variavel("$ACADMAINTVER", [[70, 6]]);
  variavel("$DWGCODEPAGE", [[3, "ANSI_1252"]]);
  variavel("$INSBASE", [[10, 0], [20, 0], [30, 0]]);
  variavel("$EXTMIN", [[10, extMin[0]], [20, extMin[1]], [30, 0]]);
  variavel("$EXTMAX", [[10, extMax[0]], [20, extMax[1]], [30, 0]]);
  variavel("$LIMMIN", [[10, extMin[0]], [20, extMin[1]]]);
  variavel("$LIMMAX", [[10, extMax[0]], [20, extMax[1]]]);
  variavel("$ORTHOMODE", [[70, 0]]);
  variavel("$REGENMODE", [[70, 1]]);
  variavel("$FILLMODE", [[70, 1]]);
  variavel("$QTEXTMODE", [[70, 0]]);
  variavel("$MIRRTEXT", [[70, 1]]);
  variavel("$LTSCALE", [[40, 1]]);
  variavel("$TEXTSIZE", [[40, 2.5]]);
  variavel("$TEXTSTYLE", [[7, "ROMANS"]]);
  variavel("$CLAYER", [[8, "TUBOAGUA"]]);
  variavel("$CELTYPE", [[6, "ByLayer"]]);
  variavel("$CECOLOR", [[62, 256]]);
  variavel("$CELTSCALE", [[40, 1]]);
  variavel("$ATTMODE", [[70, 1]]);
  variavel("$DIMSCALE", [[40, 1]]);
  variavel("$DIMSTYLE", [[2, "Standard"]]);
  variavel("$LUNITS", [[70, 2]]);
  variavel("$LUPREC", [[70, 2]]);
  variavel("$AUNITS", [[70, 0]]);
  variavel("$AUPREC", [[70, 0]]);
  variavel("$ELEVATION", [[40, 0]]);
  variavel("$PELEVATION", [[40, 0]]);
  variavel("$THICKNESS", [[40, 0]]);
  variavel("$HANDSEED", [[5, cab.handSeed]]);
  variavel("$MEASUREMENT", [[70, 1]]);
  variavel("$INSUNITS", [[70, 6]]); // 6 = metros
  cab.fimSecao();
  cab.secao("CLASSES");
  cab.fimSecao();

  return cab.texto() + bb.texto();
}

/** Valida a estrutura do DXF relendo os pares código/valor. */
export function validarDxf(dxf: string): { ok: boolean; erros: string[]; entidades: number } {
  const erros: string[] = [];
  const linhas = dxf.split(/\r\n|\n/);
  if (linhas.length % 2 !== 0 && linhas[linhas.length - 1] !== "") {
    erros.push("Número ímpar de linhas (pares código/valor quebrados).");
  }
  const pares: [string, string][] = [];
  for (let i = 0; i + 1 < linhas.length; i += 2) {
    pares.push([(linhas[i] ?? "").trim(), linhas[i + 1] ?? ""]);
  }
  const secoes: string[] = [];
  let entidades = 0;
  let dentroEntidades = false;
  let inserts = 0;
  let seqends = 0;
  const layersDeclarados = new Set<string>();
  const layersUsados = new Set<string>();
  let inteirosInvalidos = 0;
  let primeiroInteiroInvalido = "";
  let reaisInvalidos = 0;
  let primeiroRealInvalido = "";
  for (let i = 0; i < pares.length; i++) {
    const [codigo, valor] = pares[i] as [string, string];
    if (!/^-?\d+$/.test(codigo)) {
      erros.push(`Código inválido na linha ${i * 2 + 1}: "${codigo}"`);
      break;
    }
    // Valor decimal em código inteiro (ex.: "6.0" no código 70) é erro de
    // formatação: leitores CAD precisam recuperar ou recusam o arquivo.
    const codigoNum = Number(codigo);
    if (codigoInteiro(codigoNum) && !/^-?\d+$/.test(valor.trim())) {
      inteirosInvalidos++;
      if (!primeiroInteiroInvalido) {
        primeiroInteiroInvalido = `código ${codigo} com valor "${valor}" na linha ${i * 2 + 2}`;
      }
    }
    if (codigoReal(codigoNum) && !/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(valor.trim())) {
      reaisInvalidos++;
      if (!primeiroRealInvalido) {
        primeiroRealInvalido = `código ${codigo} com valor "${valor}" na linha ${i * 2 + 2}`;
      }
    }
    if (codigo === "0" && valor === "SECTION") {
      const nome = pares[i + 1]?.[1] ?? "";
      secoes.push(nome);
      dentroEntidades = nome === "ENTITIES";
    }
    if (codigo === "0" && valor === "ENDSEC") dentroEntidades = false;
    if (dentroEntidades && codigo === "0") {
      entidades++;
      if (valor === "INSERT") inserts++;
      if (valor === "SEQEND") seqends++;
    }
    if (codigo === "0" && valor === "LAYER") {
      for (let j = i + 1; j < Math.min(i + 10, pares.length); j++) {
        if (pares[j]?.[0] === "2") {
          layersDeclarados.add(pares[j]?.[1] ?? "");
          break;
        }
      }
    }
    if (codigo === "8") layersUsados.add(valor);
  }
  for (const esperada of ["HEADER", "TABLES", "BLOCKS", "ENTITIES", "OBJECTS"]) {
    if (!secoes.includes(esperada)) erros.push(`Seção ${esperada} ausente.`);
  }
  const ultimo = pares[pares.length - 1];
  const penultimo = pares[pares.length - 2];
  if (!(ultimo?.[1] === "EOF" || penultimo?.[1] === "EOF")) erros.push("EOF ausente no fim do arquivo.");
  if (inserts !== seqends) erros.push(`INSERTs (${inserts}) sem SEQEND correspondente (${seqends}).`);
  for (const layer of layersUsados) {
    if (!layersDeclarados.has(layer)) erros.push(`Layer usado e não declarado: ${layer}`);
  }
  if (inteirosInvalidos > 0) {
    erros.push(
      `${inteirosInvalidos} valor(es) decimal(is) em código de grupo inteiro (primeiro: ${primeiroInteiroInvalido}).`,
    );
  }
  if (reaisInvalidos > 0) {
    erros.push(
      `${reaisInvalidos} valor(es) não numérico(s) em código de grupo real (primeiro: ${primeiroRealInvalido}).`,
    );
  }
  if (!dxf.includes("AC1015")) erros.push("Versão AC1015 não declarada.");
  if (!dxf.includes("MATCHKEY")) erros.push("Atributo MATCHKEY ausente.");
  return { ok: erros.length === 0, erros, entidades };
}

const semAcento = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const sanitizarNome = (s: string): string =>
  semAcento(s).toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/**
 * Nome no padrão do modelo:
 * {SICAR}_{matricula}_{zona}_RU_{logradouro}_{numero}_{BAIRRO}.dxf
 * (ex.: 150460_1055986122_41_RU_MONS_GASPAR_SADOC_201_COSTA_AZUL.dxf)
 */
export function nomeArquivoDxf(f: FichaDxf): string {
  const sicar = f.numeroSicar.replace(/\D/g, "");
  if (!sicar || !f.logradouro.trim()) {
    return `croqui-${sanitizarNome(sicar || f.logradouro || "vazamento").toLowerCase()}.dxf`;
  }
  const matricula = f.matriculaSS.replace(/\D/g, "") || sanitizarNome(f.matriculaSS);
  const zona = f.zona.replace(/\D/g, "") || sanitizarNome(f.zona);
  let logradouro = f.logradouro.trim();
  let prefixo = "";
  const m = logradouro.match(/^(rua|r\.|avenida|av\.|travessa|tv\.|praça|praca|alameda|estrada)\s+/i);
  if (m) {
    const tipo = semAcento(m[1] ?? "").toLowerCase();
    prefixo =
      tipo.startsWith("av") ? "AV" :
      tipo.startsWith("tv") || tipo.startsWith("travessa") ? "TV" :
      tipo.startsWith("pra") ? "PC" :
      tipo.startsWith("alameda") ? "AL" :
      tipo.startsWith("estrada") ? "EST" : "RU";
    logradouro = logradouro.slice(m[0].length);
  }
  const partes = [
    sicar,
    matricula,
    zona,
    prefixo,
    sanitizarNome(logradouro),
    sanitizarNome(f.numeroRef),
    sanitizarNome(f.bairro),
  ].filter(Boolean);
  return `${partes.join("_")}.dxf`;
}
