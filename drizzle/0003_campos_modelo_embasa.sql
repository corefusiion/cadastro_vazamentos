ALTER TABLE fichas ADD COLUMN zona TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN numero_croqui TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN matricula_ss TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN numero_sicar TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN folha_numero TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN escala TEXT NOT NULL DEFAULT 'SEM ESCALA';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN redes_existentes TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN pecas_lista TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN pontos TEXT NOT NULL DEFAULT '[]';
