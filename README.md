# Cadastro de Correção de Vazamento — Ficha e Croqui

Sistema para a empreiteira registrar correções de vazamento em rede de
água e gerar a folha de cadastro (A4) com croqui técnico georreferenciado
para a Embasa, exportação DXF no padrão da Embasa (abre no AutoCAD e
salva DWG), geração em lote, dashboard de produção, tabela de cadastros
executados e mapa da unidade (Salvador e Lauro de Freitas/BA).

**Stack:** TypeScript de ponta a ponta — front React 19 + Tailwind CSS,
servidor Bun (primo do Node.js), banco SQL via Drizzle ORM: SQLite local
no desenvolvimento e PostgreSQL (Supabase) na nuvem, trocável só pela
variável `DATABASE_URL`.

## Início rápido (clonar e rodar na sua máquina)

### 1. Instale os pré-requisitos (uma vez só)

- **Git** — https://git-scm.com/downloads
- **Bun 1.1+** (runtime + instalador + bundler, substitui o Node aqui):
  - Windows (PowerShell): `powershell -c "irm bun.sh/install.ps1 | iex"`
  - macOS/Linux: `curl -fsSL https://bun.sh/install | bash`
  - Confira com `bun --version`.

Não precisa instalar banco de dados: o desenvolvimento usa SQLite local
(arquivo `dados.db`, criado automaticamente).

### 2. Clone e suba o sistema

```bash
git clone https://github.com/corefusiion/cadastro_vazamentos.git
cd cadastro_vazamentos/standalone
bun install     # instala as dependências
bun run dev     # compila o front, cria as tabelas e sobe o servidor
```

Abra **http://localhost:3000** no navegador. Pronto: dashboard, ficha,
lote, cadastros executados e mapa funcionando com banco local.

Comandos úteis (dentro de `standalone/`):

| Comando | O que faz |
| --- | --- |
| `bun run dev` | build do front + servidor (migração automática) |
| `bun run build` | só compila o front para `standalone/public` |
| `bun run migrate` | cria/atualiza as tabelas no banco configurado |
| `bun run start` | só sobe o servidor (front já compilado) |
| `PORTA=8080 bun run start` | sobe em outra porta |

### 3. Parametrização (.env)

Copie `.env.example` (na raiz) para `standalone/.env` e ajuste:

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Vazio ou `file:./dados.db` = SQLite local. `postgres://...` = PostgreSQL/Supabase |
| `PORTA` | Porta do servidor (padrão 3000) |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Opcionais, só se o front um dia falar direto com o Supabase |

### 4. Subir no Supabase (quando quiser a nuvem)

1. Crie um projeto em https://supabase.com e anote a senha do banco.
2. **Project Settings → Database → Connection string → URI**: copie a
   connection string (Session pooler ou direta) trocando
   `[YOUR-PASSWORD]` pela senha.
3. Cole em `DATABASE_URL` no `standalone/.env` e rode:

```bash
cd cadastro_vazamentos/standalone
bun run migrate   # cria fichas e geo_cache no Postgres do Supabase
bun run dev
```

Os nomes de tabelas/colunas são idênticos nos dois bancos; o schema
Postgres equivalente está em `drizzle-pg/` (a migração
`drizzle-pg/0001_schema_completo.sql` também pode ser colada direto no
SQL Editor do Supabase).

> Segurança: a `DATABASE_URL` contém a senha do banco — nunca commite o
> `.env` (já está no `.gitignore`). A API standalone não tem login
> próprio nesta versão; se expor na internet, coloque atrás de
> autenticação/reverse proxy.

---

## Folha redesenhada (modelo Embasa)

A folha gerada traz todas as informações do modelo oficial da Embasa
(Geoprocessamento – UMBO — Controle de Atualização Cadastral de Rede de
Água), com apresentação redesenhada e elegante, A4 retrato:

- Cabeçalho com o novo logotipo da Embasa (`client/src/assets/logo-embasa.jpg`
  no app; arquivo binário, não incluído neste snapshot de texto).
- Identificação: empresa executora, endereço/bairro, data, escala,
  nº equipe, zona, nº croqui, nº matrícula/SS, nº SICAR e folha nº.
- Croqui explicativo: redes existentes rotuladas DN+material
  (ex.: DN50PVC, DN150VINILFER), trecho novo/substituído destacado,
  área da intervenção em evidência, símbolos das peças, norte, cota do
  trecho e pontos A, B, A1, B1 identificados.
