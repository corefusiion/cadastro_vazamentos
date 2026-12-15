ALTER TABLE fichas ADD COLUMN simulacao integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN amarracao_meio_fio_m real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN amarracao_ponto_fixo text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN amarracao_distancia_m real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN responsavel_obra text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN responsavel_funcao text NOT NULL DEFAULT '';
