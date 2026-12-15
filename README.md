# Cadastro de Correção de Vazamento — Ficha e Croqui

Protótipo de sistema para a empreiteira registrar correções de vazamento em
rede de água e gerar a folha de cadastro para a Embasa, com controle de
metros de rede substituídos e número de vazamentos.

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
