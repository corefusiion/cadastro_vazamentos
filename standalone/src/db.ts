// Camada de banco trocável por variável de ambiente:
// - DATABASE_URL vazio ou "file:./dados.db"  -> SQLite local (bun:sqlite)
// - DATABASE_URL "postgres://..."            -> PostgreSQL (Supabase)
// O restante do servidor usa sempre SQL com "?" como placeholder; aqui a
// conversão para "$1, $2..." do Postgres é automática.

import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL?.trim() ?? "";
export const usandoPostgres = /^postgres(ql)?:\/\//.test(url);

type Linha = Record<string, unknown>;

let sqlite: Database | null = null;
// Cliente do pacote "postgres" (carregado só quando DATABASE_URL é Postgres).
let pg: ((strings: TemplateStringsArray, ...valores: unknown[]) => Promise<Linha[]>) & {
  unsafe: (sql: string, params?: unknown[]) => Promise<Linha[]>;
} | null = null;

async function clientePg() {
  if (!pg) {
    const { default: postgres } = await import("postgres");
    pg = postgres(url, { max: 5 }) as typeof pg;
  }
  return pg;
}

function bancoSqlite(): Database {
  if (!sqlite) {
    const caminho = url.startsWith("file:") ? url.slice("file:".length) : "./dados.db";
    sqlite = new Database(caminho, { create: true });
    sqlite.exec("PRAGMA journal_mode = WAL;");
  }
  return sqlite;
}

const paraPg = (sql: string): string => {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
};

/** Consulta que devolve linhas (SELECT ... RETURNING etc.). */
export async function consultar(sql: string, params: unknown[] = []): Promise<Linha[]> {
  if (usandoPostgres) {
    const cliente = await clientePg();
    return cliente.unsafe(paraPg(sql), params);
  }
  return bancoSqlite()
    .query(sql)
    .all(...(params as never[])) as Linha[];
}

/** Comando sem retorno de linhas (INSERT/UPDATE/DELETE/DDL). */
export async function executar(sql: string, params: unknown[] = []): Promise<void> {
  if (usandoPostgres) {
    const cliente = await clientePg();
    await cliente.unsafe(paraPg(sql), params);
    return;
  }
  bancoSqlite()
    .query(sql)
    .run(...(params as never[]));
}

/** Aplica o schema (CREATE TABLE IF NOT EXISTS) do banco configurado. */
export async function migrar(): Promise<string> {
  const aqui = dirname(fileURLToPath(import.meta.url));
  const arquivo = usandoPostgres ? "schema-postgres.sql" : "schema-sqlite.sql";
  const ddl = readFileSync(join(aqui, "..", arquivo), "utf8");
  const comandos = ddl
    .split(/;\s*\n/)
    .map((c) => c.replace(/^--.*$/gm, "").trim())
    .filter(Boolean);
  for (const comando of comandos) await executar(comando);
  // Colunas das melhorias 2/4/6 em bancos criados antes delas.
  const colunasNovas: [string, string][] = [
    ["fotos_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["edicao_croqui_json", "TEXT NOT NULL DEFAULT ''"],
    ["base_importada_json", "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [coluna, definicao] of colunasNovas) {
    try {
      await executar(
        usandoPostgres
          ? `ALTER TABLE fichas ADD COLUMN IF NOT EXISTS ${coluna} ${definicao.toLowerCase()}`
          : `ALTER TABLE fichas ADD COLUMN ${coluna} ${definicao}`,
      );
    } catch {
      // Coluna já existe (banco novo ou já migrado).
    }
  }
  return usandoPostgres
    ? "PostgreSQL (Supabase) — tabelas fichas e geo_cache prontas."
    : "SQLite local — tabelas fichas e geo_cache prontas.";
}
