// Relatório mensal automático (7): documento imprimível (HTML p/ PDF) com
// a produção do mês — por equipe, bairro e tipo de serviço, metros
// substituídos, volume escavado, lista de cadastros com OS e gráficos de
// linhas minimalistas — pronto para a medição do contrato.

import { alertasDaFicha } from "./melhorias";

export interface FichaRelatorio {
  id: number;
  ordemServico: string;
  matriculaSS: string;
  bairro: string;
  logradouro: string;
  numeroRef: string;
  tipoServico: string;
  dataServico: string;
  equipe: string;
  material: string;
  diametroMm: number;
  trechoM: number;
  escCompM: number;
  escLargM: number;
  escProfM: number;
  utmE: number;
  utmN: number;
  redesExistentes: string;
  fotos: unknown[];
  simulacao: boolean;
  empreiteira: string;
}

export interface GrupoRelatorio {
  nome: string;
  qtd: number;
  metros: number;
  volume: number;
}

export interface DadosRelatorio {
  mes: string; // "2026-12"
  rotuloMes: string;
  fichas: FichaRelatorio[];
  total: number;
  metros: number;
  volume: number;
  georreferenciados: number;
  comFoto: number;
  pendencias: number;
  porEquipe: GrupoRelatorio[];
  porBairro: GrupoRelatorio[];
  porServico: GrupoRelatorio[];
  porDia: { dia: number; qtd: number; metrosAcumulados: number }[];
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export const rotuloMes = (mes: string): string => {
  const [ano = "", m = ""] = mes.split("-");
  const nome = MESES[Number(m) - 1] ?? m;
  return `${nome} de ${ano}`;
};

const volumeDe = (f: FichaRelatorio) => f.escCompM * f.escLargM * f.escProfM;

function agrupar(fichas: FichaRelatorio[], chave: (f: FichaRelatorio) => string): GrupoRelatorio[] {
  const mapa = new Map<string, GrupoRelatorio>();
  for (const f of fichas) {
    const nome = chave(f) || "(não informado)";
    const grupo = mapa.get(nome) ?? { nome, qtd: 0, metros: 0, volume: 0 };
    grupo.qtd += 1;
    grupo.metros += f.trechoM;
    grupo.volume += volumeDe(f);
    mapa.set(nome, grupo);
  }
  return [...mapa.values()].sort((a, b) => b.qtd - a.qtd || b.metros - a.metros);
}

export function dadosRelatorioMensal(
  todas: FichaRelatorio[],
  mes: string,
  incluirSimulacao: boolean,
  hojeIso: string,
): DadosRelatorio {
  const fichas = todas
    .filter((f) => f.dataServico.startsWith(mes) && (incluirSimulacao || !f.simulacao))
    .sort((a, b) => a.dataServico.localeCompare(b.dataServico) || a.id - b.id);
  const [ano = 2026, mesNum = 1] = mes.split("-").map(Number);
  const diasNoMes = new Date(ano, mesNum, 0).getDate();
  let acumulado = 0;
  const porDia = Array.from({ length: diasNoMes }, (_, i) => {
    const dia = i + 1;
    const doDia = fichas.filter((f) => Number(f.dataServico.slice(8, 10)) === dia);
    acumulado += doDia.reduce((s, f) => s + f.trechoM, 0);
    return { dia, qtd: doDia.length, metrosAcumulados: acumulado };
  });
  return {
    mes,
    rotuloMes: rotuloMes(mes),
    fichas,
    total: fichas.length,
    metros: fichas.reduce((s, f) => s + f.trechoM, 0),
    volume: fichas.reduce((s, f) => s + volumeDe(f), 0),
    georreferenciados: fichas.filter((f) => f.utmE > 0 && f.utmN > 0).length,
    comFoto: fichas.filter((f) => f.fotos.length > 0).length,
    pendencias: fichas.reduce((s, f) => s + alertasDaFicha(f, hojeIso).length, 0),
    porEquipe: agrupar(fichas, (f) => f.equipe),
    porBairro: agrupar(fichas, (f) => f.bairro),
    porServico: agrupar(fichas, (f) => f.tipoServico),
    porDia,
  };
}

const fmt = (n: number, casas = 2) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataBr = (iso: string) => {
  const [a = "", m = "", d = ""] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso || "—";
};

/** Gráfico de linhas minimalista em SVG (string, p/ HTML e p/ a tela). */
export function graficoLinhasSvg(
  pontos: { rotulo: string; valor: number }[],
  cor: string,
  unidade: string,
): string {
  const largura = 680;
  const altura = 200;
  const margem = { topo: 14, direita: 14, baixo: 28, esquerda: 40 };
  const w = largura - margem.esquerda - margem.direita;
  const h = altura - margem.topo - margem.baixo;
  const maximo = Math.max(1, ...pontos.map((p) => p.valor));
  const teto = maximo * 1.15;
  const x = (i: number) =>
    margem.esquerda + (pontos.length <= 1 ? w / 2 : (i / (pontos.length - 1)) * w);
  const y = (v: number) => margem.topo + h - (v / teto) * h;
  const grade = [0, 0.5, 1]
    .map((f) => {
      const v = teto * f;
      return `<line x1="${margem.esquerda}" x2="${largura - margem.direita}" y1="${y(v)}" y2="${y(v)}" stroke="#e0d9ca" stroke-width="1"/><text x="${margem.esquerda - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="#8b939c" font-family="monospace">${fmt(v, v < 10 ? 1 : 0)}</text>`;
    })
    .join("");
  const passo = Math.max(1, Math.ceil(pontos.length / 10));
  const rotulos = pontos
    .map((p, i) =>
      i % passo === 0 || i === pontos.length - 1
        ? `<text x="${x(i)}" y="${altura - 8}" text-anchor="middle" font-size="10.5" fill="#8b939c" font-family="monospace">${esc(p.rotulo)}</text>`
        : "",
    )
    .join("");
  const linha = pontos.map((p, i) => `${x(i)},${y(p.valor)}`).join(" ");
  const marcadores = pontos
    .map((p, i) =>
      p.valor > 0
        ? `<circle cx="${x(i)}" cy="${y(p.valor)}" r="2.6" fill="${cor}"><title>${esc(p.rotulo)}: ${fmt(p.valor, unidade === "cadastros" ? 0 : 2)} ${unidade}</title></circle>`
        : "",
    )
    .join("");
  return `<svg viewBox="0 0 ${largura} ${altura}" width="100%" role="img" aria-label="Gráfico de linhas (${unidade})" xmlns="http://www.w3.org/2000/svg">${grade}${rotulos}<polyline points="${linha}" fill="none" stroke="${cor}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>${marcadores}</svg>`;
}

function tabelaGrupos(titulo: string, grupos: GrupoRelatorio[]): string {
  const linhas = grupos
    .map(
      (g) =>
        `<tr><td>${esc(g.nome)}</td><td class="num">${g.qtd}</td><td class="num">${fmt(g.metros)} m</td><td class="num">${fmt(g.volume)} m³</td></tr>`,
    )
    .join("");
  return `<h2>${esc(titulo)}</h2><table><thead><tr><th>Grupo</th><th class="num">Cadastros</th><th class="num">Metros</th><th class="num">Volume escavado</th></tr></thead><tbody>${linhas || '<tr><td colspan="4">Sem registros no mês.</td></tr>'}</tbody></table>`;
}

export function htmlRelatorioMensal(dados: DadosRelatorio, empresa: string): string {
  const graficoQtd = graficoLinhasSvg(
    dados.porDia.map((d) => ({ rotulo: String(d.dia), valor: d.qtd })),
    "#5f7d95",
    "cadastros",
  );
  const graficoMetros = graficoLinhasSvg(
    dados.porDia.map((d) => ({ rotulo: String(d.dia), valor: d.metrosAcumulados })),
    "#c49a78",
    "m acumulados",
  );
  const linhasCadastros = dados.fichas
    .map(
      (f) =>
        `<tr><td class="mono">${esc(f.ordemServico || "—")}</td><td class="mono">${dataBr(f.dataServico)}</td>` +
        `<td>${esc(f.logradouro)}${f.numeroRef ? `, nº ${esc(f.numeroRef)}` : ""}</td><td>${esc(f.bairro || "—")}</td>` +
        `<td>${esc(f.tipoServico)}</td><td>${esc(f.equipe || "—")}</td>` +
        `<td class="mono">DN${fmt(f.diametroMm, 0)} ${esc(f.material)}</td><td class="num">${fmt(f.trechoM)} m</td>` +
        `<td>${f.utmE > 0 ? "sim" : "não"}</td><td>${f.fotos.length > 0 ? `${f.fotos.length}` : "—"}</td></tr>`,
    )
    .join("");
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>Relatório mensal de cadastros — ${esc(dados.rotuloMes)}</title>
<style>
@page { size: A4 portrait; margin: 14mm; }
* { box-sizing: border-box; }
body { font-family: Arial, Helvetica, sans-serif; color: #3d4652; margin: 0 auto; max-width: 182mm; padding: 6mm 0; background: #fff; }
header { border-bottom: 1px solid #dbe7f1; padding-bottom: 14px; }
.logo { font-size: 30px; font-weight: bold; letter-spacing: -1px; color: #3a7ca5; line-height: 1; }
h1 { font-size: 19px; font-weight: 300; letter-spacing: 4px; text-transform: uppercase; color: #43586c; margin: 10px 0 0; }
.sub { font-size: 11.5px; letter-spacing: 2px; text-transform: uppercase; color: #93a5b5; margin-top: 6px; }
h2 { font-size: 11px; letter-spacing: 3px; text-transform: uppercase; color: #5f7d95; font-weight: 600; margin: 24px 0 10px; border-bottom: 1px solid #e3edf5; padding-bottom: 6px; }
.totais { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; margin-top: 16px; }
.tot { border: 1px solid #e6edf3; margin: -0.5px; padding: 10px 12px; }
.tot .v { font-family: monospace; font-size: 19px; color: #33424f; }
.tot .r { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #93a5b5; margin-top: 4px; }
table { width: 100%; border-collapse: collapse; border: 1px solid #e6edf3; }
th { background: #f2f8fc; color: #5f7d95; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; text-align: left; padding: 7px 8px; border-bottom: 1px solid #dbe7f1; }
td { font-size: 12.5px; padding: 6px 8px; border-bottom: 1px solid #edf2f6; vertical-align: top; }
.num { text-align: right; font-family: monospace; }
.mono { font-family: monospace; font-size: 12px; }
.grafico { border: 1px solid #e6edf3; padding: 10px 12px; }
footer { border-top: 1px solid #dbe7f1; margin-top: 26px; padding-top: 10px; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #93a5b5; display: flex; justify-content: space-between; }
@media print { body { padding: 0; max-width: none; } }
</style></head><body>
<header>
  <div class="logo">embasa</div>
  <h1>Relatório mensal de produção — cadastro de rede de água</h1>
  <div class="sub">${esc(dados.rotuloMes)}${empresa ? ` · ${esc(empresa)}` : ""} · Geoprocessamento — UMBO</div>
</header>
<div class="totais">
  <div class="tot"><div class="v">${dados.total}</div><div class="r">Cadastros no mês</div></div>
  <div class="tot"><div class="v">${fmt(dados.metros)} m</div><div class="r">Metros substituídos</div></div>
  <div class="tot"><div class="v">${fmt(dados.volume)} m³</div><div class="r">Volume escavado</div></div>
  <div class="tot"><div class="v">${dados.georreferenciados}/${dados.total}</div><div class="r">Georreferenciados</div></div>
  <div class="tot"><div class="v">${dados.comFoto}/${dados.total}</div><div class="r">Com foto da intervenção</div></div>
  <div class="tot"><div class="v">${dados.pendencias}</div><div class="r">Alertas de qualidade</div></div>
  <div class="tot"><div class="v">${dados.porBairro.length}</div><div class="r">Bairros atendidos</div></div>
  <div class="tot"><div class="v">${dados.porEquipe.length}</div><div class="r">Equipes</div></div>
</div>
<h2>Cadastros por dia do mês</h2>
<div class="grafico">${graficoQtd}</div>
<h2>Metros substituídos acumulados no mês</h2>
<div class="grafico">${graficoMetros}</div>
${tabelaGrupos("Produção por equipe", dados.porEquipe)}
${tabelaGrupos("Produção por bairro", dados.porBairro)}
${tabelaGrupos("Produção por tipo de serviço", dados.porServico)}
<h2>Cadastros do mês (${dados.total})</h2>
<table><thead><tr><th>OS</th><th>Data</th><th>Logradouro</th><th>Bairro</th><th>Serviço</th><th>Equipe</th><th>Rede</th><th class="num">Trecho</th><th>Geo</th><th>Fotos</th></tr></thead>
<tbody>${linhasCadastros || '<tr><td colspan="10">Nenhum cadastro neste mês.</td></tr>'}</tbody></table>
<footer><span>Relatório gerado pelo sistema de cadastro de croquis</span><span>${esc(dados.rotuloMes)}</span></footer>
</body></html>`;
}
