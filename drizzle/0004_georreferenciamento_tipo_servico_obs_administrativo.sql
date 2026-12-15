ALTER TABLE fichas ADD COLUMN tipo_servico text NOT NULL DEFAULT 'Correção de vazamento';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN obs_administrativo text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN geo_fonte text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN geo_lat real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN geo_lon real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN utm_e real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN utm_n real NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE fichas ADD COLUMN entorno_json text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE geo_cache (
  id integer PRIMARY KEY AUTOINCREMENT,
  chave text NOT NULL,
  payload text NOT NULL,
  created_at integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX geo_cache_chave_idx ON geo_cache (chave);
