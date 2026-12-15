import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const fichas = sqliteTable("fichas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  protocolo: text("protocolo").notNull().default(""),
  // Ordem de Serviço (OS) da demanda — coluna própria, usada na folha,
  // na tabela de cadastros executados e na geração em lote.
  ordemServico: text("ordem_servico").notNull().default(""),
  // Referência do local (ponto de referência informado na demanda).
  referencia: text("referencia").notNull().default(""),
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
  // Campos da folha oficial Embasa (Geoprocessamento – UMBO)
  zona: text("zona").notNull().default(""),
  numeroCroqui: text("numero_croqui").notNull().default(""),
  matriculaSS: text("matricula_ss").notNull().default(""),
  numeroSicar: text("numero_sicar").notNull().default(""),
  folhaNumero: text("folha_numero").notNull().default(""),
  escala: text("escala").notNull().default("SEM ESCALA"),
  redesExistentes: text("redes_existentes").notNull().default(""),
  // JSON: lista de peças [{tipo, dn, material, pavimento, referencia}]
  pecasLista: text("pecas_lista").notNull().default("[]"),
  // JSON: pontos [{numeroPeca, pontos, distancia, coordenada, prof, larg, comp}]
  pontos: text("pontos").notNull().default("[]"),
  status: text("status", { enum: ["concluida", "em_andamento", "pendente_cadastro"] })
    .notNull()
    .default("concluida"),
  tipoServico: text("tipo_servico").notNull().default("Correção de vazamento"),
  obsAdministrativo: text("obs_administrativo").notNull().default(""),
  // Georreferenciamento: fonte "" | "endereco" (Nominatim) | "informada"
  geoFonte: text("geo_fonte").notNull().default(""),
  geoLat: real("geo_lat").notNull().default(0),
  geoLon: real("geo_lon").notNull().default(0),
  utmE: real("utm_e").notNull().default(0),
  utmN: real("utm_n").notNull().default(0),
  // JSON do entorno real (vias/edificações OSM já em UTM): {vias, edificacoes}
  entornoJson: text("entorno_json").notNull().default(""),
  // Registro fictício do modo de simulação/teste (removível em bloco).
  simulacao: integer("simulacao", { mode: "boolean" }).notNull().default(false),
  // Amarrações a pontos fixos do logradouro (padrão clássico de cadastro):
  // distância ao alinhamento predial/meio-fio e a um ponto fixo de
  // referência (poste, esquina, canto de imóvel). 0/"" = não informado.
  amarracaoMeioFioM: real("amarracao_meio_fio_m").notNull().default(0),
  amarracaoPontoFixo: text("amarracao_ponto_fixo").notNull().default(""),
  amarracaoDistanciaM: real("amarracao_distancia_m").notNull().default(0),
  // Responsável pela obra/fiscalização (carimbo da folha).
  responsavelObra: text("responsavel_obra").notNull().default(""),
  responsavelFuncao: text("responsavel_funcao").notNull().default(""),
  // JSON: fotos da intervenção [{id, blobKey, legenda, dataHora, lat, lon,
  // largura, altura, tamanhoKb}] — os bytes ficam em ctx.blobs.
  fotosJson: text("fotos_json").notNull().default("[]"),
  // JSON: edição manual do croqui (deslocamentos de trecho/peças/rótulo/
  // círculo de destaque); "" = posicionamento automático.
  edicaoCroquiJson: text("edicao_croqui_json").notNull().default(""),
  // JSON: camada de referência importada de DXF da base da Embasa
  // (entidades LINE/LWPOLYLINE/CIRCLE/TEXT/INSERT já interpretadas).
  baseImportadaJson: text("base_importada_json").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Cache das consultas ao OpenStreetMap (Nominatim/Overpass), por chave.
export const geoCache = sqliteTable("geo_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chave: text("chave").notNull(),
  payload: text("payload").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
