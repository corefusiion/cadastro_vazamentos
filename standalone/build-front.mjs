// Compila o front (client/src) para standalone/public, trocando os módulos
// do SDK do Space pelos shims locais. O CSS é compilado pelo Tailwind CLI
// no script "build:css" do package.json.
import { mkdirSync, copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, "..");
const publicDir = join(aqui, "public");
mkdirSync(join(publicDir, "assets"), { recursive: true });

const resultado = await Bun.build({
  entrypoints: [join(raiz, "client/src/main.tsx")],
  outdir: join(publicDir, "assets"),
  target: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "shims-space-sdk",
      setup(build) {
        build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({
          path: join(aqui, "src/shims/client.ts"),
        }));
        build.onResolve({ filter: /^@hatch\/space-sdk\/map$/ }, () => ({
          path: join(aqui, "src/shims/map.tsx"),
        }));
        // O import de macro do Space vira import comum do shim local
        // (macros do Bun não passam pelo onResolve dos plugins).
        build.onLoad({ filter: /App\.tsx$/ }, (args) => ({
          contents: readFileSync(args.path, "utf8").replace(
            'from "@hatch/space-sdk/fields" with { type: "macro" }',
            'from "../../standalone/src/shims/fields"',
          ),
          loader: "tsx",
        }));
        // Dependências instaladas em standalone/node_modules, mesmo com o
        // código do front morando em ../client.
        build.onResolve({ filter: /^(react|react-dom|@tanstack\/react-query)(\/|$)/ }, (args) => ({
          path: Bun.resolveSync(args.path, aqui),
        }));
        // O CSS vai compilado à parte pelo Tailwind CLI.
        build.onResolve({ filter: /\.css$/ }, () => ({
          path: join(aqui, "src/shims/vazio.ts"),
        }));
      },
    },
  ],
});

if (!resultado.success) {
  for (const log of resultado.logs) console.error(log);
  process.exit(1);
}

copyFileSync(join(aqui, "index.html"), join(publicDir, "index.html"));
const logo = join(raiz, "client/src/assets/logo-embasa.jpg");
if (existsSync(logo)) copyFileSync(logo, join(publicDir, "assets/logo-embasa.jpg"));
console.log("Front compilado em standalone/public");
