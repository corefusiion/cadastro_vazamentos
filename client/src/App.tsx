import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Croqui, SimboloPeca, fmt, type CroquiData, type LadoRua } from "./croqui";
import logoEmbasa from "./assets/logo-embasa.jpg";

const FIELDS = actionFields<typeof Actions>();

type Ficha = ApiResponse<typeof api, "listFichas">["fichas"][number];
type Status = Ficha["status"];
type Aba = "ficha" | "dados" | "registros";
type Peca = Ficha["pecasLista"][number];
type Ponto = Ficha["pontos"][number];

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
  zona: string;
  numeroCroqui: string;
  matriculaSS: string;
  numeroSicar: string;
  folhaNumero: string;
  escala: string;
  redesExistentes: string;
  pecasLista: Peca[];
  pontos: Ponto[];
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

// Exemplo editável: dados da folha oficial enviada pela empresa
// (Rua Mons. Gaspar Sadoc, 201, Costa Azul — SICAR 150460).
const EXEMPLO: Form = {
  protocolo: "",
  dataServico: "2026-10-02",
  empreiteira: "NOVA BOLANDEIRA II",
  equipe: "310-A",
  responsavel: "",
  municipio: "Salvador/BA",
  bairro: "Costa Azul",
  logradouro: "Rua Mons. Gaspar Sadoc",
  numeroRef: "201",
  transversal: "",
  tipoRede: "Rede de distribuição",
  material: "PEAD",
  diametroMm: "63",
  causa: "Rompimento da tubulação",
  trechoM: "34",
  escCompM: "34",
  escLargM: "0,60",
  escProfM: "0,60",
  pavimento: "ASFALTO",
  profundidadeRedeM: "0,60",
  afastamentoMeioFioM: "0",
  ladoRua: "norte",
  posicaoPct: 50,
  norte: "N",
  temRegistro: false,
  temRamal: false,
  pecas: "",
  observacoes: "A REDE DE DN 50 PVC ESTA NA VIA.",
  status: "concluida",
  zona: "ZA 41",
  numeroCroqui: "01",
  matriculaSS: "SEM MAT. 1055986122",
  numeroSicar: "150460",
  folhaNumero: "150460.1",
  escala: "SEM ESCALA",
  redesExistentes: "DN50 PVC; DN100 PVC; DN150 VINILFER",
  pecasLista: [
    { tipo: "LUVA", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "SEM REF." },
    { tipo: "LUVA", dn: "110", material: "PVC", pavimento: "ASFALTO", referencia: "" },
    { tipo: "ADAPTADOR", dn: "63/50", material: "PEAD", pavimento: "ASFALTO", referencia: "" },
    { tipo: "REDUÇÃO", dn: "100/85", material: "PVC", pavimento: "ASFALTO", referencia: "" },
    { tipo: "REDUÇÃO", dn: "75/60", material: "PVC", pavimento: "ASFALTO", referencia: "" },
    { tipo: "TUBO", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "" },
    { tipo: "TÊ", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "" },
  ],
  pontos: [
    { numeroPeca: "", pontos: "A-B", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "A1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "B1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "", distancia: "", coordenada: "", prof: "0,60", larg: "0,60", comp: "34,00" },
  ],
};

const STATUS_LABEL: Record<Status, string> = {
  concluida: "Concluída",
  em_andamento: "Em andamento",
  pendente_cadastro: "Pendente de cadastro",
};

const DIAMETROS = [20, 25, 32, 40, 50, 63, 75, 85, 110, 150, 160, 200];
const MATERIAIS = ["PVC", "PEAD", "VINILFER", "PVC-O", "FoFo (ferro fundido)", "Aço", "Cimento amianto", "Outro"];
const MATERIAIS_PECA = ["PVC", "PEAD", "VINILFER", "FoFo", "Aço", "Outro"];
const TIPOS_PECA = ["LUVA", "ADAPTADOR", "REDUÇÃO", "TUBO", "TÊ", "TÊ B", "REGISTRO", "OUTRO"];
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
const PAVIMENTOS = ["ASFALTO", "PARALELEPÍPEDO", "CONCRETO", "PASSEIO", "TERRA", "OUTRO"];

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
    zona: f.zona,
    numeroCroqui: f.numeroCroqui,
    matriculaSS: f.matriculaSS,
    numeroSicar: f.numeroSicar,
    folhaNumero: f.folhaNumero,
    escala: f.escala || "SEM ESCALA",
    redesExistentes: f.redesExistentes,
    pecasLista: f.pecasLista,
    pontos: f.pontos,
  };
}

const inputCls =
  "w-full border border-[var(--border)] bg-white/60 px-3 py-2 text-[15px] font-normal text-[var(--text)] outline-none transition-colors focus:border-[#a9c6dc] dark:bg-white/5";
const inputPequenoCls =
  "w-full min-h-10 border border-[var(--border)] bg-white/60 px-2 py-1.5 text-[13.5px] font-normal text-[var(--text)] outline-none focus:border-[#a9c6dc] dark:bg-white/5";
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

