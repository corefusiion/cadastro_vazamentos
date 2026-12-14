import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Croqui, LegendaCroqui, fmt, type CroquiData, type LadoRua } from "./croqui";

const FIELDS = actionFields<typeof Actions>();

type Ficha = ApiResponse<typeof api, "listFichas">["fichas"][number];
type Status = Ficha["status"];
type Aba = "ficha" | "dados" | "registros";

interface Form {
  protocolo: string;
  dataServico: string;
  empreiteira: string;
  equipe: string;
  responsavel: string;
  municipio: string;
  bairro: string;
  logradouro: string;
  numeroRef: string;
  transversal: string;
  tipoRede: string;
  material: string;
  diametroMm: string;
  causa: string;
  trechoM: string;
  escCompM: string;
  escLargM: string;
  escProfM: string;
  pavimento: string;
  profundidadeRedeM: string;
  afastamentoMeioFioM: string;
  ladoRua: LadoRua;
  posicaoPct: number;
  norte: string;
  temRegistro: boolean;
  temRamal: boolean;
  pecas: string;
  observacoes: string;
  status: Status;
}

const num = (s: string): number => {
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const hoje = (): string => {
  const d = new Date();
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const dataBr = (iso: string): string => {
  const [a = "", m = "", d = ""] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso || "—";
};

// Ficha de exemplo do protótipo: editável, só vira registro ao salvar.
const EXEMPLO: Form = {
  protocolo: "OS-2026-0001",
  dataServico: hoje(),
  empreiteira: "",
  equipe: "Equipe 01",
  responsavel: "",
  municipio: "Salvador/BA",
  bairro: "Centro",
  logradouro: "Rua das Palmeiras",
  numeroRef: "123",
  transversal: "Rua do Comércio",
  tipoRede: "Rede de distribuição",
  material: "PVC",
  diametroMm: "63",
  causa: "Rompimento da tubulação",
  trechoM: "1,5",
  escCompM: "2,0",
  escLargM: "1,2",
  escProfM: "1,1",
  pavimento: "Asfáltico",
  profundidadeRedeM: "0,90",
  afastamentoMeioFioM: "0,80",
  ladoRua: "norte",
  posicaoPct: 55,
  norte: "N",
  temRegistro: true,
  temRamal: true,
  pecas: "1 tubo PVC Ø63 mm (1,5 m); 2 luvas de correr Ø63 mm",
  observacoes: "Trecho substituído entre duas luvas de correr. Reaterro compactado e reposição do pavimento programada.",
  status: "concluida",
};

const STATUS_LABEL: Record<Status, string> = {
  concluida: "Concluída",
  em_andamento: "Em andamento",
  pendente_cadastro: "Pendente de cadastro",
};

const DIAMETROS = [20, 25, 32, 40, 50, 63, 75, 85, 110, 160, 200];
const MATERIAIS = ["PVC", "PEAD", "PVC-O", "FoFo (ferro fundido)", "Aço", "Cimento amianto", "Outro"];
const TIPOS_REDE = ["Rede de distribuição", "Rede adutora", "Ramal predial / ligação", "Rede de recalque"];
const CAUSAS = [
  "Rompimento da tubulação",
  "Vazamento em junta / luva",
  "Fissura / trinca",
  "Vazamento em registro",
  "Vazamento no ramal",
  "Danos por terceiros",
  "Corrosão",
  "Outro",
];
const PAVIMENTOS = ["Asfáltico", "Paralelepípedo", "Concreto", "Passeio / calçada", "Terra", "Outro"];

function formDaFicha(f: Ficha): Form {
  const s = (v: number) => String(v).replace(".", ",");
  return {
    protocolo: f.protocolo,
    dataServico: f.dataServico,
    empreiteira: f.empreiteira,
    equipe: f.equipe,
    responsavel: f.responsavel,
    municipio: f.municipio,
    bairro: f.bairro,
    logradouro: f.logradouro,
    numeroRef: f.numeroRef,
    transversal: f.transversal,
    tipoRede: f.tipoRede,
    material: f.material,
    diametroMm: s(f.diametroMm),
    causa: f.causa,
    trechoM: s(f.trechoM),
    escCompM: s(f.escCompM),
    escLargM: s(f.escLargM),
    escProfM: s(f.escProfM),
    pavimento: f.pavimento,
    profundidadeRedeM: s(f.profundidadeRedeM),
    afastamentoMeioFioM: s(f.afastamentoMeioFioM),
    ladoRua: f.ladoRua,
    posicaoPct: f.posicaoPct,
    norte: f.norte,
    temRegistro: f.temRegistro,
    temRamal: f.temRamal,
    pecas: f.pecas,
    observacoes: f.observacoes,
    status: f.status,
  };
}

const inputCls =
  "w-full border border-[var(--border)] bg-white/60 px-3 py-2 text-[15px] font-normal text-[var(--text)] outline-none transition-colors focus:border-[#a9c6dc] dark:bg-white/5";
const labelCls = "mb-1 block text-[12px] font-normal tracking-wide text-[var(--dim)]";

function Campo({ id, label, children, className = "" }: { id: string; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelCls}>{label}</label>
      {children}
    </div>
  );
}

function SecaoForm({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-[var(--border)] pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-4 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
        {titulo}
      </legend>
      <div className="clear-both grid grid-cols-2 gap-3">{children}</div>
    </fieldset>
  );
}

function escaparHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function baixar(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function App() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(EXEMPLO);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [ehExemplo, setEhExemplo] = useState(true);
  const [aba, setAba] = useState<Aba>("ficha");
  const [busca, setBusca] = useState("");
  const [notice, setNotice] = useState("");
  const [erro, setErro] = useState("");
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number | null>(null);
  const croquiRef = useRef<HTMLDivElement>(null);

  const fichasQuery = useQuery({
    queryKey: ["fichas"],
    queryFn: () => api.listFichas({ limit: 200 }),
  });
  const fichas = useMemo(() => fichasQuery.data?.fichas ?? [], [fichasQuery.data]);

  const set = <K extends keyof Form>(chave: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [chave]: valor }));
    setNotice("");
  };

  const croquiData: CroquiData = {
    logradouro: form.logradouro,
    numeroRef: form.numeroRef,
    transversal: form.transversal,
    material: form.material,
    diametroMm: num(form.diametroMm),
    trechoM: num(form.trechoM),
    escCompM: num(form.escCompM),
    escLargM: num(form.escLargM),
    afastamentoMeioFioM: num(form.afastamentoMeioFioM),
    ladoRua: form.ladoRua,
    posicaoPct: form.posicaoPct,
    norte: form.norte,
    temRegistro: form.temRegistro,
    temRamal: form.temRamal,
  };
  const volumeEscavacao = num(form.escCompM) * num(form.escLargM) * num(form.escProfM);

  const salvar = useMutation({
    mutationFn: () =>
      api.saveFicha({
        id: editingId,
        protocolo: form.protocolo,
        dataServico: form.dataServico,
        empreiteira: form.empreiteira,
        equipe: form.equipe,
        responsavel: form.responsavel,
        municipio: form.municipio,
        bairro: form.bairro,
        logradouro: form.logradouro,
        numeroRef: form.numeroRef,
        transversal: form.transversal,
        tipoRede: form.tipoRede,
        material: form.material,
        diametroMm: num(form.diametroMm),
        causa: form.causa,
        trechoM: num(form.trechoM),
        escCompM: num(form.escCompM),
        escLargM: num(form.escLargM),
        escProfM: num(form.escProfM),
        pavimento: form.pavimento,
        profundidadeRedeM: num(form.profundidadeRedeM),
        afastamentoMeioFioM: num(form.afastamentoMeioFioM),
        ladoRua: form.ladoRua,
        posicaoPct: form.posicaoPct,
        norte: form.norte,
        temRegistro: form.temRegistro,
        temRamal: form.temRamal,
        pecas: form.pecas,
        observacoes: form.observacoes,
        status: form.status,
      }),
    onSuccess: ({ ficha }) => {
      setEditingId(ficha.id);
      setEhExemplo(false);
      setErro("");
      setNotice(`Ficha salva — ${ficha.logradouro}${ficha.numeroRef ? `, nº ${ficha.numeroRef}` : ""} (Ø ${fmt(ficha.diametroMm, 0)} mm, ${fmt(ficha.trechoM)} m substituídos).`);
      void queryClient.invalidateQueries({ queryKey: ["fichas"] });
    },
    onError: (e) => setErro(`Não foi possível salvar: ${e instanceof Error ? e.message : "erro inesperado"}`),
  });

  const excluir = useMutation({
    mutationFn: (id: number) => api.deleteFicha({ id }),
    onSuccess: (_r, id) => {
      setConfirmandoExclusao(null);
      if (editingId === id) setEditingId(null);
      setNotice("Ficha excluída dos registros.");
      void queryClient.invalidateQueries({ queryKey: ["fichas"] });
    },
    onError: (e) => setErro(`Não foi possível excluir: ${e instanceof Error ? e.message : "erro inesperado"}`),
  });

  const tentarSalvar = () => {
    if (!form.logradouro.trim()) {
      setErro("Informe o logradouro para salvar a ficha.");
      setAba("dados");
      return;
    }
    if (num(form.diametroMm) <= 0) {
      setErro("Informe o diâmetro da rede (mm) para salvar a ficha.");
      setAba("dados");
      return;
    }
    setErro("");
    salvar.mutate();
  };

  const novaFicha = () => {
    setForm({
      ...EXEMPLO,
      protocolo: "",
      dataServico: hoje(),
      empreiteira: form.empreiteira,
      equipe: form.equipe,
      responsavel: form.responsavel,
      municipio: form.municipio,
      bairro: "",
      logradouro: "",
      numeroRef: "",
      transversal: "",
      pecas: "",
      observacoes: "",
    });
    setEditingId(null);
    setEhExemplo(false);
    setErro("");
    setNotice("Nova ficha em branco — preencha os dados do serviço.");
    setAba("dados");
  };

  const abrirFicha = (f: Ficha) => {
    setForm(formDaFicha(f));
    setEditingId(f.id);
    setEhExemplo(false);
    setErro("");
    setNotice("");
    setAba("ficha");
  };

  const svgAtual = (): string => croquiRef.current?.querySelector("svg")?.outerHTML ?? "";

  const baixarCroqui = () => {
    const svg = svgAtual();
    if (!svg) return;
    baixar(
      `croqui-${(form.protocolo || form.logradouro || "vazamento").replace(/[^\w-]+/g, "-")}.svg`,
      `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`,
      "image/svg+xml",
    );
  };

  const baixarFicha = () => {
    const linha = (rotulo: string, valor: string) =>
      `<tr><td style="border:1px solid #e0d9ca;padding:6px 10px;background:#f6f2ea;font-weight:500;color:#6b7683;width:34%">${escaparHtml(rotulo)}</td><td style="border:1px solid #e0d9ca;padding:6px 10px">${escaparHtml(valor || "—")}</td></tr>`;
    const tabela = (titulo: string, linhas: string) =>
      `<h2 style="font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#5f7d95;font-weight:500;margin:26px 0 8px">${titulo}</h2><table style="border-collapse:collapse;width:100%;font-size:13.5px">${linhas}</table>`;
    const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>Ficha de Correção de Vazamento — ${escaparHtml(form.protocolo || form.logradouro)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#3d4652;max-width:820px;margin:24px auto;padding:0 20px 40px}svg{width:100%;height:auto;border:1px solid #e0d9ca}@media print{body{margin:0}}</style>
</head><body>
<div style="border-bottom:1px solid #cfe2f1;padding:6px 0 16px">
<div style="font-size:11px;letter-spacing:2px;color:#8b939c">CADASTRO DE REDE DE ÁGUA · CONTRATANTE: EMBASA</div>
<h1 style="margin:6px 0;font-size:24px;font-weight:500">Ficha de Correção de Vazamento</h1>
<div style="font-size:13px;color:#6b7683">${escaparHtml(form.empreiteira || "Empreiteira executante")} · Protocolo/OS: ${escaparHtml(form.protocolo || "—")} · Data: ${dataBr(form.dataServico)} · ${STATUS_LABEL[form.status]}</div>
</div>
${tabela("1 · Identificação e localização", [
      linha("Logradouro", `${form.logradouro}${form.numeroRef ? `, nº ${form.numeroRef}` : ""}`),
      linha("Bairro / localidade", form.bairro),
      linha("Município", form.municipio),
      linha("Rua transversal de referência", form.transversal),
      linha("Equipe", form.equipe),
      linha("Responsável pela execução", form.responsavel),
    ].join(""))}
${tabela("2 · Rede e vazamento", [
      linha("Tipo de rede", form.tipoRede),
      linha("Material / diâmetro", `${form.material} · Ø ${fmt(num(form.diametroMm), 0)} mm`),
      linha("Causa do vazamento", form.causa),
      linha("Profundidade da rede", `${fmt(num(form.profundidadeRedeM))} m`),
      linha("Afastamento do meio-fio", `${fmt(num(form.afastamentoMeioFioM))} m`),
      linha("Posição na via", form.ladoRua === "norte" ? "Lado norte" : form.ladoRua === "sul" ? "Lado sul" : "Eixo da via"),
    ].join(""))}
${tabela("3 · Serviço executado", [
      linha("Trecho de rede substituído", `${fmt(num(form.trechoM))} m`),
      linha("Escavação (comp. × larg. × prof.)", `${fmt(num(form.escCompM))} × ${fmt(num(form.escLargM))} × ${fmt(num(form.escProfM))} m (${fmt(volumeEscavacao)} m³)`),
      linha("Pavimento", form.pavimento),
      linha("Peças e materiais empregados", form.pecas),
      linha("Observações", form.observacoes),
    ].join(""))}
<h2 style="font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#5f7d95;font-weight:500;margin:26px 0 8px">4 · Croqui da correção</h2>
${svgAtual()}
<p style="font-size:12px;color:#8b939c">Legenda: linha azul bebê — rede de água existente; linha bege — trecho substituído; círculo com × — ponto do vazamento; retângulo hachurado — área escavada${form.temRegistro ? "; círculo com laço — registro/válvula" : ""}${form.temRamal ? "; derivação — ramal/hidrômetro" : ""}. Croqui esquemático, sem escala.</p>
<div style="display:flex;gap:32px;margin-top:56px;font-size:13px">
<div style="flex:1;border-top:1px solid #b9b2a2;padding-top:6px">Responsável pela execução (empreiteira)${form.responsavel ? `<br><span style="color:#8b939c">${escaparHtml(form.responsavel)}</span>` : ""}</div>
<div style="flex:1;border-top:1px solid #b9b2a2;padding-top:6px">Fiscalização Embasa</div>
<div style="width:130px;border-top:1px solid #b9b2a2;padding-top:6px">Data</div>
</div>
</body></html>`;
    baixar(
      `ficha-vazamento-${(form.protocolo || form.logradouro || "sem-protocolo").replace(/[^\w-]+/g, "-")}.html`,
      html,
      "text/html",
    );
    setNotice("Ficha baixada em HTML — abra o arquivo e imprima ou salve em PDF pelo navegador.");
  };

  const totais = useMemo(() => {
    const metros = fichas.reduce((s, f) => s + f.trechoM, 0);
    const volume = fichas.reduce((s, f) => s + f.escCompM * f.escLargM * f.escProfM, 0);
    const porDiametro = new Map<string, { qtd: number; metros: number }>();
    const porBairro = new Map<string, { qtd: number; metros: number }>();
    for (const f of fichas) {
      const dk = `Ø ${fmt(f.diametroMm, 0)} mm · ${f.material}`;
      const d = porDiametro.get(dk) ?? { qtd: 0, metros: 0 };
      d.qtd += 1; d.metros += f.trechoM; porDiametro.set(dk, d);
      const bk = f.bairro || "(sem bairro)";
      const b = porBairro.get(bk) ?? { qtd: 0, metros: 0 };
      b.qtd += 1; b.metros += f.trechoM; porBairro.set(bk, b);
    }
    const ordenar = (m: Map<string, { qtd: number; metros: number }>) =>
      [...m.entries()].sort((a, b) => b[1].metros - a[1].metros);
    return { metros, volume, porDiametro: ordenar(porDiametro), porBairro: ordenar(porBairro) };
  }, [fichas]);

  const fichasFiltradas = fichas.filter((f) => {
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    return [f.protocolo, f.logradouro, f.bairro, f.municipio, f.material, String(f.diametroMm)]
      .join(" ").toLowerCase().includes(q);
  });

  const painel = (qual: Aba) => `${aba === qual ? "block" : "hidden"} lg:block`;

  return (
    <div className="min-h-screen text-[var(--text)]">
      <header className="no-print sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 pt-safe backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-3 py-2.5 sm:px-5">
          <span className="border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-1 text-[11px] font-normal tracking-[0.14em] text-[var(--dim)] uppercase">
            Protótipo
          </span>
          <span className="hidden min-w-0 flex-1 truncate text-sm font-normal text-[var(--dim)] sm:block">
            {editingId ? `Editando ficha salva · ${form.logradouro}` : ehExemplo ? "Ficha de exemplo — edite os dados" : "Nova ficha (ainda não salva)"}
          </span>
          <button type="button" onClick={novaFicha} className="ml-auto border border-[var(--border)] bg-transparent px-3.5 text-sm font-normal text-[var(--text)]">
            + Nova ficha
          </button>
          <button
            type="button"
            onClick={tentarSalvar}
            disabled={salvar.isPending}
            className="border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] disabled:opacity-60 dark:border-[var(--border)]"
          >
            {salvar.isPending ? "Salvando…" : "Salvar ficha"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-3 pt-4 pb-safe sm:px-5">
        <div className="no-print">
          <h1 className="text-2xl font-medium tracking-tight text-[var(--text)] sm:text-[28px]">
            Ficha de correção de vazamento
          </h1>
          <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed font-light text-[var(--dim)]">
            Preencha os dados do conserto — endereço, diâmetro, escavação e metros de rede
            substituídos — e o croqui técnico é desenhado na hora, na folha pronta para a Embasa.
          </p>

          {/* Controle geral */}
          <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            {[
              { rotulo: "Vazamentos cadastrados", valor: String(fichas.length) },
              { rotulo: "Metros de rede substituídos", valor: `${fmt(totais.metros)} m` },
              { rotulo: "Volume escavado", valor: `${fmt(totais.volume)} m³` },
              { rotulo: "Bairros atendidos", valor: String(totais.porBairro.length) },
            ].map((s) => (
              <div key={s.rotulo} className="border-t border-[var(--border)] pt-3">
                <div className="font-mono text-[22px] leading-none font-normal text-[var(--text)]">{s.valor}</div>
                <div className="mt-2 text-[12px] font-normal text-[var(--dim)]">{s.rotulo}</div>
              </div>
            ))}
          </div>

          {notice ? (
            <p role="status" className="mt-4 border border-[#cfe2f1] bg-[#eef5fa] px-3.5 py-2.5 text-sm font-normal text-[#43586c] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
              {notice}
            </p>
          ) : null}
          {erro ? (
            <p role="alert" className="mt-4 border border-[#e5d3c3] bg-[#faf3ec] px-3.5 py-2.5 text-sm font-normal text-[#7a5c44] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
              {erro}
            </p>
          ) : null}

          {/* Abas no celular */}
          <div className="mt-6 grid grid-cols-3 border-b border-[var(--border)] lg:hidden" role="tablist" aria-label="Seções da ficha">
            {([
              ["ficha", "Ficha e croqui"],
              ["dados", "Dados"],
              ["registros", `Registros (${fichas.length})`],
            ] as [Aba, string][]).map(([qual, rotulo]) => (
              <button
                key={qual}
                type="button"
                role="tab"
                aria-selected={aba === qual}
                onClick={() => setAba(qual)}
                className={`-mb-px border-b px-2 text-sm ${aba === qual ? "border-[#a9c6dc] font-medium text-[var(--text)]" : "border-transparent font-normal text-[var(--dim)]"}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid items-start gap-5 lg:grid-cols-[440px_minmax(0,1fr)]">
          {/* ------- Formulário ------- */}
          <section aria-label="Dados do serviço" className={`${painel("dados")} no-print order-2  border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 lg:order-1`}>
            <div className="flex flex-col gap-6">
              <SecaoForm titulo="Identificação">
                <Campo id="protocolo" label="Protocolo / OS">
                  <input id="protocolo" {...FIELDS.saveFicha.protocolo} className={inputCls} value={form.protocolo} onChange={(e) => set("protocolo", e.target.value)} placeholder="Ex.: OS-2026-0001" />
                </Campo>
                <Campo id="dataServico" label="Data do serviço">
                  <input id="dataServico" type="date" className={inputCls} value={form.dataServico} onChange={(e) => set("dataServico", e.target.value)} />
                </Campo>
                <Campo id="empreiteira" label="Empreiteira executante" className="col-span-2">
                  <input id="empreiteira" {...FIELDS.saveFicha.empreiteira} className={inputCls} value={form.empreiteira} onChange={(e) => set("empreiteira", e.target.value)} placeholder="Nome da empreiteira" />
                </Campo>
                <Campo id="equipe" label="Equipe">
                  <input id="equipe" {...FIELDS.saveFicha.equipe} className={inputCls} value={form.equipe} onChange={(e) => set("equipe", e.target.value)} />
                </Campo>
                <Campo id="responsavel" label="Responsável">
                  <input id="responsavel" {...FIELDS.saveFicha.responsavel} className={inputCls} value={form.responsavel} onChange={(e) => set("responsavel", e.target.value)} />
                </Campo>
                <Campo id="status" label="Situação" className="col-span-2">
                  <select id="status" className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value as Status)}>
                    {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </Campo>
              </SecaoForm>

              <SecaoForm titulo="Localização">
                <Campo id="logradouro" label="Logradouro *" className="col-span-2">
                  <input id="logradouro" {...FIELDS.saveFicha.logradouro} className={inputCls} value={form.logradouro} onChange={(e) => set("logradouro", e.target.value)} placeholder="Rua, avenida…" />
                </Campo>
                <Campo id="numeroRef" label="Nº de referência">
                  <input id="numeroRef" {...FIELDS.saveFicha.numeroRef} className={inputCls} value={form.numeroRef} onChange={(e) => set("numeroRef", e.target.value)} placeholder="Ex.: 123" />
                </Campo>
                <Campo id="bairro" label="Bairro / localidade">
                  <input id="bairro" {...FIELDS.saveFicha.bairro} className={inputCls} value={form.bairro} onChange={(e) => set("bairro", e.target.value)} />
                </Campo>
                <Campo id="municipio" label="Município">
                  <input id="municipio" {...FIELDS.saveFicha.municipio} className={inputCls} value={form.municipio} onChange={(e) => set("municipio", e.target.value)} />
                </Campo>
                <Campo id="transversal" label="Rua transversal (esquina)">
                  <input id="transversal" {...FIELDS.saveFicha.transversal} className={inputCls} value={form.transversal} onChange={(e) => set("transversal", e.target.value)} />
                </Campo>
                <Campo id="ladoRua" label="Posição da rede na via">
                  <select id="ladoRua" className={inputCls} value={form.ladoRua} onChange={(e) => set("ladoRua", e.target.value as LadoRua)}>
                    <option value="norte">Lado norte da via</option>
                    <option value="centro">Eixo da via</option>
                    <option value="sul">Lado sul da via</option>
                  </select>
                </Campo>
                <Campo id="norte" label="Norte (orientação do croqui)">
                  <select id="norte" className={inputCls} value={form.norte} onChange={(e) => set("norte", e.target.value)}>
                    {["N", "NE", "L", "SE", "S", "SO", "O", "NO"].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </Campo>
                <div className="col-span-2">
                  <label htmlFor="posicao" className={labelCls}>
                    Posição do vazamento ao longo da rua — <span className="font-mono">{Math.round(form.posicaoPct)}%</span> a partir da esquina
                  </label>
                  <input
                    id="posicao"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={form.posicaoPct}
                    onChange={(e) => set("posicaoPct", Number(e.target.value))}
                    className="w-full accent-[var(--obra)]"
                  />
                </div>
              </SecaoForm>

              <SecaoForm titulo="Rede e vazamento">
                <Campo id="tipoRede" label="Tipo de rede" className="col-span-2">
                  <select id="tipoRede" className={inputCls} value={form.tipoRede} onChange={(e) => set("tipoRede", e.target.value)}>
                    {TIPOS_REDE.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Campo>
                <Campo id="material" label="Material da tubulação">
                  <select id="material" className={inputCls} value={form.material} onChange={(e) => set("material", e.target.value)}>
                    {MATERIAIS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </Campo>
                <Campo id="diametroMm" label="Diâmetro (mm) *">
                  <input id="diametroMm" {...FIELDS.saveFicha.diametroMm} type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.diametroMm} onChange={(e) => set("diametroMm", e.target.value)} />
                </Campo>
                <div className="col-span-2">
                  <span className={labelCls}>Diâmetros usuais</span>
                  <div className="flex flex-wrap gap-1.5">
                    {DIAMETROS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={num(form.diametroMm) === d}
                        onClick={() => set("diametroMm", String(d))}
                        className={`min-h-9 border px-3 font-mono text-[13px] font-normal ${num(form.diametroMm) === d ? "border-[#a9c6dc] bg-[var(--accent)] text-[var(--on-accent)]" : "border-[var(--border)] bg-transparent text-[var(--dim)]"}`}
                      >
                        Ø{d}
                      </button>
                    ))}
                  </div>
                </div>
                <Campo id="causa" label="Causa do vazamento" className="col-span-2">
                  <select id="causa" className={inputCls} value={form.causa} onChange={(e) => set("causa", e.target.value)}>
                    {CAUSAS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Campo>
                <Campo id="profundidade" label="Profundidade da rede (m)">
                  <input id="profundidade" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.profundidadeRedeM} onChange={(e) => set("profundidadeRedeM", e.target.value)} />
                </Campo>
                <Campo id="afastamento" label="Afast. do meio-fio (m)">
                  <input id="afastamento" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.afastamentoMeioFioM} onChange={(e) => set("afastamentoMeioFioM", e.target.value)} />
                </Campo>
                <label className="flex min-h-11 items-center gap-2.5 text-sm font-normal">
                  <input type="checkbox" checked={form.temRegistro} onChange={(e) => set("temRegistro", e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                  Registro / válvula próximo
                </label>
                <label className="flex min-h-11 items-center gap-2.5 text-sm font-normal">
                  <input type="checkbox" checked={form.temRamal} onChange={(e) => set("temRamal", e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                  Ramal / hidrômetro próximo
                </label>
              </SecaoForm>

              <SecaoForm titulo="Serviço executado">
                <Campo id="trechoM" label="Rede substituída (m)" className="col-span-2">
                  <input id="trechoM" type="text" inputMode="decimal" className={`${inputCls} font-mono text-lg font-semibold`} value={form.trechoM} onChange={(e) => set("trechoM", e.target.value)} placeholder="Ex.: 1,5" />
                </Campo>
                <Campo id="escComp" label="Escavação — comp. (m)">
                  <input id="escComp" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.escCompM} onChange={(e) => set("escCompM", e.target.value)} />
                </Campo>
                <Campo id="escLarg" label="Escavação — larg. (m)">
                  <input id="escLarg" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.escLargM} onChange={(e) => set("escLargM", e.target.value)} />
                </Campo>
                <Campo id="escProf" label="Escavação — prof. (m)">
                  <input id="escProf" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.escProfM} onChange={(e) => set("escProfM", e.target.value)} />
                </Campo>
                <div>
                  <span className={labelCls}>Volume escavado</span>
                  <p className="flex min-h-10 items-center font-mono text-[15px] font-normal text-[var(--accent-strong)]">
                    {fmt(volumeEscavacao)} m³
                  </p>
                </div>
                <Campo id="pavimento" label="Pavimento" className="col-span-2">
                  <select id="pavimento" className={inputCls} value={form.pavimento} onChange={(e) => set("pavimento", e.target.value)}>
                    <option value="">—</option>
                    {PAVIMENTOS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </Campo>
                <Campo id="pecas" label="Peças e materiais empregados" className="col-span-2">
                  <textarea id="pecas" {...FIELDS.saveFicha.pecas} rows={2} className={inputCls} value={form.pecas} onChange={(e) => set("pecas", e.target.value)} placeholder="Ex.: 2 luvas de correr Ø63 mm; 1 tubo PVC Ø63 mm" />
                </Campo>
                <Campo id="observacoes" label="Observações" className="col-span-2">
                  <textarea id="observacoes" {...FIELDS.saveFicha.observacoes} rows={3} className={inputCls} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
                </Campo>
              </SecaoForm>

              <button
                type="button"
                onClick={tentarSalvar}
                disabled={salvar.isPending}
                className="min-h-12 border border-[#bcd4e8] bg-[var(--accent)] text-[15px] font-medium text-[var(--on-accent)] disabled:opacity-60 dark:border-[var(--border)]"
              >
                {salvar.isPending ? "Salvando…" : editingId ? "Salvar alterações" : "Salvar ficha no cadastro"}
              </button>
            </div>
          </section>

          {/* ------- Folha da ficha ------- */}
          <section aria-label="Folha de cadastro com croqui" className={`${painel("ficha")} order-1 lg:order-2 lg:sticky lg:top-[68px]`}>
            <div className="no-print mb-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={baixarFicha} className="border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                Baixar ficha (HTML p/ imprimir)
              </button>
              <button type="button" onClick={baixarCroqui} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal">
                Baixar croqui (SVG)
              </button>
              <button type="button" onClick={() => setAba("dados")} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal lg:hidden">
                Editar dados
              </button>
            </div>
            <FolhaFicha form={form} croquiData={croquiData} volumeEscavacao={volumeEscavacao} croquiRef={croquiRef} />
          </section>
        </div>

        {/* ------- Registros e controle ------- */}
        <section aria-label="Registros salvos e controle" className={`${painel("registros")} no-print mt-6  border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-lg font-medium text-[var(--text)]">
              Cadastro de correções <span className="font-mono text-sm font-normal text-[var(--dim)]">({fichas.length})</span>
            </h2>
            <input
              aria-label="Buscar fichas por rua, bairro, protocolo ou diâmetro"
              className={`${inputCls} max-w-xs`}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar rua, bairro, protocolo…"
            />
          </div>

          {fichas.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <ResumoLista titulo="Por diâmetro / material" itens={totais.porDiametro} />
              <ResumoLista titulo="Por bairro / localidade" itens={totais.porBairro} />
            </div>
          ) : null}

          <div className="mt-4">
            {fichasQuery.isPending ? (
              <p className="py-6 text-center text-sm text-[var(--dim)]">Carregando fichas…</p>
            ) : fichasQuery.isError ? (
              <p className="py-6 text-center text-sm font-normal">
                Não foi possível carregar as fichas.{" "}
                <button type="button" className="underline" onClick={() => void fichasQuery.refetch()}>Tentar de novo</button>
              </p>
            ) : fichas.length === 0 ? (
              <p className="border border-dashed border-[var(--border)] px-4 py-8 text-center text-[15px] text-[var(--dim)]">
                Nenhuma ficha salva ainda. Ajuste os dados da ficha de exemplo (ou toque em
                “Nova ficha”) e salve para começar o cadastro — os totais de metros substituídos
                e de vazamentos aparecem aqui.
              </p>
            ) : fichasFiltradas.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--dim)]">Nenhuma ficha encontrada para “{busca}”.</p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {fichasFiltradas.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-[220px] flex-1">
                      <p className="font-medium">
                        {f.logradouro}{f.numeroRef ? `, nº ${f.numeroRef}` : ""}
                        {f.bairro ? <span className="font-normal text-[var(--dim)]"> · {f.bairro}</span> : null}
                      </p>
                      <p className="font-mono text-[13px] text-[var(--dim)]">
                        {f.protocolo || "sem protocolo"} · {dataBr(f.dataServico)} · Ø {fmt(f.diametroMm, 0)} mm {f.material} · {fmt(f.trechoM)} m substituídos
                      </p>
                    </div>
                    <span className={`border px-2.5 py-1 text-[12px] font-normal ${f.status === "concluida" ? "border-[#cfe2f1] bg-[#eef5fa] text-[#5f7d95] dark:border-[var(--border)] dark:bg-transparent dark:text-[var(--dim)]" : "border-[#e5d3c3] bg-[#faf3ec] text-[#9a7a5c] dark:border-[var(--border)] dark:bg-transparent dark:text-[var(--dim)]"}`}>
                      {STATUS_LABEL[f.status]}
                    </span>
                    <button type="button" onClick={() => abrirFicha(f)} className="border border-[var(--border)] px-3.5 text-sm font-normal">
                      Abrir ficha
                    </button>
                    {confirmandoExclusao === f.id ? (
                      <span className="flex items-center gap-1.5">
                        <button type="button" onClick={() => excluir.mutate(f.id)} disabled={excluir.isPending} className="border border-[#d9bda6] bg-[#f3e4d6] px-3.5 text-sm font-medium text-[#7a5c44] disabled:opacity-60 dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
                          Confirmar exclusão
                        </button>
                        <button type="button" onClick={() => setConfirmandoExclusao(null)} className="border border-[var(--border)] px-3 text-sm font-normal">
                          Cancelar
                        </button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setConfirmandoExclusao(f.id)} className="px-3 text-sm font-normal text-[#b08a6a]">
                        Excluir
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <details className="no-print mt-5 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
          <summary className="cursor-pointer text-[15px] font-normal text-[var(--text)]">
            Base open source para evoluir o protótipo (QGIS / cadastro de rede)
          </summary>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--dim)]">
            <p>
              Nenhum projeto pronto gera a ficha/croqui no padrão da Embasa — por isso o protótipo
              desenha a folha por conta própria. Para a fase seguinte (mapa real da rede e coleta
              em campo), as bases levantadas no GitHub são:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/qwat/QWAT" target="_blank" rel="noreferrer">QWAT / TEKSI Water</a>
                {" "}— modelo de dados PostGIS + projeto QGIS de cadastro de rede de água, com simbologia técnica (tubos por diâmetro/material, válvulas, hidrantes). Referência de modelo e desenho.
              </li>
              <li>
                <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/opengisch/QField" target="_blank" rel="noreferrer">QField</a>
                {" "}— app de campo do QGIS para a equipe marcar o ponto do vazamento no mapa e preencher diâmetro, material, metros trocados e foto.
              </li>
              <li>
                <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/MerginMaps/mobile" target="_blank" rel="noreferrer">Mergin Maps</a>
                {" "}— alternativa de coleta em campo com sincronização QGIS/PostGIS.
              </li>
            </ul>
            <p>
              Próximos passos naturais: foto do serviço na ficha, coordenadas GPS do ponto,
              mapa da rua gerado a partir do endereço e exportação da folha em PDF no layout
              oficial da Embasa (basta enviar um modelo da folha atual).
            </p>
          </div>
        </details>
      </main>
    </div>
  );
}

function ResumoLista({ titulo, itens }: { titulo: string; itens: [string, { qtd: number; metros: number }][] }) {
  const max = Math.max(0.001, ...itens.map(([, v]) => v.metros));
  return (
    <div className="border-t border-[var(--border)] pt-4">
      <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--dim)] uppercase">{titulo}</h3>
      <ul className="mt-2.5 space-y-2">
        {itens.slice(0, 6).map(([nome, v]) => (
          <li key={nome}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{nome}</span>
              <span className="font-mono text-[13px] text-[var(--dim)]">
                {v.qtd} vaz. · {fmt(v.metros)} m
              </span>
            </div>
            <div className="mt-1.5 h-px overflow-hidden bg-[var(--border)]">
              <div className="h-full bg-[#a9c6dc]" style={{ width: `${Math.max(4, (v.metros / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------- Folha da ficha (papel) ----------------

function Celula({ rotulo, valor, mono = false }: { rotulo: string; valor: string; mono?: boolean }) {
  return (
    <div className="border border-[#e6dfd2] px-3 py-2.5">
      <div className="text-[10px] font-normal tracking-[0.12em] text-[#9aa3ad] uppercase">{rotulo}</div>
      <div className={`mt-1 text-[13.5px] leading-snug font-normal text-[#3d4652] ${mono ? "font-mono" : ""}`}>
        {valor || "—"}
      </div>
    </div>
  );
}

function TituloSecao({ children }: { children: ReactNode }) {
  return (
    <h3 className="mt-7 mb-2.5 flex items-center gap-3 text-[11.5px] font-medium tracking-[0.18em] text-[#7d99b0] uppercase">
      <span className="h-px w-6 bg-[#cfe2f1]" aria-hidden="true" />
      {children}
    </h3>
  );
}

function FolhaFicha({
  form,
  croquiData,
  volumeEscavacao,
  croquiRef,
}: {
  form: Form;
  croquiData: CroquiData;
  volumeEscavacao: number;
  croquiRef: RefObject<HTMLDivElement | null>;
}) {
  const carimbo =
    form.status === "concluida"
      ? "border-[#bcd4e8] text-[#5f7d95]"
      : "border-[#d9c3ab] text-[#9a7a5c]";
  return (
    <article className="ficha-folha border border-[var(--border)] bg-[#fffefa] p-5 text-[#3d4652] sm:p-8">
      {/* Cabeçalho da folha */}
      <div className="flex flex-wrap items-start gap-4 border-b border-[#dbe9f3] pb-5">
        <div className="min-w-[240px] flex-1">
          <p className="text-[10.5px] font-normal tracking-[0.22em] text-[#9aa3ad] uppercase">
            Cadastro de rede de água · Contratante: Embasa
          </p>
          <h2 className="mt-2 text-[22px] leading-tight font-medium text-[#33475c] sm:text-[26px]">
            Ficha de Correção de Vazamento
          </h2>
          <p className="mt-1.5 text-[13px] font-light text-[#8b939c]">
            {form.empreiteira || "Empreiteira executante"}
            {form.equipe ? ` · ${form.equipe}` : ""}
          </p>
        </div>
        <div className="text-right">
          <div className="border border-[#e6dfd2] px-3 py-2">
            <div className="text-[9.5px] font-normal tracking-[0.18em] text-[#9aa3ad] uppercase">Protocolo / OS</div>
            <div className="mt-0.5 font-mono text-[16px] font-normal text-[#33475c]">{form.protocolo || "—"}</div>
            <div className="font-mono text-[12px] text-[#9aa3ad]">{dataBr(form.dataServico)}</div>
          </div>
          <span className={`mt-2 inline-block border px-2.5 py-1 text-[11px] font-normal tracking-[0.14em] uppercase ${carimbo}`}>
            {STATUS_LABEL[form.status]}
          </span>
        </div>
      </div>

      <TituloSecao>1 · Identificação e localização</TituloSecao>
      <div className="grid grid-cols-2 gap-0 md:grid-cols-4 [&>*]:-mt-px [&>*]:-ml-px">
        <Celula rotulo="Logradouro" valor={`${form.logradouro}${form.numeroRef ? `, nº ${form.numeroRef}` : ""}`} />
        <Celula rotulo="Bairro / localidade" valor={form.bairro} />
        <Celula rotulo="Município" valor={form.municipio} />
        <Celula rotulo="Rua transversal" valor={form.transversal} />
        <Celula rotulo="Equipe" valor={form.equipe} />
        <Celula rotulo="Responsável" valor={form.responsavel} />
        <Celula rotulo="Data do serviço" valor={dataBr(form.dataServico)} mono />
        <Celula rotulo="Posição na via" valor={form.ladoRua === "norte" ? "Lado norte" : form.ladoRua === "sul" ? "Lado sul" : "Eixo da via"} />
      </div>

      <TituloSecao>2 · Rede e vazamento</TituloSecao>
      <div className="grid grid-cols-2 gap-0 md:grid-cols-4 [&>*]:-mt-px [&>*]:-ml-px">
        <Celula rotulo="Tipo de rede" valor={form.tipoRede} />
        <Celula rotulo="Material" valor={form.material} />
        <Celula rotulo="Diâmetro" valor={`Ø ${fmt(num(form.diametroMm), 0)} mm`} mono />
        <Celula rotulo="Causa" valor={form.causa} />
        <Celula rotulo="Profundidade da rede" valor={`${fmt(num(form.profundidadeRedeM))} m`} mono />
        <Celula rotulo="Afastamento do meio-fio" valor={`${fmt(num(form.afastamentoMeioFioM))} m`} mono />
        <Celula rotulo="Registro próximo" valor={form.temRegistro ? "Sim" : "Não"} />
        <Celula rotulo="Ramal / hidrômetro" valor={form.temRamal ? "Sim" : "Não"} />
      </div>

      <TituloSecao>3 · Serviço executado</TituloSecao>
      <div className="grid grid-cols-2 gap-0 md:grid-cols-4 [&>*]:-mt-px [&>*]:-ml-px">
        <div className="border border-[#e6dfd2] bg-[#f8f3ea] px-3 py-2.5">
          <div className="text-[10px] font-normal tracking-[0.12em] text-[#a58a6e] uppercase">Rede substituída</div>
          <div className="mt-1 font-mono text-[19px] leading-none font-normal text-[#6e5a44]">
            {fmt(num(form.trechoM))} m
          </div>
        </div>
        <Celula
          rotulo="Escavação C × L × P"
          valor={`${fmt(num(form.escCompM))} × ${fmt(num(form.escLargM))} × ${fmt(num(form.escProfM))} m`}
          mono
        />
        <Celula rotulo="Volume escavado" valor={`${fmt(volumeEscavacao)} m³`} mono />
        <Celula rotulo="Pavimento" valor={form.pavimento} />
      </div>
      <div className="mt-2 grid gap-2 md:grid-cols-2">
        <div className="border border-[#e6dfd2] px-3 py-2.5">
          <div className="text-[10px] font-normal tracking-[0.12em] text-[#9aa3ad] uppercase">Peças e materiais empregados</div>
          <p className="mt-1 text-[13.5px] leading-snug font-normal text-[#3d4652]">{form.pecas || "—"}</p>
        </div>
        <div className="border border-[#e6dfd2] px-3 py-2.5">
          <div className="text-[10px] font-normal tracking-[0.12em] text-[#9aa3ad] uppercase">Observações</div>
          <p className="mt-1 text-[13.5px] leading-snug font-normal text-[#3d4652]">{form.observacoes || "—"}</p>
        </div>
      </div>

      <TituloSecao>4 · Croqui da correção</TituloSecao>
      <div ref={croquiRef} className="overflow-hidden border border-[#e6dfd2]">
        <Croqui d={croquiData} />
      </div>
      <div className="mt-2.5 border border-[#eee8db] bg-[#fbf8f1] px-3 py-2.5">
        <LegendaCroqui temRegistro={form.temRegistro} temRamal={form.temRamal} />
      </div>

      {/* Assinaturas */}
      <div className="mt-10 grid grid-cols-3 gap-4 text-[12px] sm:gap-8">
        <div>
          <div className="border-t border-[#c9c0ab] pt-2 font-normal">Responsável pela execução</div>
          <div className="font-light text-[#9aa3ad]">{form.responsavel || "Empreiteira"}</div>
        </div>
        <div>
          <div className="border-t border-[#c9c0ab] pt-2 font-normal">Fiscalização</div>
          <div className="font-light text-[#9aa3ad]">Embasa</div>
        </div>
        <div>
          <div className="border-t border-[#c9c0ab] pt-2 font-normal">Data</div>
          <div className="font-mono font-light text-[#9aa3ad]">{dataBr(form.dataServico)}</div>
        </div>
      </div>
    </article>
  );
}
