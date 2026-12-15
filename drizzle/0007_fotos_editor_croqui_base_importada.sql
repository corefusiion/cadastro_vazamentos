ALTER TABLE fichas ADD COLUMN fotos_json TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN edicao_croqui_json TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN base_importada_json TEXT NOT NULL DEFAULT '';
