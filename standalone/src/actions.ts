// Ações do servidor standalone — mesmos nomes e contratos das ações do
// Space (listFichas, saveFicha, deleteFicha, uploadFoto, excluirFoto,
// geocodificarEndereco,
// buscarEntorno), para o front funcionar igual nos dois ambientes.
// A validação (zod) e a lógica de georreferenciamento (Nominatim/Overpass
// com cache) são as mesmas de server/src/actions.ts; muda só a persistência,
// que aqui passa pela camada trocável de db.ts (SQLite ou Postgres/Supabase).

import { z } from "zod";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { consultar, executar, usandoPostgres } from "./db";

// Fotos da intervenção ficam em arquivos em standalone/fotos/ (servidas
// em /fotos/<nome> pelo server.ts); a ficha guarda só os metadados.
export const pastaFotos = join(dirname(fileURLToPath(import.meta.url)), "..", "fotos");

const pecaSchema = z.object({
  tipo: z.string().trim().max(40).default(""),
  dn: z.string().trim().max(20).default(""),
  material: z.string().trim().max(40).default(""),
  pavimento: z.string().trim().max(40).default(""),
  referencia: z.string().trim().max(80).default(""),
  prof: z.string().trim().max(20).default(""),
});

const pontoSchema = z.object({
  numeroPeca: z.string().trim().max(20).default(""),
  pontos: z.string().trim().max(40).default(""),
  distancia: z.string().trim().max(30).default(""),
  coordenada: z.string().trim().max(60).default(""),
  prof: z.string().trim().max(20).default(""),
  larg: z.string().trim().max(20).default(""),
  comp: z.string().trim().max(20).default(""),
});

const fotoSchema = z.object({
  id: z.string().trim().min(1).max(80),
  blobKey: z.string().trim().min(1).max(200),
  legenda: z.string().trim().max(200).default(""),
  dataHora: z.string().trim().max(30).default(""),
  lat: z.number().min(-90).max(90).default(0),
  lon: z.number().min(-180).max(180).default(0),
  largura: z.number().int().min(0).max(20000).default(0),
  altura: z.number().int().min(0).max(20000).default(0),
  tamanhoKb: z.number().min(0).max(100000).default(0),
});
const fotoOutSchema = fotoSchema.extend({ url: z.string() });
const edicaoCroquiSchema = z.object({
  trechoInicioM: z.number().min(-200).max(200).default(0),
  trechoFimM: z.number().min(-200).max(200).default(0),
  trechoLateralM: z.number().min(-60).max(60).default(0),
  pecasM: z.array(z.number().min(-200).max(200)).max(40).default([]),
  rotuloAoLongoM: z.number().min(-200).max(200).default(0),
  rotuloLateralM: z.number().min(-60).max(60).default(0),
  destaqueAoLongoM: z.number().min(-200).max(200).default(0),
  destaqueLateralM: z.number().min(-60).max(60).default(0),
  destaqueRaioExtraM: z.number().min(-40).max(120).default(0),
});