- Legenda de peças com símbolos (luva, adaptador, redução, tubo, tê B),
  observação, tabela de pontos (distância, coordenada, profundidade,
  largura, comprimento) e tabela de peças (diâmetro — aceita pares como
  110/63 —, material, pavimento, referência).

O exemplo pré-preenchido usa os dados da folha enviada pela empresa
(Rua Mons. Gaspar Sadoc, 201, Costa Azul; Nova Bolandeira II; equipe
310-A; ZA 41; SICAR 150460). Ver `docs/modelo-embasa/`.

## Estrutura

- `client/` — interface React (formulário, folha, croqui em SVG, registros).
- `server/` — ações tipadas e esquema do banco (fichas).
- `drizzle/` — migrações SQL.
- `docs/modelo-embasa/` — referência do modelo oficial enviado.

Visual clean: cantos retos, bege, azul bebê bem fraquinho, linhas finas.

## Exportar DXF no padrão Embasa + georreferenciamento

- **Exportar DXF** (`client/src/dxf.ts`): gera DXF ASCII R2000 (AC1015)
  com código próprio, validado relendo a estrutura antes do download.
  Layers/cores ACI, blocos de peças com atributos MATCHKEY/NUMERO e
  estilos ROMANS/EMBASA/ARIAL extraídos do DWG oficial da folha 150460
  (análise em `docs/padrao-embasa-dxf.md`). Nome do arquivo no padrão do
  modelo: `{SICAR}_{matricula}_{zona}_RU_{logradouro}_{numero}_{BAIRRO}.dxf`.
  No AutoCAD: abrir e salvar como DWG.
- **Georreferenciamento** (`client/src/geo.ts` + ações no servidor):
  busca pelo endereço (OpenStreetMap/Nominatim, com cache e
  espaçamento conforme a política de uso) ou coordenadas informadas
  (UTM E/N ou lat/lon, ex.: da matrícula no sistema da Embasa). O
  entorno real (vias/edificações via Overpass, raio de 120 m) faz o
  croqui seguir o traçado verdadeiro da rua; a rede acompanha a curva
  da via e o ponto pode ser ajustado arrastando o marcador. Com
  georreferenciamento, o DXF sai em UTM SIRGAS2000 (fuso 24S) e
  converge com a base GIS da Embasa; sem, em coordenadas locais (m).
- **Tipo de serviço realizado** (correção de vazamento, extensão,
  substituição, ligação nova, remanejamento, registro/válvula, outro)
  em destaque na folha, nos resumos/controle e como texto no DXF.
- **Observação do administrativo**: campo livre separado da observação
  técnica; seção própria na folha e layer `TP_TEXTO_OBSERVAÇÕES` no DXF.
- **Cadastros executados**: tabela (matrícula, bairro, logradouro,
  referência, serviço, data, equipe, SICAR/folha) com busca, ordenação
  por data e botão Abrir com a ficha completa e suas ações.
- **Mapa da unidade**: intervenções georreferenciadas (pontos + trechos)
  em Salvador/Lauro de Freitas, filtros por serviço/bairro/período,
  contador, lista "sem localização" e estrutura pronta para sobrepor o
  perímetro oficial (GeoJSON/KML) quando disponibilizado.

## Novidades desta rodada

- **Dashboard** como primeira guia/tela inicial: totais (croquis, metros,
  volume, georreferenciados × sem localização), gráficos de linhas
  minimalistas (evolução por dia/semana/mês e por tipo de serviço),
  rankings por bairro, DN/material, serviço e equipe, filtro de período
  (7/30/90 dias/tudo), atalhos e cadastros recentes. Tudo calculado dos
  registros reais salvos.
- **Gerar em lote**: cole uma tabela de demandas (Excel/CSV) com ordem de
  serviço, logradouro, número do imóvel, bairro, referência e serviço
  executado (opcionais: matrícula, equipe, data, observação), confira a
  prévia editável com validação por linha, ajuste os padrões técnicos
  (DN/material/trecho…) e gere todas de uma vez — cada demanda é
  georreferenciada pelo endereço, ganha croqui na via real, entra em
  Cadastros executados e no Mapa da unidade, com progresso linha a linha,
  relatório final (ok/atenção/erro) e download de tudo em `.zip`
  (folhas A4 em HTML + DXFs no padrão Embasa + relatório).
- **Ordem de Serviço (OS)** e **Referência** como colunas próprias: na
  ficha, na folha gerada, no DXF e na tabela de cadastros executados.
