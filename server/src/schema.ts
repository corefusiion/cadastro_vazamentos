import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const fichas = sqliteTable("fichas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  protocolo: text("protocolo").notNull().default(""),
  dataServico: text("data_servico").notNull().default(""),
  empreiteira: text("empreiteira").notNull().default(""),
  equipe: text("equipe").notNull().default(""),
  responsavel: text("responsavel").notNull().default(""),
  municipio: text("municipio").notNull().default(""),
  bairro: text("bairro").notNull().default(""),
  logradouro: text("logradouro").notNull(),
  numeroRef: text("numero_ref").notNull().default(""),
  transversal: text("transversal").notNull().default(""),
  tipoRede: text("tipo_rede").notNull().default("Rede de distribuição"),
  material: text("material").notNull().default("PVC"),
  diametroMm: real("diametro_mm").notNull().default(63),
  causa: text("causa").notNull().default(""),
  trechoM: real("trecho_m").notNull().default(0),
  escCompM: real("esc_comp_m").notNull().default(0),
  escLargM: real("esc_larg_m").notNull().default(0),
  escProfM: real("esc_prof_m").notNull().default(0),
  pavimento: text("pavimento").notNull().default(""),
  profundidadeRedeM: real("profundidade_rede_m").notNull().default(0),
  afastamentoMeioFioM: real("afastamento_meio_fio_m").notNull().default(0),
  ladoRua: text("lado_rua", { enum: ["norte", "centro", "sul"] })
    .notNull()
    .default("norte"),
  posicaoPct: real("posicao_pct").notNull().default(55),
  norte: text("norte").notNull().default("N"),
  temRegistro: integer("tem_registro", { mode: "boolean" }).notNull().default(false),
  temRamal: integer("tem_ramal", { mode: "boolean" }).notNull().default(false),
  pecas: text("pecas").notNull().default(""),
  observacoes: text("observacoes").notNull().default(""),
  status: text("status", { enum: ["concluida", "em_andamento", "pendente_cadastro"] })
    .notNull()
    .default("concluida"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