const fichaFields = {
  protocolo: z.string().trim().max(60).default(""),
  ordemServico: z.string().trim().max(60).default(""),
  referencia: z.string().trim().max(200).default(""),
  dataServico: z.string().trim().max(10).default(""),
  empreiteira: z.string().trim().max(120).default(""),
  equipe: z.string().trim().max(80).default(""),
  responsavel: z.string().trim().max(120).default(""),
  municipio: z.string().trim().max(80).default(""),
  bairro: z.string().trim().max(80).default(""),
  logradouro: z.string().trim().min(1, "Informe o logradouro.").max(160),
  numeroRef: z.string().trim().max(40).default(""),
  transversal: z.string().trim().max(160).default(""),
  tipoRede: z.string().trim().max(60).default("Rede de distribuição"),
  material: z.string().trim().min(1).max(40),
  diametroMm: z.number().positive("Informe o diâmetro.").max(2000),
  causa: z.string().trim().max(160).default(""),
  trechoM: z.number().min(0).max(10000),
  escCompM: z.number().min(0).max(1000),
  escLargM: z.number().min(0).max(1000),
  escProfM: z.number().min(0).max(100),
  pavimento: z.string().trim().max(80).default(""),
  profundidadeRedeM: z.number().min(0).max(100),
  afastamentoMeioFioM: z.number().min(0).max(100),
  ladoRua: z.enum(["norte", "centro", "sul"]),
  posicaoPct: z.number().min(0).max(100),
  norte: z.string().trim().max(4).default("N"),
  temRegistro: z.boolean(),
  temRamal: z.boolean(),
  pecas: z.string().trim().max(500).default(""),
  observacoes: z.string().trim().max(1000).default(""),
  status: z.enum(["concluida", "em_andamento", "pendente_cadastro"]),
  // Folha oficial Embasa (Geoprocessamento – UMBO)
  zona: z.string().trim().max(40).default(""),
  numeroCroqui: z.string().trim().max(40).default(""),
  matriculaSS: z.string().trim().max(80).default(""),
  numeroSicar: z.string().trim().max(40).default(""),
  folhaNumero: z.string().trim().max(40).default(""),
  escala: z.string().trim().max(40).default("SEM ESCALA"),
  redesExistentes: z.string().trim().max(300).default(""),
  pecasLista: z.array(pecaSchema).max(40).default([]),
  pontos: z.array(pontoSchema).max(40).default([]),
  tipoServico: z.string().trim().max(120).default("Correção de vazamento"),
  obsAdministrativo: z.string().trim().max(2000).default(""),
  geoFonte: z.enum(["", "endereco", "informada", "simulacao"]).default(""),
  geoLat: z.number().min(-90).max(90).default(0),
  geoLon: z.number().min(-180).max(180).default(0),
  utmE: z.number().min(0).max(1000000).default(0),
  utmN: z.number().min(0).max(10000000).default(0),
  entornoJson: z.string().max(600000).default(""),
  simulacao: z.boolean().default(false),
  amarracaoMeioFioM: z.number().min(0).max(1000).default(0),
  amarracaoPontoFixo: z.string().trim().max(160).default(""),
  amarracaoDistanciaM: z.number().min(0).max(10000).default(0),
  responsavelObra: z.string().trim().max(120).default(""),
  responsavelFuncao: z.string().trim().max(80).default(""),
  fotos: z.array(fotoSchema).max(12).default([]),
  edicaoCroqui: edicaoCroquiSchema.nullable().default(null),
  baseImportadaJson: z.string().max(3000000).default(""),
};

const fichaOut = z.object({
  id: z.number(),
  protocolo: z.string(),
  ordemServico: z.string(),
  referencia: z.string(),
  dataServico: z.string(),
  empreiteira: z.string(),
  equipe: z.string(),
  responsavel: z.string(),
  municipio: z.string(),
  bairro: z.string(),
  logradouro: z.string(),
  numeroRef: z.string(),
  transversal: z.string(),
  tipoRede: z.string(),
  material: z.string(),
  diametroMm: z.number(),
  causa: z.string(),
  trechoM: z.number(),
  escCompM: z.number(),
  escLargM: z.number(),
  escProfM: z.number(),
  pavimento: z.string(),
  profundidadeRedeM: z.number(),
  afastamentoMeioFioM: z.number(),
  ladoRua: z.enum(["norte", "centro", "sul"]),
  posicaoPct: z.number(),
  norte: z.string(),
  temRegistro: z.boolean(),
  temRamal: z.boolean(),
  pecas: z.string(),
  observacoes: z.string(),
  status: z.enum(["concluida", "em_andamento", "pendente_cadastro"]),
  zona: z.string(),
  numeroCroqui: z.string(),
  matriculaSS: z.string(),
  numeroSicar: z.string(),
  folhaNumero: z.string(),
  escala: z.string(),
  redesExistentes: z.string(),
  pecasLista: z.array(pecaSchema),
  pontos: z.array(pontoSchema),
  tipoServico: z.string(),
  obsAdministrativo: z.string(),
  geoFonte: z.string(),
  geoLat: z.number(),
  geoLon: z.number(),
  utmE: z.number(),
  utmN: z.number(),
  entornoJson: z.string(),
  simulacao: z.boolean(),
  amarracaoMeioFioM: z.number(),
  amarracaoPontoFixo: z.string(),
  amarracaoDistanciaM: z.number(),
  responsavelObra: z.string(),
  responsavelFuncao: z.string(),
  fotos: z.array(fotoOutSchema),
  edicaoCroqui: edicaoCroquiSchema.nullable(),
  baseImportadaJson: z.string(),
  updatedAt: z.string(),
});

