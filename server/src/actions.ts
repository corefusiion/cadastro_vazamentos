import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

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
  updatedAt: z.string(),
});

type FichaRow = typeof schema.fichas.$inferSelect;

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
      "Salva uma ficha de correção de vazamento (cria uma nova ou atualiza a existente quando o id é informado).",
    request: z.object({ id: z.number().int().positive().nullable(), ...fichaFields }),
    response: z.object({ ficha: fichaOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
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
