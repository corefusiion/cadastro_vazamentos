import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const pecaSchema = z.object({
  tipo: z.string().trim().max(40).default(""),
  dn: z.string().trim().max(20).default(""),
  material: z.string().trim().max(40).default(""),
  pavimento: z.string().trim().max(40).default(""),
  referencia: z.string().trim().max(80).default(""),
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

const fichaFields = {
  protocolo: z.string().trim().max(60).default(""),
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
};

const fichaOut = z.object({
  id: z.number(),
  protocolo: z.string(),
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

function toOut(row: FichaRow): z.infer<typeof fichaOut> {
  return {
    id: row.id,
    protocolo: row.protocolo,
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
    updatedAt: row.updatedAt.toISOString(),
  };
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
      return { fichas: rows.map(toOut) };
    },
  }),

  saveFicha: defineAction({
    description:
      "Salva uma ficha de correção de vazamento no padrão Embasa (cria uma nova ou atualiza a existente quando o id é informado).",
    request: z.object({ id: z.number().int().positive().nullable(), ...fichaFields }),
    response: z.object({ ficha: fichaOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, pecasLista, pontos, ...rest } = args;
      const values = {
        ...rest,
        pecasLista: JSON.stringify(pecasLista),
        pontos: JSON.stringify(pontos),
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
      return { ficha: toOut(row) };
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