- **Símbolos técnicos padrão CAD** (`client/src/simbolos.ts`): geometria
  real dos blocos do DWG oficial da Embasa (TE, TE_B, LUVA, REDUCAO,
  REGISTRO, VALVULA, HIDRANTE, CAP, CRUZETA, CURVA_90_B, CURVA_45_B,
  CURVA_22_F, DESCARGA, FERRULLE) usada na legenda da folha
  (símbolo | tipo de peça com DN | descrição), no croqui e nos blocos do
  DXF — o mesmo desenho nos três lugares.
- **Amarrações a pontos fixos** (opcionais): distância ao alinhamento
  predial/meio-fio e a um ponto fixo de referência (poste, esquina, canto
  de imóvel), profundidade por peça e **responsável pela
  obra/fiscalização** (nome e função) no carimbo da folha — omitidos da
  folha quando vazios; também vão como texto no DXF.
- **Modo de simulação/teste**: botão “Simular 50 croquis” no dashboard
  gera 50 cadastros fictícios variados (Salvador e Lauro de Freitas),
  marcados como SIMULAÇÃO, para validar dashboard/tabela/mapa populados;
  “Limpar simulação” remove só eles.

## Rodar fora do Muse (standalone)

O sistema também roda de forma independente, sem o Space: front React
compilado + servidor próprio em Bun servindo a API e o front, com banco
SQL local (SQLite) no desenvolvimento e PostgreSQL (Supabase) quando
apontado. A adaptação fica em `standalone/` e não altera o funcionamento
do Space (diferenças documentadas ao final desta seção).

### Pré-requisitos

