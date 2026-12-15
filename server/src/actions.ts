import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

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
export type EdicaoCroqui = z.infer<typeof edicaoCroquiSchema>;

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

type FichaRow = typeof schema.fichas.$inferSelect;

function parseLista<T>(json: string, item: z.ZodType<T>): T[] {
  try {
    const parsed: unknown = JSON.parse(json);
    const result = z.array(item).safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

async function toOut(ctx: Ctx, row: FichaRow): Promise<z.infer<typeof fichaOut>> {
  const fotosBase = parseLista(row.fotosJson, fotoSchema);
  const fotos = await Promise.all(
    fotosBase.map(async (f) => ({ ...f, url: await ctx.blobs.getUrl(f.blobKey).catch(() => "") })),
  );
  let edicaoCroqui: EdicaoCroqui | null = null;
  if (row.edicaoCroquiJson) {
    try {
      const parsed = edicaoCroquiSchema.safeParse(JSON.parse(row.edicaoCroquiJson));
      edicaoCroqui = parsed.success ? parsed.data : null;
    } catch {
      edicaoCroqui = null;
    }
  }
  return {
    id: row.id,
    protocolo: row.protocolo,
    ordemServico: row.ordemServico,
    referencia: row.referencia,
    dataServico: row.dataServico,
    empreiteira: row.empreiteira,
    equipe: row.equipe,
    responsavel: row.responsavel,
    municipio: row.municipio,
    bairro: row.bairro,
    logradouro: row.logradouro,
    numeroRef: row.numeroRef,
    transversal: row.transversal,
    tipoRede: row.tipoRede,
    material: row.material,
    diametroMm: row.diametroMm,
    causa: row.causa,
    trechoM: row.trechoM,
    escCompM: row.escCompM,
    escLargM: row.escLargM,
    escProfM: row.escProfM,
    pavimento: row.pavimento,
    profundidadeRedeM: row.profundidadeRedeM,
    afastamentoMeioFioM: row.afastamentoMeioFioM,
    ladoRua: row.ladoRua,
    posicaoPct: row.posicaoPct,
    norte: row.norte,
    temRegistro: row.temRegistro,
    temRamal: row.temRamal,
    pecas: row.pecas,
    observacoes: row.observacoes,
    status: row.status,
    zona: row.zona,
    numeroCroqui: row.numeroCroqui,
    matriculaSS: row.matriculaSS,
    numeroSicar: row.numeroSicar,
    folhaNumero: row.folhaNumero,
    escala: row.escala,
    redesExistentes: row.redesExistentes,
    pecasLista: parseLista(row.pecasLista, pecaSchema),
    pontos: parseLista(row.pontos, pontoSchema),
    tipoServico: row.tipoServico,
    obsAdministrativo: row.obsAdministrativo,
    geoFonte: row.geoFonte,
    geoLat: row.geoLat,
    geoLon: row.geoLon,
    utmE: row.utmE,
    utmN: row.utmN,
    entornoJson: row.entornoJson,
    simulacao: row.simulacao,
    amarracaoMeioFioM: row.amarracaoMeioFioM,
    amarracaoPontoFixo: row.amarracaoPontoFixo,
    amarracaoDistanciaM: row.amarracaoDistanciaM,
    responsavelObra: row.responsavelObra,
    responsavelFuncao: row.responsavelFuncao,
    fotos,
    edicaoCroqui,
    baseImportadaJson: row.baseImportadaJson,
    updatedAt: row.updatedAt.toISOString(),
  };
}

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

async function cacheLer(ctx: Ctx, chave: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.geoCache).where(eq(schema.geoCache.chave, chave)).limit(1);
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - row.createdAt.getTime() > CACHE_MAX_MS) return null;
  return row.payload;
}

