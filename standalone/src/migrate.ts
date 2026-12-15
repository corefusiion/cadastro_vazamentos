// Aplica o schema no banco configurado (SQLite local ou Postgres/Supabase).
// Uso: bun run migrate   (com ou sem DATABASE_URL no ambiente/.env)
import { migrar } from "./db";

console.log(await migrar());
process.exit(0);
