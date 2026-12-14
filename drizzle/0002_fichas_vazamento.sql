DROP TABLE entry_details;
--> statement-breakpoint
DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE fichas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  protocolo TEXT NOT NULL DEFAULT '',
  data_servico TEXT NOT NULL DEFAULT '',
  empreiteira TEXT NOT NULL DEFAULT '',
  equipe TEXT NOT NULL DEFAULT '',
  responsavel TEXT NOT NULL DEFAULT '',
  municipio TEXT NOT NULL DEFAULT '',
  bairro TEXT NOT NULL DEFAULT '',
  logradouro TEXT NOT NULL,
  numero_ref TEXT NOT NULL DEFAULT '',
  transversal TEXT NOT NULL DEFAULT '',
  tipo_rede TEXT NOT NULL DEFAULT 'Rede de distribuição',
  material TEXT NOT NULL DEFAULT 'PVC',
  diametro_mm REAL NOT NULL DEFAULT 63,
  causa TEXT NOT NULL DEFAULT '',
  trecho_m REAL NOT NULL DEFAULT 0,
  esc_comp_m REAL NOT NULL DEFAULT 0,
  esc_larg_m REAL NOT NULL DEFAULT 0,
  esc_prof_m REAL NOT NULL DEFAULT 0,
  pavimento TEXT NOT NULL DEFAULT '',
  profundidade_rede_m REAL NOT NULL DEFAULT 0,
  afastamento_meio_fio_m REAL NOT NULL DEFAULT 0,
  lado_rua TEXT NOT NULL DEFAULT 'norte',
  posicao_pct REAL NOT NULL DEFAULT 55,
  norte TEXT NOT NULL DEFAULT 'N',
  tem_registro INTEGER NOT NULL DEFAULT 0,
  tem_ramal INTEGER NOT NULL DEFAULT 0,
  pecas TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'concluida',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