async function cacheGravar(ctx: Ctx, chave: string, payload: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const agora = new Date();
  const existente = await db
    .select({ id: schema.geoCache.id })
    .from(schema.geoCache)
    .where(eq(schema.geoCache.chave, chave))
    .limit(1);
  if (existente[0]) {
    await db
      .update(schema.geoCache)
      .set({ payload, createdAt: agora })
      .where(eq(schema.geoCache.id, existente[0].id));
  } else {
    await db.insert(schema.geoCache).values({ chave, payload, createdAt: agora });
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

async function consultarNominatim(ctx: Ctx, consulta: string): Promise<ResultadoGeo | null> {
  const chave = `nominatim:${consulta.toLowerCase()}`;
  const emCache = await cacheLer(ctx, chave);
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
  await cacheGravar(ctx, chave, resultado ? JSON.stringify(resultado) : "");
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

export const Actions = {
  listFichas: defineAction({
    description: "Lista as fichas de correção de vazamento salvas, da mais recente para a mais antiga.",
    request: z.object({ limit: z.number().int().positive().max(500).default(200) }),
    response: z.object({ fichas: z.array(fichaOut) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.fichas)
        .orderBy(desc(schema.fichas.id))
        .limit(args.limit);
      return { fichas: await Promise.all(rows.map((r) => toOut(ctx, r))) };
    },
  }),

  saveFicha: defineAction({
    description:
      "Salva uma ficha de correção de vazamento no padrão Embasa (cria uma nova ou atualiza a existente quando o id é informado).",
    request: z.object({ id: z.number().int().positive().nullable(), ...fichaFields }),
    response: z.object({ ficha: fichaOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, pecasLista, pontos, fotos, edicaoCroqui, ...rest } = args;
      const values = {
        ...rest,
        pecasLista: JSON.stringify(pecasLista),
        pontos: JSON.stringify(pontos),
        fotosJson: JSON.stringify(fotos),
        edicaoCroquiJson: edicaoCroqui ? JSON.stringify(edicaoCroqui) : "",
      };
      const now = new Date();
      let row: FichaRow | undefined;
      if (id === null) {
        [row] = await db
          .insert(schema.fichas)
          .values({ ...values, createdAt: now, updatedAt: now })
          .returning();
      } else {
        [row] = await db
          .update(schema.fichas)
          .set({ ...values, updatedAt: now })
          .where(eq(schema.fichas.id, id))
          .returning();
        if (!row) throw new Error("Ficha não encontrada para atualizar.");
      }
      if (!row) throw new Error("Não foi possível salvar a ficha.");
      ctx.invalidateQueries();
      return { ficha: await toOut(ctx, row) };
    },
  }),

  geocodificarEndereco: defineAction({
    description:
      "Geocodifica um endereço (logradouro, número, bairro, município) no OpenStreetMap/Nominatim e devolve latitude/longitude.",
    request: z.object({
      logradouro: z.string().trim().min(1).max(160),
      numeroRef: z.string().trim().max(40).default(""),
      bairro: z.string().trim().max(80).default(""),
      municipio: z.string().trim().max(80).default("Salvador/BA"),
    }),
    response: z.object({
      ok: z.boolean(),
      erro: z.string(),
      lat: z.number(),
      lon: z.number(),
      displayName: z.string(),
      consulta: z.string(),
    }),
    async handler(ctx, args) {
      const rua = expandirAbreviacoes(args.logradouro);
      const cidade = args.municipio.replace("/", ", ");
      const tentativas = [
        [rua, args.numeroRef, args.bairro, cidade, "Brasil"].filter(Boolean).join(", "),
        [rua, args.bairro, cidade, "Brasil"].filter(Boolean).join(", "),
        [rua, cidade, "Brasil"].filter(Boolean).join(", "),
      ];
      try {
        for (const consulta of tentativas) {
          const r = await consultarNominatim(ctx, consulta);
          if (r) {
            return { ok: true, erro: "", lat: r.lat, lon: r.lon, displayName: r.displayName, consulta };
          }
        }
        return {
          ok: false,
          erro: "Endereço não encontrado no OpenStreetMap. Confira logradouro/bairro ou informe as coordenadas manualmente.",
          lat: 0,
          lon: 0,
          displayName: "",
          consulta: tentativas[0] ?? "",
        };
      } catch {
        return {
          ok: false,
          erro: "Não foi possível consultar o OpenStreetMap agora (rede/serviço indisponível). O croqui esquemático continua disponível.",
          lat: 0,
          lon: 0,
          displayName: "",
          consulta: tentativas[0] ?? "",
        };
      }
    },
  }),

  buscarEntorno: defineAction({
    description:
      "Busca a geometria real do entorno (vias e edificações do OpenStreetMap via Overpass) num raio em torno de latitude/longitude.",
    request: z.object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      raioM: z.number().int().min(40).max(300).default(120),
    }),
    response: z.object({
      ok: z.boolean(),
      erro: z.string(),
      vias: z.array(viaSchema),
      edificacoes: z.array(edificacaoSchema),
    }),
    async handler(ctx, args) {
      const chave = `overpass:${args.lat.toFixed(5)},${args.lon.toFixed(5)},${args.raioM}`;
      try {
        const emCache = await cacheLer(ctx, chave);
        if (emCache) {
          const parsed = JSON.parse(emCache) as {
            vias: z.infer<typeof viaSchema>[];
            edificacoes: z.infer<typeof edificacaoSchema>[];
          };
          return { ok: true, erro: "", vias: parsed.vias, edificacoes: parsed.edificacoes };
        }
        const consulta =
          `[out:json][timeout:25];` +
          `(way["highway"](around:${args.raioM},${args.lat},${args.lon});` +
          `way["building"](around:${args.raioM},${args.lat},${args.lon}););out geom 400;`;
        // O Overpass principal às vezes responde 502/504 sob carga e os
        // espelhos podem devolver XML de erro com HTTP 200 — por isso
        // validamos o JSON e tentamos o próximo endpoint/repetição.
        let dados: { elements?: ElementoOverpass[] } | null = null;
        const endpoints = [
          "https://overpass-api.de/api/interpreter",
          "https://overpass-api.de/api/interpreter",
          "https://overpass.kumi.systems/api/interpreter",
        ];
        for (let i = 0; i < endpoints.length && !dados; i++) {
          if (i > 0) await new Promise((r) => setTimeout(r, 2500));
          try {
            const tentativa = await fetch(`${endpoints[i]}?data=${encodeURIComponent(consulta)}`, {
              headers: { "User-Agent": OSM_UA, Accept: "application/json" },
            });
            if (!tentativa.ok) continue;
            const json = (await tentativa.json()) as { elements?: ElementoOverpass[] };
            if (Array.isArray(json.elements)) dados = json;
          } catch {
            // tenta o próximo endpoint
          }
        }
        if (!dados) throw new Error("Overpass indisponível no momento");
        const vias: z.infer<typeof viaSchema>[] = [];
        const edificacoes: z.infer<typeof edificacaoSchema>[] = [];
        for (const el of dados.elements ?? []) {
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
        await cacheGravar(ctx, chave, JSON.stringify({ vias, edificacoes }));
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
  }),

  uploadFoto: defineAction({
    description:
      "Envia uma foto da intervenção (já comprimida no cliente) e devolve a chave/URL para anexar à ficha.",
    request: z.object({
      dataBase64: z.string().min(100).max(1200000),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    }),
    response: z.object({ blobKey: z.string(), url: z.string() }),
    async handler(ctx, args) {
      const binario = atob(args.dataBase64);
      const bytes = new Uint8Array(binario.length);
      for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
      if (bytes.length > 900000) {
        throw new Error("Foto grande demais mesmo após a compressão. Tente outra imagem.");
      }
      const ext = args.mimeType === "image/png" ? "png" : args.mimeType === "image/webp" ? "webp" : "jpg";
      const blobKey = `fotos/${crypto.randomUUID()}.${ext}`;
      await ctx.blobs.put(blobKey, bytes, { contentType: args.mimeType });
      return { blobKey, url: await ctx.blobs.getUrl(blobKey) };
    },
  }),

  excluirFoto: defineAction({
    description: "Remove o arquivo de uma foto da intervenção que foi desanexada da ficha.",
    request: z.object({ blobKey: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (!args.blobKey.startsWith("fotos/")) return { ok: false };
      await ctx.blobs.delete(args.blobKey).catch(() => undefined);
      return { ok: true };
    },
  }),

  deleteFicha: defineAction({
    description: "Exclui uma ficha de correção de vazamento pelo id.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.fichas).where(eq(schema.fichas.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