// ---------- Georreferenciamento (OpenStreetMap: Nominatim + Overpass) ----------
// Política de uso do Nominatim: identificação da aplicação no User-Agent e
// no máximo 1 requisição/segundo — espaçamos as chamadas e cacheamos tudo
// na tabela geo_cache para não repetir consultas.

const OSM_UA = "cadastro-vazamentos-embasa/1.0 (prototipo empreiteira; cadastro de rede de agua)";
const CACHE_MAX_MS = 30 * 24 * 60 * 60 * 1000;

let ultimaChamadaNominatim = 0;
async function espacarNominatim(): Promise<void> {
  const espera = ultimaChamadaNominatim + 1100 - Date.now();
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  ultimaChamadaNominatim = Date.now();
}

async function cacheLer(chave: string): Promise<string | null> {
  const rows = await consultar(
    "SELECT payload, created_at FROM geo_cache WHERE chave = ? LIMIT 1",
    [chave],
  );
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - Number(row.created_at) > CACHE_MAX_MS) return null;
  return String(row.payload);
}

async function cacheGravar(chave: string, payload: string): Promise<void> {
  const agora = Date.now();
  const existente = await consultar("SELECT id FROM geo_cache WHERE chave = ? LIMIT 1", [chave]);
  if (existente[0]) {
    await executar("UPDATE geo_cache SET payload = ?, created_at = ? WHERE id = ?", [
      payload,
      agora,
      existente[0].id,
    ]);
  } else {
    await executar("INSERT INTO geo_cache (chave, payload, created_at) VALUES (?, ?, ?)", [
      chave,
      payload,
      agora,
    ]);
  }
}

const ABREVIACOES: [RegExp, string][] = [
  [/\bMons\.?/gi, "Monsenhor"],
  [/\bR\.?(?=\s)/gi, "Rua"],
  [/\bAv\.?(?=\s)/gi, "Avenida"],
  [/\bDr\.?(?=\s)/gi, "Doutor"],
  [/\bDra\.?(?=\s)/gi, "Doutora"],
  [/\bPe\.?(?=\s)/gi, "Padre"],
  [/\bProf\.?(?=\s)/gi, "Professor"],
  [/\bEng\.?(?=\s)/gi, "Engenheiro"],
  [/\bCel\.?(?=\s)/gi, "Coronel"],
  [/\bGen\.?(?=\s)/gi, "General"],
  [/\bPres\.?(?=\s)/gi, "Presidente"],
  [/\bSta\.?(?=\s)/gi, "Santa"],
  [/\bSto\.?(?=\s)/gi, "Santo"],
];

function expandirAbreviacoes(texto: string): string {
  let t = texto;
  for (const [re, sub] of ABREVIACOES) t = t.replace(re, sub);
  return t;
}

interface ResultadoGeo {
  lat: number;
  lon: number;
  displayName: string;
}

async function consultarNominatim(consulta: string): Promise<ResultadoGeo | null> {
  const chave = `nominatim:${consulta.toLowerCase()}`;
  const emCache = await cacheLer(chave);
  if (emCache !== null) {
    return emCache ? (JSON.parse(emCache) as ResultadoGeo) : null;
  }
  await espacarNominatim();
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&q=" +
    encodeURIComponent(consulta);
  const resp = await fetch(url, { headers: { "User-Agent": OSM_UA, Accept: "application/json" } });
  if (!resp.ok) throw new Error(`Nominatim respondeu ${resp.status}`);
  const dados = (await resp.json()) as { lat?: string; lon?: string; display_name?: string }[];
  const primeiro = Array.isArray(dados) ? dados[0] : undefined;
  const resultado: ResultadoGeo | null =
    primeiro && primeiro.lat && primeiro.lon
      ? { lat: Number(primeiro.lat), lon: Number(primeiro.lon), displayName: primeiro.display_name ?? "" }
      : null;
  await cacheGravar(chave, resultado ? JSON.stringify(resultado) : "");
  return resultado;
}

