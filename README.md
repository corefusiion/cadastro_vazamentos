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