- [Bun](https://bun.sh) 1.1+ (runtime, instalador e bundler).
- Para o banco na nuvem: uma conta/projeto no
  [Supabase](https://supabase.com) (plano gratuito serve).

### Clonar e rodar local (SQLite)

```bash
git clone https://github.com/corefusiion/cadastro_vazamentos.git
cd cadastro_vazamentos/standalone
bun install     # instala as dependências do standalone
bun run build   # compila o front (CSS + JS) para standalone/public
bun run migrate # cria as tabelas no SQLite local (dados.db)
bun run start   # sobe o servidor em http://localhost:3000
```

Ou tudo de uma vez: `bun run dev` (build + servidor; a migração roda
automaticamente na subida do servidor). A porta pode ser trocada com a
variável `PORTA` (ex.: `PORTA=8080 bun run start`). Veja `.env.example`.

### Subir no Supabase (PostgreSQL)

1. Crie um projeto em https://supabase.com (anote a senha do banco).
2. No painel do projeto: **Project Settings → Database → Connection
   string → URI** e copie a connection string (a do *Session pooler* ou a
   direta), trocando `[YOUR-PASSWORD]` pela senha do banco.
3. Aponte o servidor para ela e rode a migração:

```bash
cd cadastro_vazamentos/standalone
cp ../.env.example .env   # e preencha DATABASE_URL no .env, ou exporte:
export DATABASE_URL="postgres://postgres.SEU-PROJETO:SUA-SENHA@aws-0-REGIAO.pooler.supabase.com:5432/postgres"
bun run migrate   # cria fichas e geo_cache no Postgres do Supabase
bun run build
bun run start
```

A camada de banco (`standalone/src/db.ts`) é trocável só pela variável
`DATABASE_URL`: vazio/`file:./dados.db` usa SQLite local; uma URI
`postgres://...` usa PostgreSQL (Supabase). Os nomes de tabelas e colunas
são os mesmos nos dois. O schema Postgres equivalente (Drizzle `pg-core`)
está em `drizzle-pg/schema.ts`, com a migração inicial em
`drizzle-pg/0001_schema_completo.sql` (também pode ser colada no SQL
Editor do Supabase) e `drizzle-pg/drizzle.config.ts` para quem quiser
gerar migrações com o drizzle-kit.

> Segurança: a `DATABASE_URL` contém a senha do banco — nunca commite o
> `.env` (já está no `.gitignore`). Se o servidor for exposto na internet,
> coloque-o atrás de autenticação/reverse proxy: a API standalone não tem
> login próprio nesta versão.

### Estrutura de pastas

```
client/            Front React (o mesmo do Space)
  src/App.tsx        Guias: Dashboard, Folha e croqui, Dados, Gerar em
                     lote, Cadastros executados, Mapa da unidade
  src/dashboard.tsx  Dashboard de produção (gráficos SVG próprios)
  src/croqui.tsx     Croqui técnico (esquemático e na via real)
  src/simbolos.ts    Símbolos CAD reais dos blocos da Embasa
  src/dxf.ts         Exportação DXF no padrão Embasa
  src/geo.ts         UTM SIRGAS2000, entorno real, trecho da rede
  src/lote.ts        Interpretação da tabela colada/CSV do lote
  src/zip.ts         Gerador de .zip no cliente (download do lote)
  src/simulacao.ts   Gerador dos 50 croquis fictícios de teste
server/            Ações e schema do Space (Muse)
drizzle/           Migrações SQLite do Space
drizzle-pg/        Schema/migração PostgreSQL equivalentes (Supabase)
standalone/        Versão independente (fora do Muse)
  src/server.ts      Servidor Bun: front estático + POST /actions
  src/actions.ts     Mesmas ações/contratos do Space, sobre db.ts
  src/db.ts          Banco trocável: SQLite local ou Postgres/Supabase
  src/migrate.ts     Aplica o schema no banco configurado
  src/shims/         Substitutos dos módulos do SDK do Space
  schema-sqlite.sql / schema-postgres.sql
  build-front.mjs    Compila o front para standalone/public
docs/              Padrão Embasa (análise do DWG) e modelo oficial
```

### Diferenças do standalone para o Space

- **Mapa da unidade**: no Space usa o mapa base da plataforma; no
  standalone, um shim desenha os pontos de forma esquemática
  (proporcional a lat/lon, clique seleciona, duplo clique abre no
  OpenStreetMap). Para ruas de verdade, troque `standalone/src/shims/map.tsx`
  por Leaflet/MapLibre mantendo as mesmas props.
- **Limites dos inputs**: no Space são injetados no HTML por macro; no
  standalone a validação continua no servidor (zod), que é a fonte da
  verdade.
- O restante — folha, croqui, símbolos, DXF, lote, dashboard, simulação,
  georreferenciamento OpenStreetMap — é o mesmo código nos dois.

### Melhorias 2, 4, 6, 7, 8 e 9 (foto, editor, base, relatório, alertas, histórico)

- **Foto da intervenção**: câmera/galeria do celular, compressão no
  cliente (máx. 1280 px, JPEG), legenda, data/hora e GPS do EXIF (ou
  informado/capturado do aparelho). Aparece na folha, entra no zip do
  lote. No Space os bytes ficam em `ctx.blobs`; no standalone, em
  arquivos em `standalone/fotos/` servidos em `/fotos/<nome>` (faça
  backup dessa pasta junto com o banco).
- **Editor do croqui**: arrastar ponto, extremos A/B, trecho, peças,
  rótulo DN e círculo de destaque (ou ajustes finos por controle
  deslizante), com botão para voltar ao automático. As posições ficam
  salvas na ficha e valem para folha, SVG e DXF.
- **Importar base da Embasa**: DXF ASCII exportado do DWG da base
  (limite de 8 MB; DWG binário não é lido no navegador) vira camada de
  referência sob o croqui/mapa e entra no DXF exportado nos layers
  originais. Parser próprio em `client/src/dxfImport.ts`
  (LINE/LWPOLYLINE/CIRCLE/ARC/TEXT/INSERT simples).
- **Relatório mensal**: guia própria com mês escolhível, totais,
  gráficos de linhas, produção por equipe/bairro/serviço e lista com
  OS; download em HTML imprimível (PDF pelo navegador) para medição.
- **Alertas de qualidade**: sem georreferenciamento, sem foto, sem
  OS/matrícula, DN incompatível com as redes existentes, trecho zero
  em substituição e data futura — na ficha, na tabela (com filtro
  "Só com pendências") e no contador do dashboard. Não bloqueiam salvar.
- **Histórico por logradouro**: clicar no logradouro na tabela (ou
  abrir a ficha/mapa) mostra todas as intervenções da rua, com
  destaque de reincidência de vazamento no mesmo trecho.

Novos módulos do front: `client/src/melhorias.ts` (tipos, alertas,
histórico), `client/src/fotos.ts` (EXIF + compressão),
`client/src/dxfImport.ts` (parser da base) e
`client/src/relatorio.ts` (relatório mensal). Novas colunas em
`fichas`: `fotos_json`, `edicao_croqui_json`, `base_importada_json`
(migração `drizzle/0007`, schemas standalone e `drizzle-pg`
equivalentes; bancos standalone antigos ganham as colunas na subida).
