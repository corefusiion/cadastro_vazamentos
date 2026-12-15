// Servidor standalone (Bun): serve o front compilado (public/) e a API de
// ações em POST /actions, no mesmo formato que o front usa no Space:
//   { "action": "listFichas", "args": { "limit": 200 } }
// Banco: SQLite local ou PostgreSQL/Supabase, conforme DATABASE_URL.

import { existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { acoes, pastaFotos, type NomeAcao } from "./actions";
import { migrar, usandoPostgres } from "./db";

const porta = Number(process.env.PORTA ?? process.env.PORT ?? 3000);
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

console.log(await migrar());

const tipos: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

Bun.serve({
  port: porta,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true, banco: usandoPostgres ? "postgres" : "sqlite" });
    }

    if (url.pathname === "/actions" && req.method === "POST") {
      try {
        const corpo = (await req.json()) as { action?: string; args?: unknown };
        const nome = corpo.action as NomeAcao | undefined;
        if (!nome || !(nome in acoes)) {
          return Response.json({ error: `Ação desconhecida: ${corpo.action}` }, { status: 400 });
        }
        const resultado = await acoes[nome](corpo.args ?? {});
        return Response.json(resultado);
      } catch (e) {
        const mensagem = e instanceof Error ? e.message : "Erro inesperado no servidor.";
        return Response.json({ error: mensagem }, { status: 400 });
      }
    }

    // Fotos da intervenção (standalone/fotos/).
    if (url.pathname.startsWith("/fotos/")) {
      const nome = url.pathname.slice("/fotos/".length);
      const caminhoFoto = normalize(join(pastaFotos, nome));
      if (caminhoFoto.startsWith(pastaFotos) && existsSync(caminhoFoto)) {
        const tiposFoto: Record<string, string> = {
          ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg",
          ".png": "image/png",
          ".webp": "image/webp",
        };
        return new Response(Bun.file(caminhoFoto), {
          headers: {
            "Content-Type": tiposFoto[caminhoFoto.slice(caminhoFoto.lastIndexOf("."))] ?? "application/octet-stream",
          },
        });
      }
      return new Response("Foto não encontrada.", { status: 404 });
    }

    // Arquivos estáticos do front (com fallback para o index.html).
    const caminho = normalize(join(publicDir, url.pathname === "/" ? "index.html" : url.pathname));
    if (caminho.startsWith(publicDir) && existsSync(caminho)) {
      const extensao = caminho.slice(caminho.lastIndexOf("."));
      return new Response(Bun.file(caminho), {
        headers: { "Content-Type": tipos[extensao] ?? "application/octet-stream" },
      });
    }
    const index = join(publicDir, "index.html");
    if (existsSync(index)) {
      return new Response(Bun.file(index), { headers: { "Content-Type": tipos[".html"] } });
    }
    return new Response(
      "Front ainda não compilado. Rode: bun run build (na pasta standalone).",
      { status: 503 },
    );
  },
});

console.log(`Cadastro de vazamentos (standalone) em http://localhost:${porta}`);
console.log(`Banco: ${usandoPostgres ? "PostgreSQL via DATABASE_URL (Supabase)" : "SQLite local"}`);