const pecaVazia = (): Peca => ({ tipo: "LUVA", dn: "", material: "PVC", pavimento: "ASFALTO", referencia: "" });
const pontoVazio = (): Ponto => ({
  numeroPeca: "", pontos: "", distancia: "", coordenada: "", prof: "", larg: "", comp: "",
});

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

  const setPeca = (i: number, chave: keyof Peca, valor: string) =>
    setForm((f) => ({
      ...f,
      pecasLista: f.pecasLista.map((p, j) => (j === i ? { ...p, [chave]: valor } : p)),
    }));

  const setPonto = (i: number, chave: keyof Ponto, valor: string) =>
    setForm((f) => ({
      ...f,
      pontos: f.pontos.map((p, j) => (j === i ? { ...p, [chave]: valor } : p)),
    }));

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
    redesExistentes: form.redesExistentes,
    pecasTipos: form.pecasLista.map((p) => p.tipo),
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
        pecas: form.pecasLista
          .map((p) => `${p.tipo} DN${p.dn} ${p.material}`.trim())
          .join("; ")
          .slice(0, 500),
        observacoes: form.observacoes,
        status: form.status,
        zona: form.zona,
        numeroCroqui: form.numeroCroqui,
        matriculaSS: form.matriculaSS,
        numeroSicar: form.numeroSicar,
        folhaNumero: form.folhaNumero,
        escala: form.escala,
        redesExistentes: form.redesExistentes,
        pecasLista: form.pecasLista,
        pontos: form.pontos,
      }),
    onSuccess: ({ ficha }) => {
      setEditingId(ficha.id);
      setEhExemplo(false);
      setErro("");
      setNotice(`Ficha salva — ${ficha.logradouro}${ficha.numeroRef ? `, nº ${ficha.numeroRef}` : ""} (DN${fmt(ficha.diametroMm, 0)} ${ficha.material}, ${fmt(ficha.trechoM)} m substituídos).`);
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
      setErro("Informe o diâmetro da rede nova (mm) para salvar a ficha.");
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
      zona: form.zona,
      escala: form.escala,
      bairro: "",
      logradouro: "",
      numeroRef: "",
      transversal: "",
      numeroCroqui: "",
      matriculaSS: "",
      numeroSicar: "",
      folhaNumero: "",
      pecas: "",
      observacoes: "",
      pecasLista: [pecaVazia()],
      pontos: [
        { ...pontoVazio(), pontos: "A-B" },
        { ...pontoVazio(), pontos: "A1" },
        { ...pontoVazio(), pontos: "B1" },
      ],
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

  const nomeArquivo = (prefixo: string) =>
    `${prefixo}-${(form.numeroSicar || form.protocolo || form.logradouro || "vazamento").replace(/[^\w-]+/g, "-")}`;

  const baixarCroqui = () => {
    const svg = svgAtual();
    if (!svg) return;
    baixar(`${nomeArquivo("croqui")}.svg`, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`, "image/svg+xml");
  };

  const baixarFicha = () => {
    baixar(`${nomeArquivo("folha-cadastro")}.html`, htmlFolhaOficial(form, svgAtual()), "text/html");
    setNotice("Folha baixada em HTML no padrão Embasa — abra o arquivo e imprima ou salve em PDF pelo navegador.");
  };

  const totais = useMemo(() => {
    const metros = fichas.reduce((s, f) => s + f.trechoM, 0);
    const volume = fichas.reduce((s, f) => s + f.escCompM * f.escLargM * f.escProfM, 0);
    const porDiametro = new Map<string, { qtd: number; metros: number }>();
    const porBairro = new Map<string, { qtd: number; metros: number }>();
    for (const f of fichas) {
      const dk = `DN${fmt(f.diametroMm, 0)} · ${f.material}`;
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
    return [f.protocolo, f.logradouro, f.bairro, f.municipio, f.material, f.numeroSicar, f.zona, String(f.diametroMm)]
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
            {editingId ? `Editando ficha salva · ${form.logradouro}` : ehExemplo ? "Exemplo da folha oficial enviada — edite os dados" : "Nova ficha (ainda não salva)"}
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
            Cadastro de rede de água — folha Embasa
          </h1>
          <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed font-light text-[var(--dim)]">
            Preencha os dados do serviço e a folha é gerada com todas as informações
            do modelo da Embasa (Geoprocessamento – UMBO), em apresentação
            redesenhada e elegante: croqui explicativo com redes rotuladas
            DN+material, pontos A/B/A1/B1, legenda de peças e tabelas organizadas.
          </p>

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

          <div className="mt-6 grid grid-cols-3 border-b border-[var(--border)] lg:hidden" role="tablist" aria-label="Seções da ficha">
            {([
              ["ficha", "Folha e croqui"],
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

        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[460px_minmax(0,1fr)]">
          {/* ------- Formulário ------- */}
          <section aria-label="Dados do serviço" className={`${painel("dados")} no-print order-2 min-w-0 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 lg:order-1`}>
            <div className="flex flex-col gap-6">
              <SecaoForm titulo="Dados da folha (cabeçalho)">
                <Campo id="empreiteira" label="Empresa executora" className="col-span-2">
                  <input id="empreiteira" {...FIELDS.saveFicha.empreiteira} className={inputCls} value={form.empreiteira} onChange={(e) => set("empreiteira", e.target.value)} placeholder="Ex.: NOVA BOLANDEIRA II" />
                </Campo>
                <Campo id="equipe" label="Nº equipe">
                  <input id="equipe" {...FIELDS.saveFicha.equipe} className={inputCls} value={form.equipe} onChange={(e) => set("equipe", e.target.value)} placeholder="Ex.: 310-A" />
                </Campo>
                <Campo id="dataServico" label="Data">
                  <input id="dataServico" type="date" className={inputCls} value={form.dataServico} onChange={(e) => set("dataServico", e.target.value)} />
                </Campo>
                <Campo id="zona" label="Zona">
                  <input id="zona" {...FIELDS.saveFicha.zona} className={inputCls} value={form.zona} onChange={(e) => set("zona", e.target.value)} placeholder="Ex.: ZA 41" />
                </Campo>
                <Campo id="numeroCroqui" label="Nº croqui">
                  <input id="numeroCroqui" {...FIELDS.saveFicha.numeroCroqui} className={inputCls} value={form.numeroCroqui} onChange={(e) => set("numeroCroqui", e.target.value)} placeholder="Ex.: 01" />
                </Campo>
                <Campo id="matriculaSS" label="Nº matrícula / Nº SS" className="col-span-2">
                  <input id="matriculaSS" {...FIELDS.saveFicha.matriculaSS} className={inputCls} value={form.matriculaSS} onChange={(e) => set("matriculaSS", e.target.value)} placeholder="Ex.: SEM MAT. 1055986122" />
                </Campo>
                <Campo id="numeroSicar" label="Nº SICAR">
                  <input id="numeroSicar" {...FIELDS.saveFicha.numeroSicar} className={`${inputCls} font-mono`} value={form.numeroSicar} onChange={(e) => set("numeroSicar", e.target.value)} placeholder="Ex.: 150460" />
                </Campo>
                <Campo id="folhaNumero" label="Folha nº">
                  <input id="folhaNumero" {...FIELDS.saveFicha.folhaNumero} className={`${inputCls} font-mono`} value={form.folhaNumero} onChange={(e) => set("folhaNumero", e.target.value)} placeholder="Ex.: 150460.1" />
                </Campo>
                <Campo id="escala" label="Escala">
                  <input id="escala" {...FIELDS.saveFicha.escala} className={inputCls} value={form.escala} onChange={(e) => set("escala", e.target.value)} />
                </Campo>
                <Campo id="status" label="Situação (controle interno)">
                  <select id="status" className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value as Status)}>
                    {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </Campo>
                <Campo id="protocolo" label="Protocolo / OS (interno)">
                  <input id="protocolo" {...FIELDS.saveFicha.protocolo} className={inputCls} value={form.protocolo} onChange={(e) => set("protocolo", e.target.value)} />
                </Campo>
                <Campo id="responsavel" label="Responsável (interno)">
                  <input id="responsavel" {...FIELDS.saveFicha.responsavel} className={inputCls} value={form.responsavel} onChange={(e) => set("responsavel", e.target.value)} />
                </Campo>
              </SecaoForm>

              <SecaoForm titulo="Endereço e localização">
                <Campo id="logradouro" label="Logradouro *" className="col-span-2">
                  <input id="logradouro" {...FIELDS.saveFicha.logradouro} className={inputCls} value={form.logradouro} onChange={(e) => set("logradouro", e.target.value)} placeholder="Rua, avenida…" />
                </Campo>
                <Campo id="numeroRef" label="Nº">
                  <input id="numeroRef" {...FIELDS.saveFicha.numeroRef} className={inputCls} value={form.numeroRef} onChange={(e) => set("numeroRef", e.target.value)} placeholder="Ex.: 201" />
                </Campo>
                <Campo id="bairro" label="Bairro">
                  <input id="bairro" {...FIELDS.saveFicha.bairro} className={inputCls} value={form.bairro} onChange={(e) => set("bairro", e.target.value)} placeholder="Ex.: Costa Azul" />
                </Campo>
                <Campo id="municipio" label="Município">
                  <input id="municipio" {...FIELDS.saveFicha.municipio} className={inputCls} value={form.municipio} onChange={(e) => set("municipio", e.target.value)} />
                </Campo>
                <Campo id="transversal" label="Rua transversal (esquina)">
                  <input id="transversal" {...FIELDS.saveFicha.transversal} className={inputCls} value={form.transversal} onChange={(e) => set("transversal", e.target.value)} />
                </Campo>
                <Campo id="ladoRua" label="Posição da rede nova na via">
                  <select id="ladoRua" className={inputCls} value={form.ladoRua} onChange={(e) => set("ladoRua", e.target.value as LadoRua)}>
                    <option value="norte">Lado norte da via</option>
                    <option value="centro">Eixo da via</option>
                    <option value="sul">Lado sul da via</option>
                  </select>
                </Campo>
                <div>
                  <label htmlFor="posicao" className={labelCls}>
                    Posição da intervenção — <span className="font-mono">{Math.round(form.posicaoPct)}%</span>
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

              <SecaoForm titulo="Rede e serviço">
                <Campo id="tipoRede" label="Tipo de rede" className="col-span-2">
                  <select id="tipoRede" className={inputCls} value={form.tipoRede} onChange={(e) => set("tipoRede", e.target.value)}>
                    {TIPOS_REDE.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Campo>
                <Campo id="material" label="Material da rede nova">
                  <select id="material" className={inputCls} value={form.material} onChange={(e) => set("material", e.target.value)}>
                    {MATERIAIS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </Campo>
                <Campo id="diametroMm" label="DN da rede nova (mm) *">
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
                        DN{d}
                      </button>
                    ))}
                  </div>
                </div>
                <Campo id="redesExistentes" label="Redes existentes no croqui (separadas por ;)" className="col-span-2">
                  <input id="redesExistentes" {...FIELDS.saveFicha.redesExistentes} className={`${inputCls} font-mono text-[13.5px]`} value={form.redesExistentes} onChange={(e) => set("redesExistentes", e.target.value)} placeholder="DN50 PVC; DN100 PVC; DN150 VINILFER" />
                </Campo>
                <Campo id="causa" label="Causa do vazamento" className="col-span-2">
                  <select id="causa" className={inputCls} value={form.causa} onChange={(e) => set("causa", e.target.value)}>
                    {CAUSAS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Campo>
                <Campo id="trechoM" label="Trecho substituído / novo (m)" className="col-span-2">
                  <input id="trechoM" type="text" inputMode="decimal" className={`${inputCls} font-mono text-lg font-semibold`} value={form.trechoM} onChange={(e) => set("trechoM", e.target.value)} placeholder="Ex.: 34" />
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
                <Campo id="profundidade" label="Profundidade da rede (m)">
                  <input id="profundidade" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.profundidadeRedeM} onChange={(e) => set("profundidadeRedeM", e.target.value)} />
                </Campo>
                <Campo id="pavimento" label="Pavimento">
                  <select id="pavimento" className={inputCls} value={form.pavimento} onChange={(e) => set("pavimento", e.target.value)}>
                    <option value="">—</option>
                    {PAVIMENTOS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </Campo>
                <label className="flex min-h-11 items-center gap-2.5 text-sm font-normal">
                  <input type="checkbox" checked={form.temRegistro} onChange={(e) => set("temRegistro", e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                  Registro próximo
                </label>
                <label className="flex min-h-11 items-center gap-2.5 text-sm font-normal">
                  <input type="checkbox" checked={form.temRamal} onChange={(e) => set("temRamal", e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                  Ramal / hidrômetro próximo
                </label>
              </SecaoForm>

              {/* Peças */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Peças (legenda e tabela da folha)
                </legend>
                <div className="clear-both flex flex-col gap-3">
                  {form.pecasLista.map((p, i) => (
                    <div key={i} className="border border-[var(--border)] bg-[var(--surface2)]/50 p-2.5">
                      <div className="flex items-center gap-2">
                        <SimboloPeca tipo={p.tipo} />
                        <select
                          aria-label={`Tipo da peça ${i + 1}`}
                          className={`${inputPequenoCls} flex-1`}
                          value={p.tipo}
                          onChange={(e) => setPeca(i, "tipo", e.target.value)}
                        >
                          {TIPOS_PECA.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <button
                          type="button"
                          aria-label={`Remover peça ${i + 1}`}
                          onClick={() => set("pecasLista", form.pecasLista.filter((_, j) => j !== i))}
                          className="min-h-10 border border-[var(--border)] px-2.5 text-sm text-[var(--dim)]"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className={labelCls}>DN (aceita par, ex.: 110/63)</span>
                          <input {...FIELDS.saveFicha.pecasLista.dn} aria-label={`DN da peça ${i + 1}`} className={`${inputPequenoCls} font-mono`} value={p.dn} onChange={(e) => setPeca(i, "dn", e.target.value)} placeholder="63 ou 110/63" />
                        </label>
                        <label className="block">
                          <span className={labelCls}>Material</span>
                          <select aria-label={`Material da peça ${i + 1}`} className={inputPequenoCls} value={p.material} onChange={(e) => setPeca(i, "material", e.target.value)}>
                            {MATERIAIS_PECA.map((m) => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </label>
                        <label className="block">
                          <span className={labelCls}>Pavimento</span>
                          <select aria-label={`Pavimento da peça ${i + 1}`} className={inputPequenoCls} value={p.pavimento} onChange={(e) => setPeca(i, "pavimento", e.target.value)}>
                            <option value="">—</option>
                            {PAVIMENTOS.map((pv) => <option key={pv} value={pv}>{pv}</option>)}
                          </select>
                        </label>
                        <label className="block">
                          <span className={labelCls}>Referência</span>
                          <input {...FIELDS.saveFicha.pecasLista.referencia} aria-label={`Referência da peça ${i + 1}`} className={inputPequenoCls} value={p.referencia} onChange={(e) => setPeca(i, "referencia", e.target.value)} placeholder="Ex.: SEM REF." />
                        </label>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => set("pecasLista", [...form.pecasLista, pecaVazia()])}
                    className="min-h-11 border border-dashed border-[var(--border)] text-sm font-normal text-[var(--dim)]"
                  >
                    + Adicionar peça
                  </button>
                </div>
              </fieldset>

              {/* Pontos */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Pontos (tabela da folha)
                </legend>
                <div className="clear-both flex flex-col gap-2.5">
                  {form.pontos.map((p, i) => (
                    <div key={i} className="border border-[var(--border)] bg-[var(--surface2)]/50 p-2.5">
                      <div className="grid grid-cols-4 gap-2">
                        {([
                          ["numeroPeca", "Nº peça"],
                          ["pontos", "Pontos"],
                          ["distancia", "Distância"],
                          ["coordenada", "Coordenada"],
                          ["prof", "Prof."],
                          ["larg", "Larg."],
                          ["comp", "Comp."],
                        ] as [keyof Ponto, string][]).map(([chave, rotulo]) => (
                          <label key={chave} className={`block ${chave === "coordenada" ? "col-span-2" : ""}`}>
                            <span className={labelCls}>{rotulo}</span>
                            <input
                              aria-label={`${rotulo} da linha ${i + 1} de pontos`}
                              className={`${inputPequenoCls} font-mono`}
                              value={p[chave]}
                              onChange={(e) => setPonto(i, chave, e.target.value)}
                            />
                          </label>
                        ))}
                        <div className="flex items-end">
                          <button
                            type="button"
                            aria-label={`Remover linha ${i + 1} de pontos`}
                            onClick={() => set("pontos", form.pontos.filter((_, j) => j !== i))}
                            className="min-h-10 w-full border border-[var(--border)] px-2 text-sm text-[var(--dim)]"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => set("pontos", [...form.pontos, pontoVazio()])}
                    className="min-h-11 border border-dashed border-[var(--border)] text-sm font-normal text-[var(--dim)]"
                  >
                    + Adicionar linha de pontos
                  </button>
                </div>
              </fieldset>

              <SecaoForm titulo="Observação (rodapé da folha)">
                <Campo id="observacoes" label="Observação" className="col-span-2">
                  <textarea id="observacoes" {...FIELDS.saveFicha.observacoes} rows={3} className={inputCls} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} placeholder="Ex.: A REDE DE DN 50 PVC ESTA NA VIA." />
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

          {/* ------- Folha oficial ------- */}
          <section aria-label="Folha de cadastro no padrão Embasa" className={`${painel("ficha")} order-1 min-w-0 lg:order-2 lg:sticky lg:top-[68px]`}>
            <div className="no-print mb-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={baixarFicha} className="border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                Baixar folha (HTML p/ imprimir/PDF)
              </button>
              <button type="button" onClick={baixarCroqui} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal">
                Baixar croqui (SVG)
              </button>
              <button type="button" onClick={() => setAba("dados")} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal lg:hidden">
                Editar dados
              </button>
            </div>
            <FolhaOficial form={form} croquiData={croquiData} croquiRef={croquiRef} />
          </section>
        </div>

        {/* ------- Registros e controle ------- */}
        <section aria-label="Registros salvos e controle" className={`${painel("registros")} no-print mt-6 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-lg font-medium text-[var(--text)]">
              Cadastro de correções <span className="font-mono text-sm font-normal text-[var(--dim)]">({fichas.length})</span>
            </h2>
            <input
              aria-label="Buscar fichas por rua, bairro, SICAR, zona ou diâmetro"
              className={`${inputCls} max-w-xs`}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar rua, bairro, SICAR…"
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
                Nenhuma ficha salva ainda. A folha ao lado já vem preenchida com o exemplo
                da Rua Mons. Gaspar Sadoc — ajuste os dados (ou toque em “Nova ficha”)
                e salve para começar o cadastro.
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
                        {f.numeroSicar ? `SICAR ${f.numeroSicar} · ` : ""}{dataBr(f.dataServico)} · DN{fmt(f.diametroMm, 0)} {f.material} · {fmt(f.trechoM)} m substituídos
                      </p>
                    </div>
                    <span className={`border px-2.5 py-1 text-[12px] font-normal ${f.status === "concluida" ? "border-[#cfe2f1] bg-[#eef5fa] text-[#5f7d95] dark:border-[var(--border)] dark:bg-transparent dark:text-[var(--dim)]" : "border-[#e5d3c3] bg-[#faf3ec] text-[#9a7a5c] dark:border-[var(--border)] dark:bg-transparent dark:text-[var(--dim)]"}`}>
                      {STATUS_LABEL[f.status]}
                    </span>
                    <button type="button" onClick={() => abrirFicha(f)} className="border border-[var(--border)] px-3.5 text-sm font-normal">
                      Abrir folha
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
            Sobre a folha e próximos passos (QGIS / cadastro de rede)
          </summary>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--dim)]">
            <p>
              A folha gerada traz todas as informações do modelo oficial da Embasa
              (Geoprocessamento – UMBO), com apresentação redesenhada: A4 retrato,
              croqui explicativo com redes rotuladas DN+material, pontos A/B/A1/B1,
              legenda de peças com símbolos e as tabelas de pontos e peças.
              O cabeçalho já usa o novo logotipo da Embasa enviado.
            </p>
            <p>
              Para a fase seguinte (mapa real da rede e coleta em campo), as bases
              open source levantadas no GitHub são{" "}
              <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/qwat/QWAT" target="_blank" rel="noreferrer">QWAT / TEKSI Water</a>
              {" "}(modelo de dados PostGIS + QGIS),{" "}
              <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/opengisch/QField" target="_blank" rel="noreferrer">QField</a>
              {" "}e{" "}
              <a className="font-normal text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4" href="https://github.com/MerginMaps/mobile" target="_blank" rel="noreferrer">Mergin Maps</a>
              {" "}(coleta em campo). Próximos passos naturais: foto do serviço,
              coordenadas GPS do ponto e mapa da rua a partir do endereço.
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

// ---------------- Ícones de linha (folha) ----------------

const ICONES: Record<string, ReactNode> = {
  empresa: (<><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" /><path d="M14 9h5a1 1 0 0 1 1 1v11" /><path d="M2 21h20" /><path d="M7 8h2M7 12h2M7 16h2M11 8h0M17 13h0M17 17h0" /></>),
  local: (<><path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></>),
  calendario: (<><rect x="3" y="5" width="18" height="16" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  regua: (<><path d="M3 17 17 3l4 4L7 21l-4-4z" /><path d="m8 16 1.5 1.5M11 13l1.5 1.5M14 10l1.5 1.5" /></>),
  equipe: (<><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9" r="2.6" /><path d="M16 15.2c2.3.2 4 1.8 4.5 4.8" /></>),
  zona: (<><rect x="3" y="3" width="8" height="8" /><rect x="13" y="3" width="8" height="8" /><rect x="3" y="13" width="8" height="8" /><rect x="13" y="13" width="8" height="8" /></>),
  croqui: (<><path d="M4 20 20 4" /><circle cx="6" cy="18" r="2.4" /><circle cx="18" cy="6" r="2.4" /><path d="M4 4h6M14 20h6" /></>),
  documento: (<><path d="M6 2h8l5 5v15H6z" /><path d="M14 2v5h5M9 13h7M9 17h7" /></>),
  hash: (<><path d="M9 3 7 21M17 3l-2 18M4 8h17M3 16h17" /></>),
  folha: (<><rect x="5" y="2" width="14" height="20" /><path d="M9 7h6M9 11h6M9 15h4" /></>),
  mapa: (<><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></>),
  pecas: (<><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><circle cx="12" cy="12" r="3.4" /></>),
  observacao: (<><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12.5h5" /></>),
  pontos: (<><circle cx="5" cy="19" r="2.2" /><circle cx="19" cy="5" r="2.2" /><path d="M6.5 17.5 17.5 6.5" strokeDasharray="3 3" /></>),
  lista: (<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h0M3.5 12h0M3.5 18h0" strokeWidth="2.4" /></>),
};

function Icone({ nome, className = "h-4 w-4" }: { nome: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`${className} shrink-0`} aria-hidden="true">
      {ICONES[nome]}
    </svg>
  );
}


// Legenda de blocos como no modelo: DNs simples do mesmo tipo viram par
// (ex.: luvas 63 e 110 -> LUVA 110/63) e o bloco do tê é "TÊ B".
function legendaPecas(pecas: Peca[]): { tipo: string; dn: string }[] {
  const ordem: string[] = [];
  const grupos = new Map<string, string[]>();
  for (const p of pecas) {
    const tipo = p.tipo.trim().toUpperCase() === "TÊ" ? "TÊ B" : p.tipo;
    if (!grupos.has(tipo)) { grupos.set(tipo, []); ordem.push(tipo); }
    grupos.get(tipo)?.push(p.dn.trim());
  }
  const linhas: { tipo: string; dn: string }[] = [];
  for (const tipo of ordem) {
    const dns = grupos.get(tipo) ?? [];
    const pares = dns.filter((d) => d.includes("/"));
    const simples = dns.filter((d) => d && !d.includes("/"));
    for (const par of pares) linhas.push({ tipo, dn: par });
    if (simples.length) {
      const ordenados = [...new Set(simples)].sort((a, b) => num(b) - num(a));
      linhas.push({ tipo, dn: ordenados.join("/") });
    }
    if (!pares.length && !simples.length) linhas.push({ tipo, dn: "" });
  }
  return linhas;
}

// ---------------- Folha redesenhada (A4 retrato) ----------------

function TituloFolha({ icone, children }: { icone: string; children: ReactNode }) {
  return (
    <h3 className="mt-7 mb-3 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-[#5f7d95] uppercase">
      <Icone nome={icone} className="h-[15px] w-[15px] text-[#a9c6dc]" />
      {children}
      <span className="h-px flex-1 bg-[#e3edf5]" aria-hidden="true" />
    </h3>
  );
}

function CelulaFolha({ icone, rotulo, valor, className = "" }: { icone: string; rotulo: string; valor: string; className?: string }) {
  return (
    <div className={`border border-[#e6edf3] px-3 py-2.5 ${className}`}>
      <div className="flex items-center gap-1.5 text-[9.5px] font-medium tracking-[0.16em] text-[#93a5b5] uppercase">
        <Icone nome={icone} className="h-3 w-3 text-[#bcd4e8]" />
        {rotulo}
      </div>
      <div className="mt-1 text-[13.5px] leading-snug font-medium text-[#33424f] uppercase">
        {valor || "—"}
      </div>
    </div>
  );
}

const thCls = "border-b border-[#dbe7f1] bg-[#f2f8fc] px-2 py-2 text-left text-[10px] font-medium tracking-[0.14em] text-[#5f7d95] uppercase";
const tdCls = "border-b border-[#edf2f6] px-2 py-1.5 text-[12.5px] text-[#33424f] uppercase";

function FolhaOficial({
  form,
  croquiData,
  croquiRef,
}: {
  form: Form;
  croquiData: CroquiData;
  croquiRef: RefObject<HTMLDivElement | null>;
}) {
  const endereco = `${form.logradouro}${form.numeroRef ? `, ${form.numeroRef}` : ""}${form.bairro ? ` — ${form.bairro}` : ""}`;
  return (
    <article className="ficha-folha min-w-0 overflow-hidden border border-[#dbe4ec] bg-white p-5 text-[#33424f] shadow-[0_1px_0_#eef2f5] sm:p-8">
      {/* Cabeçalho — espaço do logotipo pronto para o novo logo da Embasa */}
      <div className="flex flex-col items-start gap-x-6 gap-y-4 border-b border-[#dbe7f1] pb-5 sm:flex-row sm:items-center">
        <div className="flex items-center">
          <img src={logoEmbasa} alt="Embasa" className="h-12 w-auto sm:h-14" />
        </div>
        <div className="min-w-0 flex-1 sm:text-right">
          <p className="text-[15px] font-light tracking-[0.18em] sm:text-[20px] sm:tracking-[0.28em] text-[#43586c] uppercase sm:text-[20px]">
            Geoprocessamento — UMBO
          </p>
          <p className="mt-1.5 text-[11px] font-normal tracking-[0.24em] text-[#93a5b5] uppercase sm:text-[12px]">
            Controle de atualização cadastral de rede de água
          </p>
        </div>
      </div>

      <TituloFolha icone="documento">Identificação do cadastro</TituloFolha>
      <div className="grid grid-cols-2 gap-0 md:grid-cols-4 [&>*]:-mt-px [&>*]:-ml-px">
        <CelulaFolha icone="empresa" rotulo="Empresa executora" valor={form.empreiteira} className="col-span-2" />
        <CelulaFolha icone="local" rotulo="Endereço" valor={endereco} className="col-span-2" />
        <CelulaFolha icone="calendario" rotulo="Data" valor={dataBr(form.dataServico)} />
        <CelulaFolha icone="regua" rotulo="Escala" valor={form.escala} />
        <CelulaFolha icone="equipe" rotulo="Nº equipe" valor={form.equipe} />
        <CelulaFolha icone="zona" rotulo="Zona" valor={form.zona} />
        <CelulaFolha icone="croqui" rotulo="Nº croqui" valor={form.numeroCroqui} />
        <CelulaFolha icone="documento" rotulo="Nº matrícula / Nº SS" valor={form.matriculaSS} />
        <CelulaFolha icone="hash" rotulo="Nº SICAR" valor={form.numeroSicar} />
        <CelulaFolha icone="folha" rotulo="Folha nº" valor={form.folhaNumero} />
      </div>

      <TituloFolha icone="mapa">Croqui da intervenção</TituloFolha>
      <div ref={croquiRef} className="overflow-hidden border border-[#e6edf3]">
        <Croqui d={croquiData} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 border border-[#eef3f7] bg-[#fbfcfe] px-3 py-2.5 text-[11px] text-[#6b7c8c]">
        <span className="flex items-center gap-2">
          <svg width="32" height="8" aria-hidden="true"><line x1="1" y1="4" x2="31" y2="4" stroke="#5f7d95" strokeWidth="2.2" /></svg>
          Rede existente (rótulo DN + material)
        </span>
        <span className="flex items-center gap-2">
          <svg width="32" height="8" aria-hidden="true"><line x1="1" y1="4" x2="31" y2="4" stroke="#c25e4e" strokeWidth="3.2" /></svg>
          Trecho novo / substituído — {fmt(num(form.trechoM))} m
        </span>
        <span className="flex items-center gap-2">
          <svg width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="6.5" fill="none" stroke="#c25e4e" strokeWidth="1.6" strokeDasharray="3.5 2.5" /></svg>
          Área da intervenção
        </span>
        <span className="flex items-center gap-2">
          <span className="flex h-[18px] w-[18px] items-center justify-center border border-[#5f7d95] text-[10px] font-semibold text-[#43586c]" style={{ borderRadius: "50%" }}>A</span>
          Pontos A · B · A1 · B1
        </span>
      </div>

      <div className="grid gap-x-6 md:grid-cols-2">
        <div>
          <TituloFolha icone="pecas">Legenda — tipos de peça</TituloFolha>
          <div className="overflow-x-auto border border-[#e6edf3]">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>Bloco</th>
                  <th className={thCls}>Tipo de peça</th>
                  <th className={thCls}>DN</th>
                </tr>
              </thead>
              <tbody>
                {(form.pecasLista.length ? legendaPecas(form.pecasLista) : [{ tipo: "LUVA", dn: "" }]).map((p, i) => (
                  <tr key={i}>
                    <td className={tdCls}><SimboloPeca tipo={p.tipo} tamanho={0.85} /></td>
                    <td className={tdCls}>{p.tipo || "—"}</td>
                    <td className={`${tdCls} font-mono`}>{p.dn || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <TituloFolha icone="observacao">Observação</TituloFolha>
          <div className="flex min-h-[120px] items-center justify-center border border-[#e6edf3] bg-[#fbfcfe] px-5 py-4 text-center">
            <p className="text-[14px] leading-relaxed font-normal tracking-wide text-[#43586c] uppercase">
              {form.observacoes || "—"}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-0 [&>*]:-ml-px">
            <CelulaFolha icone="regua" rotulo="Prof. rede" valor={`${fmt(num(form.profundidadeRedeM))} m`} />
            <CelulaFolha icone="lista" rotulo="Pavimento" valor={form.pavimento} />
            <CelulaFolha icone="croqui" rotulo="Rede nova" valor={`DN${fmt(num(form.diametroMm), 0)} ${form.material}`} />
          </div>
        </div>
      </div>

      <TituloFolha icone="pontos">Pontos</TituloFolha>
      <div className="overflow-x-auto border border-[#e6edf3]">
        <table className="w-full min-w-[480px] border-collapse">
          <thead>
            <tr>
              {["Nº peça", "Pontos", "Distância", "Coordenada", "Prof.", "Larg.", "Comp."].map((h) => (
                <th key={h} className={thCls}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(form.pontos.length ? form.pontos : [pontoVazio()]).map((p, i) => (
              <tr key={i}>
                <td className={`${tdCls} font-mono`}>{p.numeroPeca || " "}</td>
                <td className={`${tdCls} font-medium`}>{p.pontos || " "}</td>
                <td className={`${tdCls} font-mono`}>{p.distancia || " "}</td>
                <td className={`${tdCls} font-mono`}>{p.coordenada || " "}</td>
                <td className={`${tdCls} font-mono`}>{p.prof || " "}</td>
                <td className={`${tdCls} font-mono`}>{p.larg || " "}</td>
                <td className={`${tdCls} font-mono`}>{p.comp || " "}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TituloFolha icone="lista">Peças empregadas</TituloFolha>
      <div className="overflow-x-auto border border-[#e6edf3]">
        <table className="w-full min-w-[460px] border-collapse">
          <thead>
            <tr>
              {["Peças", "Diâmetro", "Material", "Pavimento", "Referência"].map((h) => (
                <th key={h} className={thCls}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(form.pecasLista.length ? form.pecasLista : [pecaVazia()]).map((p, i) => (
              <tr key={i}>
                <td className={tdCls}>
                  <span className="flex items-center gap-2.5">
                    <SimboloPeca tipo={p.tipo} tamanho={0.75} />
                    {p.tipo || "—"}
                  </span>
                </td>
                <td className={`${tdCls} font-mono`}>{p.dn || "—"}</td>
                <td className={tdCls}>{p.material || "—"}</td>
                <td className={tdCls}>{p.pavimento || "—"}</td>
                <td className={tdCls}>{p.referencia || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex flex-wrap justify-between gap-2 border-t border-[#dbe7f1] pt-3 text-[10.5px] tracking-[0.14em] text-[#93a5b5] uppercase">
        <span>Controle de atualização cadastral de rede de água · Geoprocessamento — UMBO</span>
        <span className="font-mono">
          {form.numeroSicar ? `SICAR ${form.numeroSicar} · ` : ""}Folha {form.folhaNumero || "—"} · {form.escala || "SEM ESCALA"}
        </span>
      </div>
    </article>
  );
}

// ---------------- Folha baixável (HTML A4 retrato) ----------------

function simboloSvg(tipo: string): string {
  const t = tipo.trim().toUpperCase();
  const cor = "#5f7d95";
  const abrir = `<svg width="34" height="22" viewBox="0 0 36 24" xmlns="http://www.w3.org/2000/svg">`;
  if (t.startsWith("LUVA"))
    return `${abrir}<path d="M15 3 A9 9 0 1 0 15 21" fill="none" stroke="${cor}" stroke-width="1.8"/><path d="M21 3 A9 9 0 1 1 21 21" fill="none" stroke="${cor}" stroke-width="1.8"/></svg>`;
  if (t.startsWith("ADAPTADOR"))
    return `${abrir}<line x1="1" y1="12" x2="35" y2="12" stroke="${cor}" stroke-width="1.6"/><rect x="12" y="8" width="12" height="8" fill="${cor}"/></svg>`;
  if (t.startsWith("REDU"))
    return `${abrir}<polygon points="8,3 8,21 28,12" fill="none" stroke="${cor}" stroke-width="1.8"/><line x1="1" y1="12" x2="8" y2="12" stroke="${cor}"/><line x1="28" y1="12" x2="35" y2="12" stroke="${cor}"/></svg>`;
  if (t.startsWith("TÊ") || t.startsWith("TE"))
    return `${abrir}<line x1="2" y1="9" x2="34" y2="9" stroke="${cor}" stroke-width="1.8"/><line x1="18" y1="9" x2="18" y2="20" stroke="${cor}" stroke-width="1.8"/><path d="M12 21 A6 4 0 0 1 24 21" fill="none" stroke="${cor}" stroke-width="1.5"/></svg>`;
  return `${abrir}<line x1="1" y1="12" x2="35" y2="12" stroke="${cor}" stroke-width="2"/></svg>`;
}

function htmlFolhaOficial(form: Form, svgCroqui: string): string {
  const e = escaparHtml;
  const endereco = `${form.logradouro}${form.numeroRef ? `, ${form.numeroRef}` : ""}${form.bairro ? ` — ${form.bairro}` : ""}`;
  const celula = (rotulo: string, valor: string, span = 1) =>
    `<div class="cel" style="grid-column:span ${span}"><div class="rot">${e(rotulo)}</div><div class="val">${e(valor || "—")}</div></div>`;
  const tabela = (cabecalhos: string[], linhas: string[][]) =>
    `<table><thead><tr>${cabecalhos.map((h) => `<th>${e(h)}</th>`).join("")}</tr></thead><tbody>${linhas
      .map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  const titulo = (texto: string) => `<h2>${e(texto)}</h2>`;

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>Folha de Cadastro — SICAR ${e(form.numeroSicar || form.logradouro)}</title>
<style>
@page { size: A4 portrait; margin: 12mm; }
* { box-sizing: border-box; }
body { font-family: Arial, Helvetica, sans-serif; color: #33424f; margin: 0 auto; max-width: 186mm; padding: 6mm 0; }
header { display: flex; justify-content: space-between; align-items: center; gap: 24px; border-bottom: 1px solid #dbe7f1; padding-bottom: 14px; }
.logo { font-size: 34px; font-weight: bold; letter-spacing: -1px; color: #3a7ca5; line-height: 1; }
h1 { font-size: 19px; font-weight: 300; letter-spacing: 5px; text-transform: uppercase; color: #43586c; margin: 0; text-align: right; }
.sub { font-size: 11px; letter-spacing: 3px; text-transform: uppercase; color: #93a5b5; margin-top: 6px; text-align: right; }
h2 { font-size: 11px; letter-spacing: 3px; text-transform: uppercase; color: #5f7d95; font-weight: 600; margin: 22px 0 10px; border-bottom: 1px solid #e3edf5; padding-bottom: 6px; }
.grade { display: grid; grid-template-columns: repeat(4, 1fr); }
.cel { border: 1px solid #e6edf3; margin: -0.5px; padding: 8px 10px; }
.rot { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: #93a5b5; }
.val { font-size: 13px; font-weight: 600; text-transform: uppercase; margin-top: 3px; }
.croqui { border: 1px solid #e6edf3; }
.croqui svg { width: 100%; height: auto; display: block; }
.legenda-croqui { font-size: 11px; color: #6b7c8c; border: 1px solid #eef3f7; background: #fbfcfe; padding: 8px 12px; margin-top: 8px; }
.duas { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
table { width: 100%; border-collapse: collapse; border: 1px solid #e6edf3; }
th { background: #f2f8fc; color: #5f7d95; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; text-align: left; padding: 7px 8px; border-bottom: 1px solid #dbe7f1; }
td { font-size: 12.5px; text-transform: uppercase; padding: 6px 8px; border-bottom: 1px solid #edf2f6; vertical-align: middle; }
.obs { border: 1px solid #e6edf3; background: #fbfcfe; min-height: 110px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 16px; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; color: #43586c; }
footer { display: flex; justify-content: space-between; gap: 12px; border-top: 1px solid #dbe7f1; margin-top: 26px; padding-top: 10px; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #93a5b5; }
@media print { body { padding: 0; max-width: none; } }
</style></head><body>
<header>
  <div><div class="logo">embasa</div>
  <svg viewBox="0 0 150 14" width="132" height="12"><path d="M2 10 C 30 2, 55 14, 82 7 S 128 2, 148 8" fill="none" stroke="#a9c6dc" stroke-width="3" stroke-linecap="round"/></svg></div>
  <div><h1>Geoprocessamento — UMBO</h1><div class="sub">Controle de atualização cadastral de rede de água</div></div>
</header>
${titulo("Identificação do cadastro")}
<div class="grade">
${celula("Empresa executora", form.empreiteira, 2)}
${celula("Endereço", endereco, 2)}
${celula("Data", dataBr(form.dataServico))}
${celula("Escala", form.escala)}
${celula("Nº equipe", form.equipe)}
${celula("Zona", form.zona)}
${celula("Nº croqui", form.numeroCroqui)}
${celula("Nº matrícula / Nº SS", form.matriculaSS)}
${celula("Nº SICAR", form.numeroSicar)}
${celula("Folha nº", form.folhaNumero)}
</div>
${titulo("Croqui da intervenção")}
<div class="croqui">${svgCroqui}</div>
<div class="legenda-croqui">Rede existente rotulada DN + material · trecho novo/substituído em destaque (${fmt(num(form.trechoM))} m) · círculo tracejado = área da intervenção · pontos A, B, A1, B1 identificados no desenho.</div>
<div class="duas">
<div>${titulo("Legenda — tipos de peça")}
${tabela(["Bloco", "Tipo de peça", "DN"], legendaPecas(form.pecasLista).map((p) => [simboloSvg(p.tipo), e(p.tipo), e(p.dn)]))}
</div>
<div>${titulo("Observação")}
<div class="obs">${e(form.observacoes || "—")}</div>
</div>
</div>
${titulo("Pontos")}
${tabela(
    ["Nº peça", "Pontos", "Distância", "Coordenada", "Prof.", "Larg.", "Comp."],
    form.pontos.map((p) => [e(p.numeroPeca), e(p.pontos), e(p.distancia), e(p.coordenada), e(p.prof), e(p.larg), e(p.comp)]),
  )}
${titulo("Peças empregadas")}
${tabela(
    ["Peças", "Diâmetro", "Material", "Pavimento", "Referência"],
    form.pecasLista.map((p) => [`${simboloSvg(p.tipo)} ${e(p.tipo)}`, e(p.dn), e(p.material), e(p.pavimento), e(p.referencia)]),
  )}
<footer><span>Controle de atualização cadastral de rede de água · Geoprocessamento — UMBO</span><span>${form.numeroSicar ? `SICAR ${e(form.numeroSicar)} · ` : ""}Folha ${e(form.folhaNumero || "—")} · ${e(form.escala || "SEM ESCALA")}</span></footer>
</body></html>`;
}
