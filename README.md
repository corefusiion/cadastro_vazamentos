# Cadastro de Correção de Vazamento — Ficha e Croqui

Protótipo de sistema para a empreiteira registrar correções de vazamento em
rede de água e gerar a folha de cadastro com croqui técnico exigida pela
Embasa (contratante), com controle de metros de rede substituídos e número
de vazamentos corrigidos.

## O que faz

- Formulário do serviço: protocolo/OS, data, empreiteira, equipe e
  responsável; município, bairro, logradouro, número de referência e rua
  transversal; tipo de rede, material e diâmetro (atalhos de Ø20 a Ø200);
  causa do vazamento; metros de rede substituídos; dimensões da escavação
  (comprimento, largura e profundidade, com volume calculado); pavimento,
  profundidade da rede e afastamento do meio-fio; lado da via, posição no
  trecho e orientação do norte; registro e ramal existentes; peças e
  materiais empregados; observações e status da ficha.
- Folha de cadastro gerada ao vivo a partir do formulário, com o croqui
  técnico desenhado automaticamente (SVG): rua, calçadas e lotes, rede com
  Ø/material, trecho substituído destacado, escavação hachurada, ponto do
  vazamento, cotas, norte e legenda.
- Download da ficha para imprimir/PDF e do croqui em SVG.
- Controle das fichas salvas: total de vazamentos, metros de rede
  substituídos, volume escavado e resumos por diâmetro e por bairro, com
  busca, edição e exclusão.
- Visual minimalista e clean: cantos retos, fundo bege, azul bebê bem
  fraquinho, linhas finas e suaves, sem cores fortes.

## Estrutura

```text
client/
  index.html          página de entrada
  build.mjs           build do cliente
  src/
    App.tsx           interface: formulário, folha de cadastro e controle
    croqui.tsx        desenho do croqui técnico em SVG
    api.ts            cliente tipado das ações do servidor
    main.tsx          inicialização do React
    theme.css         tema (bege, azul bebê, linhas finas, cantos retos)
server/
  src/
    actions.ts        ações: listar, salvar e excluir fichas
    schema.ts         modelo da tabela de fichas (Drizzle ORM)
drizzle/              migrações SQL do banco de dados (SQLite)
space.json            metadados do espaço no Muse
package.json          dependências e scripts
```

## Tecnologia

TypeScript, React 19, TanStack Query, Tailwind CSS 4, Drizzle ORM e SQLite,
rodando como espaço web do Muse (`@hatch/space-sdk`).

> Observação: este protótipo nasceu dentro do Muse, e o `package.json`
> aponta o `@hatch/space-sdk` para um caminho local do ambiente do Muse.
> Para rodar fora dele, é preciso adaptar essa dependência e a camada de
> ações/banco (`server/src/actions.ts`) para um backend próprio. O desenho
> da ficha e do croqui (`client/src/App.tsx` e `client/src/croqui.tsx`) é
> reaproveitável como está.

Os dados das fichas (banco `app.db`) não fazem parte deste repositório —
só o código do protótipo.

## Próximos passos

- Ajustar a folha de cadastro ao modelo oficial da Embasa, a partir da
  folha de exemplo.
- Avaliar integração com mapa da localidade (referências estudadas:
  QWAT/TEKSI Water para modelo de dados e simbologia de rede, QField e
  Mergin Maps para coleta em campo).
