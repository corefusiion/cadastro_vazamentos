// Dashboard de produção de croquis/cadastros — primeira guia do sistema.
// Tudo é calculado dos registros reais salvos (nenhum número inventado):
// totais, evolução no tempo (linhas finas em SVG próprio), linhas por tipo
// de serviço e rankings por bairro, DN/material, serviço e equipe, com
// filtro de período afetando tudo.

import { useMemo, useState } from "react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { fmt } from "./croqui";
import { alertasDaFicha } from "./melhorias";

type Ficha = ApiResponse<typeof api, "listFichas">["fichas"][number];
type Guia = "dashboard" | "ficha" | "dados" | "lote" | "registros" | "mapa" | "relatorio";
type Periodo = 7 | 30 | 90 | 0; // 0 = tudo
type Granularidade = "dia" | "semana" | "mes";

const CORES = ["#5f7d95", "#a9c6dc", "#c49a78", "#9db3a8", "#b6a6c9", "#c9b458"];
const DIA_MS = 24 * 60 * 60 * 1000;

const isoDe = (d: Date): string => {
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const dataDeIso = (iso: string): Date | null => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};
const dataBr = (iso: string): string => {
  const [a = "", m = "", d = ""] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso || "—";
};
const rotuloCurto = (d: Date, g: Granularidade): string => {
  const p = (v: number) => String(v).padStart(2, "0");
  if (g === "mes") return `${p(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
};

function inicioDoBalde(d: Date, g: Granularidade): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (g === "mes") return new Date(x.getFullYear(), x.getMonth(), 1);
  if (g === "semana") {
    const dow = (x.getDay() + 6) % 7; // segunda-feira como início
    return new Date(x.getTime() - dow * DIA_MS);
  }
  return x;
}
function proximoBalde(d: Date, g: Granularidade): Date {
  if (g === "mes") return new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return new Date(d.getTime() + (g === "semana" ? 7 : 1) * DIA_MS);
}

interface Serie {
  nome: string;
  cor: string;
  valores: number[];
}

function GraficoLinhas({
  rotulos,
  series,
  unidade,
}: {
  rotulos: string[];
  series: Serie[];
  unidade: string;
}) {
  const largura = 680;
  const altura = 230;
  const margem = { topo: 14, direita: 14, baixo: 30, esquerda: 36 };
  const w = largura - margem.esquerda - margem.direita;
  const h = altura - margem.topo - margem.baixo;
  const maximo = Math.max(1, ...series.flatMap((s) => s.valores));
  const teto = Math.ceil(maximo * 1.15);
  const x = (i: number) =>
    margem.esquerda + (rotulos.length <= 1 ? w / 2 : (i / (rotulos.length - 1)) * w);
  const y = (v: number) => margem.topo + h - (v / teto) * h;
  const linhasGrade = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(teto * f));
  const passoRotulo = Math.max(1, Math.ceil(rotulos.length / 8));

  return (
    <div>
      <svg
        viewBox={`0 0 ${largura} ${altura}`}
        className="w-full"
        role="img"
        aria-label={`Gráfico de linhas: ${series.map((s) => s.nome).join(", ")} (${unidade})`}
      >
        {linhasGrade.map((v, i) => (
          <g key={i}>
            <line
              x1={margem.esquerda}
              x2={largura - margem.direita}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--border)"
              strokeWidth="1"
              opacity={v === 0 ? 1 : 0.55}
            />
            <text
              x={margem.esquerda - 6}
              y={y(v) + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--dim)"
              fontFamily="var(--font-mono)"
            >
              {v}
            </text>
          </g>
        ))}
        {rotulos.map((r, i) =>
          i % passoRotulo === 0 || i === rotulos.length - 1 ? (
            <text
              key={i}
              x={x(i)}
              y={altura - 8}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--dim)"
              fontFamily="var(--font-mono)"
            >
              {r}
            </text>
          ) : null,
        )}
        {series.map((serie) => {
          const pontos = serie.valores.map((v, i) => `${x(i)},${y(v)}`).join(" ");
          return (
            <g key={serie.nome}>
              {serie.valores.length > 1 ? (
                <polyline
                  points={pontos}
                  fill="none"
                  stroke={serie.cor}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}
              {serie.valores.map((v, i) =>
                v > 0 ? (
                  <circle key={i} cx={x(i)} cy={y(v)} r="2.6" fill={serie.cor}>
                    <title>{`${serie.nome} · ${rotulos[i]}: ${v} ${unidade}`}</title>
                  </circle>
                ) : null,
              )}
            </g>
          );
        })}
      </svg>
      {series.length > 1 ? (
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {series.map((s) => (
            <li key={s.nome} className="flex items-center gap-1.5 text-[12px] text-[var(--dim)]">
              <span className="inline-block h-[2px] w-4" style={{ background: s.cor }} aria-hidden="true" />
              {s.nome}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Ranking({
  titulo,
  itens,
  vazio,
}: {
  titulo: string;
  itens: { nome: string; qtd: number; metros: number }[];
  vazio: string;
}) {
  const max = Math.max(1, ...itens.map((i) => i.qtd));
  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
        {titulo}
      </h3>
      {itens.length === 0 ? (
        <p className="mt-3 text-[13px] text-[var(--dim)]">{vazio}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {itens.slice(0, 8).map((item) => (
            <li key={item.nome}>
              <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                <span className="min-w-0 truncate font-normal">{item.nome}</span>
                <span className="shrink-0 font-mono text-[12.5px] text-[var(--dim)]">
                  {item.qtd} croqui{item.qtd === 1 ? "" : "s"} · {fmt(item.metros)} m
                </span>
              </div>
              <div className="mt-1 h-[3px] bg-[var(--surface2)]">
                <div
                  className="h-full bg-[#a9c6dc]"
                  style={{ width: `${Math.max(3, (item.qtd / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const agrupar = (
  fichas: Ficha[],
  chave: (f: Ficha) => string,
): { nome: string; qtd: number; metros: number }[] => {
  const mapa = new Map<string, { qtd: number; metros: number }>();
  for (const f of fichas) {
    const k = chave(f) || "(não informado)";
    const atual = mapa.get(k) ?? { qtd: 0, metros: 0 };
    atual.qtd += 1;
    atual.metros += f.trechoM;
    mapa.set(k, atual);
  }
  return [...mapa.entries()]
    .map(([nome, v]) => ({ nome, ...v }))
    .sort((a, b) => b.qtd - a.qtd || b.metros - a.metros);
};

export function Dashboard({
  fichas,
  carregando,
  qtdSimulacao,
  simulando,
  msgSimulacao,
  onSimular,
  onLimparSimulacao,
  onNovaFicha,
  onIrPara,
  onAbrirFicha,
}: {
  fichas: Ficha[];
  carregando: boolean;
  qtdSimulacao: number;
  simulando: boolean;
  msgSimulacao: string;
  onSimular: () => void;
  onLimparSimulacao: () => void;
  onNovaFicha: () => void;
  onIrPara: (guia: Guia) => void;
  onAbrirFicha: (ficha: Ficha) => void;
}) {
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const [granularidade, setGranularidade] = useState<Granularidade>("dia");

  const hoje = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  const filtradas = useMemo(() => {
    if (periodo === 0) return fichas;
    const inicio = isoDe(new Date(hoje.getTime() - (periodo - 1) * DIA_MS));
    return fichas.filter((f) => f.dataServico && f.dataServico >= inicio);
  }, [fichas, periodo, hoje]);

  const totais = useMemo(() => {
    const metros = filtradas.reduce((s, f) => s + f.trechoM, 0);
    const volume = filtradas.reduce((s, f) => s + f.escCompM * f.escLargM * f.escProfM, 0);
    const geo = filtradas.filter((f) => f.utmE > 0 && f.utmN > 0).length;
    const bairros = new Set(filtradas.map((f) => f.bairro).filter(Boolean)).size;
    return { metros, volume, geo, semGeo: filtradas.length - geo, bairros };
  }, [filtradas]);

  // Baldes de tempo contínuos (dias/semanas/meses sem cadastro valem zero,
  // para a linha mostrar a evolução de verdade).
  const { rotulos, serieTotal, seriesPorServico } = useMemo(() => {
    const datas = filtradas
      .map((f) => dataDeIso(f.dataServico))
      .filter((d): d is Date => d !== null);
    const inicioPeriodo =
      periodo === 0
        ? datas.length
          ? new Date(Math.min(...datas.map((d) => d.getTime())))
          : hoje
        : new Date(hoje.getTime() - (periodo - 1) * DIA_MS);
    const fim = datas.length
      ? new Date(Math.max(hoje.getTime(), ...datas.map((d) => d.getTime())))
      : hoje;

    let baldes: Date[] = [];
    let cursor = inicioDoBalde(inicioPeriodo, granularidade);
    const ultimo = inicioDoBalde(fim, granularidade);
    while (cursor.getTime() <= ultimo.getTime() && baldes.length < 400) {
      baldes.push(cursor);
      cursor = proximoBalde(cursor, granularidade);
    }
    if (baldes.length === 0) baldes = [inicioDoBalde(hoje, granularidade)];

    // Muitos baldes (ex.: "tudo" por dia): agrega em blocos para caber.
    const MAX_BALDES = 90;
    const bloco = Math.ceil(baldes.length / MAX_BALDES);
    const indiceDoBalde = new Map<number, number>();
    baldes.forEach((b, i) => indiceDoBalde.set(b.getTime(), Math.floor(i / bloco)));
    const totalBlocos = Math.ceil(baldes.length / bloco);
    const rotulosBlocos = Array.from({ length: totalBlocos }, (_, i) =>
      rotuloCurto(baldes[i * bloco] ?? hoje, granularidade),
    );

    const contar = (lista: Ficha[]): number[] => {
      const valores = new Array<number>(totalBlocos).fill(0);
      for (const f of lista) {
        const d = dataDeIso(f.dataServico);
        if (!d) continue;
        const idx = indiceDoBalde.get(inicioDoBalde(d, granularidade).getTime());
        if (idx !== undefined) valores[idx] = (valores[idx] ?? 0) + 1;
      }
      return valores;
    };

    const tipos = agrupar(filtradas, (f) => f.tipoServico).slice(0, 5);
    return {
      rotulos: rotulosBlocos,
      serieTotal: [{ nome: "Croquis gerados", cor: CORES[0] ?? "#5f7d95", valores: contar(filtradas) }],
      seriesPorServico: tipos.map((t, i) => ({
        nome: t.nome,
        cor: CORES[i % CORES.length] ?? "#5f7d95",
        valores: contar(filtradas.filter((f) => (f.tipoServico || "(não informado)") === t.nome)),
      })),
    };
  }, [filtradas, periodo, granularidade, hoje]);

  const recentes = useMemo(
    () =>
      [...fichas]
        .sort((a, b) => b.dataServico.localeCompare(a.dataServico) || b.id - a.id)
        .slice(0, 5),
    [fichas],
  );

  const atalhos: { rotulo: string; acao: () => void }[] = [
    { rotulo: "+ Nova ficha", acao: onNovaFicha },
    { rotulo: "Gerar em lote", acao: () => onIrPara("lote") },
    { rotulo: "Cadastros executados", acao: () => onIrPara("registros") },
    { rotulo: "Mapa da unidade", acao: () => onIrPara("mapa") },
    { rotulo: "Relatório mensal", acao: () => onIrPara("relatorio") },
  ];

  const pendencias = useMemo(() => {
    const hojeIso = isoDe(hoje);
    const reais = filtradas.filter((f) => !f.simulacao);
    let totalAlertas = 0;
    let fichasComAlerta = 0;
    const porCodigo = new Map<string, number>();
    for (const f of reais) {
      const alertas = alertasDaFicha(f, hojeIso);
      if (alertas.length) fichasComAlerta += 1;
      totalAlertas += alertas.length;
      for (const a of alertas) porCodigo.set(a.rotulo, (porCodigo.get(a.rotulo) ?? 0) + 1);
    }
    return {
      totalAlertas,
      fichasComAlerta,
      reais: reais.length,
      principais: [...porCodigo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    };
  }, [filtradas, hoje]);

  const pctGeo = filtradas.length
    ? Math.round((totais.geo / filtradas.length) * 100)
    : 0;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-1 text-lg font-medium">Dashboard de produção</h2>
        <span className="text-sm text-[var(--dim)]">
          {carregando
            ? "Carregando cadastros…"
            : `${filtradas.length} cadastro(s) no período · ${fichas.length} no total`}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {atalhos.map((a) => (
            <button
              key={a.rotulo}
              type="button"
              onClick={a.acao}
              className="min-h-10 border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-normal"
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      </div>

      {qtdSimulacao > 0 ? (
        <p role="status" className="mt-4 border border-[#d9bda6] bg-[#faf3ec] px-3.5 py-2.5 text-sm text-[#7a5c44] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
          <strong className="font-semibold">Simulação ativa:</strong> {qtdSimulacao} registro(s)
          fictício(s) de teste estão incluídos nos números abaixo, na tabela de
          cadastros e no mapa — todos marcados como SIMULAÇÃO. Use “Limpar
          simulação” na área de teste para removê-los sem tocar nos cadastros reais.
        </p>
      ) : null}
      {msgSimulacao ? (
        <p role="status" className="mt-3 border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm">
          {msgSimulacao}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] tracking-wide text-[var(--dim)]">Período</span>
          <div className="flex border border-[var(--border)]" role="group" aria-label="Filtro de período">
            {([
              [7, "7 dias"],
              [30, "30 dias"],
              [90, "90 dias"],
              [0, "Tudo"],
            ] as [Periodo, string][]).map(([valor, rotulo]) => (
              <button
                key={rotulo}
                type="button"
                aria-pressed={periodo === valor}
                onClick={() => {
                  setPeriodo(valor);
                  setGranularidade(valor === 90 ? "semana" : valor === 0 ? "mes" : "dia");
                }}
                className={`min-h-10 px-3 text-[13px] ${periodo === valor ? "bg-[var(--accent)] font-medium text-[var(--on-accent)]" : "bg-[var(--surface)] font-normal text-[var(--dim)]"}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[12px] tracking-wide text-[var(--dim)]">Evolução por</span>
          <div className="flex border border-[var(--border)]" role="group" aria-label="Granularidade dos gráficos">
            {([
              ["dia", "Dia"],
              ["semana", "Semana"],
              ["mes", "Mês"],
            ] as [Granularidade, string][]).map(([valor, rotulo]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={granularidade === valor}
                onClick={() => setGranularidade(valor)}
                className={`min-h-10 px-3 text-[13px] ${granularidade === valor ? "bg-[var(--accent)] font-medium text-[var(--on-accent)]" : "bg-[var(--surface)] font-normal text-[var(--dim)]"}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
      </div>

      {fichas.length === 0 && !carregando ? (
        <div className="mt-5 border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
          <p className="text-[17px] font-medium">Nenhum croqui gerado ainda</p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
            O dashboard cataloga a produção a partir dos cadastros salvos: totais,
            evolução por dia/semana/mês, bairros, diâmetros e equipes. Para começar,
            crie uma ficha individual ou cole uma tabela de demandas e gere várias
            de uma vez em lote — cada uma já nasce georreferenciada, com a folha e
            o DXF no padrão Embasa.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onNovaFicha}
              className="min-h-11 border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
            >
              + Nova ficha
            </button>
            <button
              type="button"
              onClick={() => onIrPara("lote")}
              className="min-h-11 border border-[var(--border)] bg-transparent px-4 text-sm font-normal"
            >
              Gerar em lote (colar demandas)
            </button>
            <button
              type="button"
              onClick={onSimular}
              disabled={simulando}
              className="min-h-11 border border-dashed border-[#d9bda6] bg-[#faf3ec] px-4 text-sm font-medium text-[#7a5c44] disabled:opacity-60 dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]"
            >
              {simulando ? "Gerando simulação…" : "Simular 50 croquis (teste)"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-3 sm:p-5 lg:grid-cols-6">
            {[
              { rotulo: "Croquis gerados", valor: String(filtradas.length) },
              { rotulo: "Metros de rede substituídos", valor: `${fmt(totais.metros)} m` },
              { rotulo: "Volume escavado", valor: `${fmt(totais.volume)} m³` },
              {
                rotulo: "Georreferenciados",
                valor: `${totais.geo} (${pctGeo}%)`,
              },
              { rotulo: "Sem localização", valor: String(totais.semGeo) },
              { rotulo: "Bairros atendidos", valor: String(totais.bairros) },
            ].map((s) => (
              <div key={s.rotulo} className="border-t border-[var(--border)] pt-3">
                <div className="font-mono text-[21px] leading-none font-normal">{s.valor}</div>
                <div className="mt-2 text-[12px] text-[var(--dim)]">{s.rotulo}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border border-[#e5d3c3] bg-[#fdfaf5] px-4 py-3 dark:border-[var(--border)] dark:bg-[var(--surface)]">
            <p className="text-sm">
              <strong className="font-semibold">Alertas de qualidade:</strong>{" "}
              {pendencias.totalAlertas === 0
                ? `nenhuma pendência nos ${pendencias.reais} cadastro(s) reais do período.`
                : `${pendencias.totalAlertas} alerta(s) em ${pendencias.fichasComAlerta} de ${pendencias.reais} cadastro(s) reais do período` +
                  (pendencias.principais.length
                    ? ` — ${pendencias.principais.map(([rotulo, qtd]) => `${rotulo.toLowerCase()} (${qtd})`).join(", ")}.`
                    : ".")}
            </p>
            {pendencias.totalAlertas > 0 ? (
              <button
                type="button"
                onClick={() => onIrPara("registros")}
                className="ml-auto min-h-10 border border-[#d9bda6] bg-[#faf3ec] px-3.5 text-[13px] font-medium text-[#7a5c44] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]"
              >
                Ver pendências na tabela
              </button>
            ) : null}
          </div>

          {filtradas.length === 0 ? (
            <p className="mt-4 border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-center text-sm text-[var(--dim)]">
              Nenhum cadastro no período selecionado — amplie o filtro para “Tudo”
              para ver toda a produção.
            </p>
          ) : (
            <>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
                  <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                    Evolução de croquis gerados
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[var(--dim)]">
                    Quantidade de cadastros por{" "}
                    {granularidade === "dia" ? "dia" : granularidade === "semana" ? "semana" : "mês"},
                    pela data do serviço. Períodos sem produção aparecem em zero.
                  </p>
                  <div className="mt-2">
                    <GraficoLinhas rotulos={rotulos} series={serieTotal} unidade="croquis" />
                  </div>
                </div>
                <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
                  <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                    Por tipo de serviço ao longo do tempo
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[var(--dim)]">
                    Uma linha para cada tipo de serviço executado (correção de
                    vazamento, extensão, substituição…), no mesmo período.
                  </p>
                  <div className="mt-2">
                    <GraficoLinhas rotulos={rotulos} series={seriesPorServico} unidade="croquis" />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Ranking
                  titulo="Croquis por bairro"
                  itens={agrupar(filtradas, (f) => f.bairro)}
                  vazio="Sem bairros no período."
                />
                <Ranking
                  titulo="Por tipo de rede (DN / material)"
                  itens={agrupar(filtradas, (f) => `DN${fmt(f.diametroMm, 0)} ${f.material}`)}
                  vazio="Sem redes no período."
                />
                <Ranking
                  titulo="Por tipo de serviço"
                  itens={agrupar(filtradas, (f) => f.tipoServico)}
                  vazio="Sem serviços no período."
                />
                <Ranking
                  titulo="Por equipe"
                  itens={agrupar(filtradas, (f) => f.equipe)}
                  vazio="Sem equipes no período."
                />
              </div>
            </>
          )}

          <div className="mt-4 border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                Cadastros mais recentes
              </h3>
              <button
                type="button"
                onClick={() => onIrPara("registros")}
                className="ml-auto min-h-9 text-[13px] font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4"
              >
                Ver todos em Cadastros executados
              </button>
            </div>
            <ul className="mt-2 divide-y divide-[var(--border)]">
              {recentes.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">
                      {f.simulacao ? "SIMULAÇÃO · " : ""}
                      {f.ordemServico ? `OS ${f.ordemServico} · ` : ""}
                      {f.logradouro}
                      {f.numeroRef ? `, nº ${f.numeroRef}` : ""}
                      {f.bairro ? ` — ${f.bairro}` : ""}
                    </span>
                    <span className="block text-[12.5px] text-[var(--dim)]">
                      {f.tipoServico} · {dataBr(f.dataServico)} · equipe {f.equipe || "—"} ·{" "}
                      DN{fmt(f.diametroMm, 0)} {f.material} · {fmt(f.trechoM)} m ·{" "}
                      {f.utmE > 0 ? "georreferenciado" : "sem localização"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onAbrirFicha(f)}
                    aria-label={`Abrir ficha de ${f.logradouro}`}
                    className="min-h-9 border border-[#bcd4e8] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                  >
                    Abrir
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 border border-dashed border-[#d9bda6] bg-[#fdfaf5] p-4 dark:border-[var(--border)] dark:bg-[var(--surface)]">
            <h3 className="text-[12px] font-medium tracking-[0.14em] text-[#8a6d4f] uppercase dark:text-[var(--accent-strong)]">
              Área de teste — simulação
            </h3>
            <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-[var(--dim)]">
              Gera 50 croquis fictícios e variados (bairros de Salvador e Lauro de
              Freitas, serviços, DN/materiais, equipes e datas dos últimos ~60
              dias, com coordenadas plausíveis) para ver dashboard, tabela e mapa
              populados. Os registros ficam marcados como SIMULAÇÃO e a limpeza
              remove só eles, sem tocar nos cadastros reais.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onSimular}
                disabled={simulando || qtdSimulacao > 0}
                className="min-h-11 border border-[#d9bda6] bg-[#faf3ec] px-4 text-sm font-medium text-[#7a5c44] disabled:opacity-50 dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]"
              >
                {simulando ? "Processando…" : "Simular 50 croquis"}
              </button>
              <button
                type="button"
                onClick={onLimparSimulacao}
                disabled={simulando || qtdSimulacao === 0}
                className="min-h-11 border border-[var(--border)] bg-transparent px-4 text-sm font-normal disabled:opacity-50"
              >
                Limpar simulação{qtdSimulacao > 0 ? ` (${qtdSimulacao})` : ""}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
