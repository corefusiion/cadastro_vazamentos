# Data Plan

Dados do usuário: fichas de cadastro gravadas pelas próprias ações do
artefato (tabela `fichas`). Nenhum dado externo é semeado.

## Fontes externas (georreferenciamento, sob demanda do usuário)

- **OpenStreetMap Nominatim** — `https://nominatim.openstreetmap.org/search`
  (geocodificação do endereço informado: logradouro, número, bairro,
  município). Chamadas no servidor (`geocodificarEndereco`), com
  User-Agent identificando a aplicação, espaçamento de ≥1,1 s entre
  requisições e cache de 30 dias na tabela `geo_cache`, conforme a
  política de uso do Nominatim.
- **OpenStreetMap Overpass API** — `https://overpass-api.de/api/interpreter`
  (espelho de reserva: `https://overpass.kumi.systems/api/interpreter`):
  geometria real de vias (`highway`) e edificações (`building`) num raio
  de 120 m do ponto, para o croqui seguir o traçado verdadeiro da rua.
  Chamadas no servidor (`buscarEntorno`), com cache de 30 dias em
  `geo_cache`. O entorno convertido para UTM é gravado na ficha
  (`entorno_json`) para o croqui/DXF funcionarem sem nova consulta.
- **Mapa da unidade**: mapa interativo da plataforma (base clara) com os
  pontos/trechos dos cadastros georreferenciados do próprio usuário.
  Perímetro oficial da área de atendimento: aguardando arquivo
  GeoJSON/KML do usuário; estrutura de sobreposição pronta no código
  (`PERIMETRO_UNIDADE_GEOJSON`).

declared_hosts:
- nominatim.openstreetmap.org
- overpass-api.de
- overpass.kumi.systems

## Padrão DXF Embasa

Extraído do DWG oficial enviado pelo usuário (folha 150460, Rua Mons.
Gaspar Sadoc, Costa Azul): layers/cores ACI, blocos com atributos
MATCHKEY/NUMERO e estilos de texto. Análise completa em
`docs/padrao-embasa-dxf.md` no repositório do projeto. O DXF (AC1015) é
gerado no cliente com código próprio (`client/src/dxf.ts`) e validado
relendo a estrutura antes do download.

## Arquivos do usuário (melhorias 2 e 6)

- **Fotos da intervenção**: enviadas pelo usuário (câmera/galeria),
  comprimidas no cliente; bytes em `ctx.blobs` (chave `fotos/<uuid>.jpg`),
  metadados (legenda, data/hora, GPS do EXIF ou informado) em
  `fichas.fotos_json`. Nenhuma fonte externa.
- **DXF da base da Embasa**: arquivo exportado pelo usuário do DWG da
  base e importado no cliente (`client/src/dxfImport.ts`); entidades
  interpretadas ficam em `fichas.base_importada_json` como camada de
  referência. Nenhuma fonte externa.