const viaSchema = z.object({
  nome: z.string(),
  tipo: z.string(),
  pontos: z.array(z.tuple([z.number(), z.number()])),
});
const edificacaoSchema = z.object({
  pontos: z.array(z.tuple([z.number(), z.number()])),
});

interface ElementoOverpass {
  type?: string;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

function simplificar(pontos: [number, number][], minGraus: number, maxPontos: number): [number, number][] {
  if (pontos.length <= 2) return pontos;
  const saida: [number, number][] = [pontos[0] as [number, number]];
  for (let i = 1; i < pontos.length - 1; i++) {
    const p = pontos[i] as [number, number];
    const ultimo = saida[saida.length - 1] as [number, number];
    if (Math.abs(p[0] - ultimo[0]) + Math.abs(p[1] - ultimo[1]) >= minGraus) saida.push(p);
  }
  saida.push(pontos[pontos.length - 1] as [number, number]);
  if (saida.length <= maxPontos) return saida;
  const passo = Math.ceil(saida.length / maxPontos);
  const reduzido = saida.filter((_, i) => i % passo === 0);
  const fim = saida[saida.length - 1] as [number, number];
  if (reduzido[reduzido.length - 1] !== fim) reduzido.push(fim);
  return reduzido;
}


function parseLista<T>(json: string, item: z.ZodType<T>): T[] {
  try {
    const parsed: unknown = JSON.parse(json);
    const result = z.array(item).safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

// ---------- Mapeamento linha do banco <-> ficha ----------
const COLUNAS = [
  "protocolo", "ordem_servico", "referencia", "data_servico", "empreiteira",
  "equipe", "responsavel", "municipio", "bairro", "logradouro", "numero_ref",
  "transversal", "tipo_rede", "material", "diametro_mm", "causa", "trecho_m",
  "esc_comp_m", "esc_larg_m", "esc_prof_m", "pavimento", "profundidade_rede_m",
  "afastamento_meio_fio_m", "lado_rua", "posicao_pct", "norte", "tem_registro",
  "tem_ramal", "pecas", "observacoes", "zona", "numero_croqui", "matricula_ss",
  "numero_sicar", "folha_numero", "escala", "redes_existentes", "pecas_lista",
  "pontos", "status", "tipo_servico", "obs_administrativo", "geo_fonte",
  "geo_lat", "geo_lon", "utm_e", "utm_n", "entorno_json", "simulacao",
  "amarracao_meio_fio_m", "amarracao_ponto_fixo", "amarracao_distancia_m",
  "responsavel_obra", "responsavel_funcao", "fotos_json",
  "edicao_croqui_json", "base_importada_json",
] as const;

const camel = (s: string): string =>
  s === "matricula_ss"
    ? "matriculaSS"
    : s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function linhaParaFicha(row: Record<string, unknown>): z.infer<typeof fichaOut> {
  const bruto: Record<string, unknown> = { id: Number(row.id) };
  for (const coluna of COLUNAS) {
    const valor = row[coluna];
    if (coluna === "pecas_lista") bruto.pecasLista = parseLista(String(valor ?? "[]"), pecaSchema);
    else if (coluna === "pontos") bruto.pontos = parseLista(String(valor ?? "[]"), pontoSchema);
    else if (coluna === "fotos_json")
      bruto.fotos = parseLista(String(valor ?? "[]"), fotoSchema).map((f) => ({
        ...f,
        url: `/${f.blobKey}`,
      }));
    else if (coluna === "edicao_croqui_json") {
      bruto.edicaoCroqui = null;
      if (valor) {
        try {
          const parsed = edicaoCroquiSchema.safeParse(JSON.parse(String(valor)));
          bruto.edicaoCroqui = parsed.success ? parsed.data : null;
        } catch {
          bruto.edicaoCroqui = null;
        }
      }
    }
    else if (coluna === "tem_registro" || coluna === "tem_ramal" || coluna === "simulacao")
      bruto[camel(coluna)] = valor === true || valor === 1 || valor === "1";
    else if (typeof valor === "string" && /(_mm|_m|_pct|_lat|_lon|utm_)/.test(coluna))
      bruto[camel(coluna)] = Number(valor);
    else bruto[camel(coluna)] = valor ?? "";
  }
  bruto.updatedAt = new Date(Number(row.updated_at ?? Date.now())).toISOString();
  return fichaOut.parse(bruto);
}

const saveSchema = z.object({ id: z.number().int().positive().nullable(), ...fichaFields });

export const acoes = {
  async listFichas(args: unknown) {
    const { limit } = z
      .object({ limit: z.number().int().positive().max(500).default(200) })
      .parse(args ?? {});
    const rows = await consultar(
      "SELECT * FROM fichas ORDER BY id DESC LIMIT ?",
      [limit],
    );
    return { fichas: rows.map(linhaParaFicha) };
  },

  async saveFicha(args: unknown) {
    const dados = saveSchema.parse(args);
    const { id, pecasLista, pontos, fotos, edicaoCroqui, ...resto } = dados;
    const valores: Record<string, unknown> = {
      ...resto,
      pecasLista: JSON.stringify(pecasLista),
      pontos: JSON.stringify(pontos),
      fotosJson: JSON.stringify(fotos),
      edicaoCroquiJson: edicaoCroqui ? JSON.stringify(edicaoCroqui) : "",
    };
    const agora = Date.now();
    const params = COLUNAS.map((coluna) => {
      const valor = valores[camel(coluna)];
      return typeof valor === "boolean" && !usandoPostgres ? (valor ? 1 : 0) : (valor ?? "");
    });
    let rows: Record<string, unknown>[];
    if (id === null) {
      rows = await consultar(
        `INSERT INTO fichas (${COLUNAS.join(", ")}, created_at, updated_at)
         VALUES (${COLUNAS.map(() => "?").join(", ")}, ?, ?) RETURNING *`,
        [...params, agora, agora],
      );
    } else {
      rows = await consultar(
        `UPDATE fichas SET ${COLUNAS.map((c) => `${c} = ?`).join(", ")}, updated_at = ?
         WHERE id = ? RETURNING *`,
        [...params, agora, id],
      );
      if (!rows[0]) throw new Error("Ficha não encontrada para atualizar.");
    }
    const row = rows[0];
    if (!row) throw new Error("Não foi possível salvar a ficha.");
    return { ficha: linhaParaFicha(row) };
  },

  async uploadFoto(args: unknown) {
    const dados = z
      .object({
        dataBase64: z.string().min(100).max(1200000),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      })
      .parse(args);
    const bytes = Buffer.from(dados.dataBase64, "base64");
    if (bytes.length > 900000) {
      throw new Error("Foto grande demais mesmo após a compressão. Tente outra imagem.");
    }
    const ext = dados.mimeType === "image/png" ? "png" : dados.mimeType === "image/webp" ? "webp" : "jpg";
    const nome = `${crypto.randomUUID()}.${ext}`;
    await mkdir(pastaFotos, { recursive: true });
    await writeFile(join(pastaFotos, nome), bytes);
    return { blobKey: `fotos/${nome}`, url: `/fotos/${nome}` };
  },

  async excluirFoto(args: unknown) {
    const { blobKey } = z.object({ blobKey: z.string().trim().min(1).max(200) }).parse(args);
    if (!blobKey.startsWith("fotos/") || blobKey.includes("..")) return { ok: false };
    await unlink(join(pastaFotos, blobKey.slice("fotos/".length))).catch(() => undefined);
    return { ok: true };
  },

  async deleteFicha(args: unknown) {
    const { id } = z.object({ id: z.number().int().positive() }).parse(args);
    await executar("DELETE FROM fichas WHERE id = ?", [id]);
    return { ok: true };
  },

  async geocodificarEndereco(args: unknown) {
    const dados = z
      .object({
        logradouro: z.string().trim().min(1).max(160),
        numeroRef: z.string().trim().max(40).default(""),
        bairro: z.string().trim().max(80).default(""),
        municipio: z.string().trim().max(80).default("Salvador/BA"),
      })
      .parse(args);
    const rua = expandirAbreviacoes(dados.logradouro);
    const cidade = dados.municipio.replace("/", ", ");
    const tentativas = [
      [rua, dados.numeroRef, dados.bairro, cidade, "Brasil"].filter(Boolean).join(", "),
      [rua, dados.bairro, cidade, "Brasil"].filter(Boolean).join(", "),
      [rua, cidade, "Brasil"].filter(Boolean).join(", "),
    ];
    try {
      for (const consulta of tentativas) {
        const r = await consultarNominatim(consulta);
        if (r) {
          return { ok: true, erro: "", lat: r.lat, lon: r.lon, displayName: r.displayName, consulta };
        }
      }
      return {
        ok: false,
        erro: "Endereço não encontrado no OpenStreetMap. Confira logradouro/bairro ou informe as coordenadas manualmente.",
        lat: 0, lon: 0, displayName: "", consulta: tentativas[0] ?? "",
      };
    } catch {
      return {
        ok: false,
        erro: "Não foi possível consultar o OpenStreetMap agora (rede/serviço indisponível). O croqui esquemático continua disponível.",
        lat: 0, lon: 0, displayName: "", consulta: tentativas[0] ?? "",
      };
    }
  },

  async buscarEntorno(args: unknown) {
    const dados = z
      .object({
        lat: z.number().min(-90).max(90),
        lon: z.number().min(-180).max(180),
        raioM: z.number().int().min(40).max(300).default(120),
      })
      .parse(args);
    const chave = `overpass:${dados.lat.toFixed(5)},${dados.lon.toFixed(5)},${dados.raioM}`;
    try {
      const emCache = await cacheLer(chave);
      if (emCache) {
        const parsed = JSON.parse(emCache) as {
          vias: z.infer<typeof viaSchema>[];
          edificacoes: z.infer<typeof edificacaoSchema>[];
        };
        return { ok: true, erro: "", vias: parsed.vias, edificacoes: parsed.edificacoes };
      }
      const consulta =
        `[out:json][timeout:25];` +
        `(way["highway"](around:${dados.raioM},${dados.lat},${dados.lon});` +
        `way["building"](around:${dados.raioM},${dados.lat},${dados.lon}););out geom 400;`;
      let dadosOverpass: { elements?: ElementoOverpass[] } | null = null;
      const endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
      ];
      for (let i = 0; i < endpoints.length && !dadosOverpass; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 2500));
        try {
          const tentativa = await fetch(`${endpoints[i]}?data=${encodeURIComponent(consulta)}`, {
            headers: { "User-Agent": OSM_UA, Accept: "application/json" },
          });
          if (!tentativa.ok) continue;
          const json = (await tentativa.json()) as { elements?: ElementoOverpass[] };
          if (Array.isArray(json.elements)) dadosOverpass = json;
        } catch {
          // tenta o próximo endpoint
        }
      }
      if (!dadosOverpass) throw new Error("Overpass indisponível no momento");
      const vias: z.infer<typeof viaSchema>[] = [];
      const edificacoes: z.infer<typeof edificacaoSchema>[] = [];
      for (const el of dadosOverpass.elements ?? []) {
        if (!el.geometry || el.geometry.length < 2) continue;
        const pontosBrutos = el.geometry.map((g) => [g.lat, g.lon] as [number, number]);
        if (el.tags?.highway) {
          if (vias.length >= 80) continue;
          vias.push({
            nome: el.tags.name ?? "",
            tipo: el.tags.highway,
            pontos: simplificar(pontosBrutos, 0.000012, 80),
          });
        } else if (el.tags?.building) {
          if (edificacoes.length >= 160) continue;
          edificacoes.push({ pontos: simplificar(pontosBrutos, 0.000008, 40) });
        }
      }
      await cacheGravar(chave, JSON.stringify({ vias, edificacoes }));
      return { ok: true, erro: "", vias, edificacoes };
    } catch {
      return {
        ok: false,
        erro: "Não foi possível buscar o entorno real agora (Overpass indisponível). O croqui esquemático continua disponível.",
        vias: [],
        edificacoes: [],
      };
    }
  },
};

export type NomeAcao = keyof typeof acoes;
