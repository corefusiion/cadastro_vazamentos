# Padrão do DWG da Embasa — análise do modelo 150460

Arquivo analisado: `modelo-embasa.dwg` (1,47 MB, formato AC1014/AutoCAD R14),
convertido com LibreDWG (dwg2dxf/dwgread) para `modelo-embasa.dxf` e `modelo.json`.
Folha: Rua Mons. Gaspar Sadoc, 201, Costa Azul — SICAR 150460.

## Números
- 22.890 objetos; 22.219 entidades (16.850 VERTEX_3D, 1.398 LINE,
  1.386 LWPOLYLINE, 1.135 TEXT, 692 INSERT, 170 POLYLINE_3D, 73 LEADER,
  38 MTEXT, 36 CIRCLE, 32 ARC, 24 HATCH).
- 118 layers, 39 blocos, 12 estilos de texto, 2 layouts.
- Coordenadas georreferenciadas UTM: X até ~580.788, Y até ~8.563.946
  (Salvador, fuso 24S). O desenho encaixa na base cartográfica da Embasa.

## Layers principais (nome | cor ACI)
Rede/peças (azul, cor 5): TUBOAGUA, TEXTOTUBOAGUA, TEXTO, CAP, CRUZETA,
HIDRANTE, REDUCAO, TE, REGISTRO, VALVULA, LUVA, CURVA_90, CURVA_45,
CURVA_22, DESCARGA, LOGO_EMBASA, COORDENADA.
Base/topografia (cinza, cor 8/9): _QUADRAS, _LOTES, LOTES, _CASAS,
_CASAS_ENTORNO, _TEXTO_RUAS, _TEXTO, _VEGETAÇÃO, TOP-CASA, TOP-MURO,
TOP-MEIO-FIO, TOP-PASSEIO, TOP-ALVENARIA, TOP-ESCADA, TOP-PONTOS,
TOP-TEXTO, PAREDE, PADRÃO-PAREDES, PADRÃO-PASSEIO, _VIAEXISTENTE, _MALHA (250).
Outros: EIXO_DA_RUA (1/vermelho), N_QUADRA (1), CONECTIVIDADE (2/amarelo),
REDE_PROJ (4/ciano, linetype DASHED), TUBOAGUA_EXECUTADA_PELA_90 (5),
NUMERO, NUM_PECAS, MATCHKEY_A, BANDEIRA, FERRULLE, PONTO_DE_REFERENCIA (30),
TEXTO_EXTENSAOAGUA, TP_TEXTO_OBSERVAÇÕES (2), PADRAO.
Há ainda layers numéricos legados (3,4,5,6,7,10,12,...,0007,0010,0020...)
e layers AE_* (atualização cadastral: AE_QUADRA, AE_LOGRADOURO-TEXTO,
AE_LIGACAO-AGUA, AE_NUM-PORTA, AE_CEP-TEXTO etc.).

## Blocos (com atributos ATTDEF)
TE, TE_B, REDUCAO, REGISTRO, VALVULA, HIDRANTE, CAP, CRUZETA, LUVA,
CURVA_90_B, CURVA_45_B, CURVA_22_F, DESCARGA, FERRULLE, AE_LIGACAO,
AE_UNIFICADO, COD002, COD007, COD013, COD045, ÁRVORE_3, ÁRVORE_13, P-2.
Atributos encontrados nos inserts: MATCHKEY (ex.: 1504600240 = SICAR+NUMERO)
e NUMERO (ex.: 240) — chaves de ligação com o banco GIS da Embasa.

## Estilos de texto
STANDARD (txt), ROMANS/COORDENADA (romans.shx), LETRAP/LETAG/ARIAL
(arial.ttf), EMBASA (ARIALN.TTF), CENTURY/AG2 (GOTHIC.TTF), RUAS (txt.shx).

## Conclusão para o sistema
- Gerar DXF parametrizado com os mesmos nomes de layers/cores, blocos com
  atributos (MATCHKEY/NUMERO) e coordenadas UTM faz a planta nova convergir
  com a base da Embasa no AutoCAD/GIS.
- A conversão LibreDWG preserva tabelas (layers/blocos/estilos), mas as
  entidades do modelspace não vieram no DXF convertido; o JSON traz tudo.
  Para gerar, ezdxf escreve DXF válido; AutoCAD abre e salva DWG.
