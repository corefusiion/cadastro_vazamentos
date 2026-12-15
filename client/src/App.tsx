import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { MapViewer } from "@hatch/space-sdk/map";
import { Croqui, SimboloPeca, fmt, type CroquiData, type LadoRua } from "./croqui";
import {
  entornoParaUtm,
  fmtCoord,
  latLonParaUtm,
  parseEntorno,
  trechoRede,
  utmParaLatLon,
  type Entorno,
  type GeoFonte,
} from "./geo";
import { gerarDxf, nomeArquivoDxf, validarDxf, type FichaDxf } from "./dxf";
import {
  interpretarTabela,
  linhaLoteVazia,
  validarLinhaLote,
  type LinhaLote,
} from "./lote";
import { baixarBlob, gerarZip, type ArquivoZip } from "./zip";
import { Dashboard } from "./dashboard";
import { caixaSimbolo, caminhoSvgSimbolo, simboloDaPeca } from "./simbolos";
import { gerarDemandasSimulacao } from "./simulacao";
import {
  alertasDaFicha,
  analisarReincidencia,
  aplicarArrastoEdicao,
  edicaoTemAjuste,
  edicaoVazia,
  historicoDoLogradouro,
  parseBaseImportada,
  pontoBaseParaUtm,
  type BaseImportada,
  type EdicaoCroqui,
  type FotoIntervencao,
} from "./melhorias";
import {
  comprimirFoto,
  dataHoraBr,
  dataHoraLocalDe,
  lerExif,
  urlParaBytes,
  urlParaDataUrl,
} from "./fotos";
import { importarDxfBase, LIMITE_DXF_MB } from "./dxfImport";
import { dadosRelatorioMensal, graficoLinhasSvg, htmlRelatorioMensal } from "./relatorio";
import logoEmbasa from "./assets/logo-embasa.jpg";

const FIELDS = actionFields<typeof Actions>();

type Ficha = ApiResponse<typeof api, "listFichas">["fichas"][number];
type Status = Ficha["status"];
type Aba = "dashboard" | "ficha" | "dados" | "lote" | "registros" | "mapa" | "relatorio";
type Peca = Ficha["pecasLista"][number];
type Ponto = Ficha["pontos"][number];

interface Form {
  protocolo: string;
  ordemServico: string;
  referencia: string;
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
  tipoServico: string;
  tipoServicoOutro: string;
  obsAdministrativo: string;
  simulacao: boolean;
  amarracaoMeioFioM: string;
  amarracaoPontoFixo: string;
  amarracaoDistanciaM: string;
  responsavelObra: string;
  responsavelFuncao: string;
  geoFonte: GeoFonte;
  geoLat: string;
  geoLon: string;
  utmE: string;
  utmN: string;
  entorno: Entorno | null;
  fotos: FotoIntervencao[];
  edicaoCroqui: EdicaoCroqui | null;
  baseImportada: BaseImportada | null;
}

const TIPOS_SERVICO = [
  "Correção de vazamento",
  "Extensão de rede",
  "Substituição de rede",
  "Ligação nova",
  "Remanejamento de rede",
  "Instalação de registro/válvula",
  "Outro",
];

const tipoEfetivo = (form: Form): string =>
  form.tipoServico === "Outro"
    ? form.tipoServicoOutro.trim() || "Outro"
    : form.tipoServico;

// Perímetro oficial da área de atendimento da unidade (Salvador/Lauro de
// Freitas): estrutura pronta para sobrepor ao Mapa da unidade assim que o
// arquivo for disponibilizado (GeoJSON, ou KML convertido para GeoJSON).
const PERIMETRO_UNIDADE_GEOJSON: unknown = null;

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
  ordemServico: "",
  referencia: "",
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
    { tipo: "LUVA", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "SEM REF.", prof: "" },
    { tipo: "LUVA", dn: "110", material: "PVC", pavimento: "ASFALTO", referencia: "", prof: "" },
    { tipo: "ADAPTADOR", dn: "63/50", material: "PEAD", pavimento: "ASFALTO", referencia: "", prof: "" },
    { tipo: "REDUÇÃO", dn: "100/85", material: "PVC", pavimento: "ASFALTO", referencia: "", prof: "" },
    { tipo: "REDUÇÃO", dn: "75/60", material: "PVC", pavimento: "ASFALTO", referencia: "", prof: "" },
    { tipo: "TUBO", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "", prof: "" },
    { tipo: "TÊ", dn: "63", material: "PEAD", pavimento: "ASFALTO", referencia: "", prof: "" },
  ],
  pontos: [
    { numeroPeca: "", pontos: "A-B", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "A1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "B1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
    { numeroPeca: "", pontos: "", distancia: "", coordenada: "", prof: "0,60", larg: "0,60", comp: "34,00" },
  ],
  tipoServico: "Correção de vazamento",
  tipoServicoOutro: "",
  obsAdministrativo: "",
  simulacao: false,
  amarracaoMeioFioM: "",
  amarracaoPontoFixo: "",
  amarracaoDistanciaM: "",
  responsavelObra: "",
  responsavelFuncao: "",
  geoFonte: "",
  geoLat: "",
  geoLon: "",
  utmE: "",
  utmN: "",
  entorno: null,
  fotos: [],
  edicaoCroqui: null,
  baseImportada: null,
};

const STATUS_LABEL: Record<Status, string> = {
  concluida: "Concluída",
  em_andamento: "Em andamento",
  pendente_cadastro: "Pendente de cadastro",
};

const DIAMETROS = [20, 25, 32, 40, 50, 63, 75, 85, 110, 150, 160, 200];
const MATERIAIS = ["PVC", "PEAD", "VINILFER", "PVC-O", "FoFo (ferro fundido)", "Aço", "Cimento amianto", "Outro"];
const MATERIAIS_PECA = ["PVC", "PEAD", "VINILFER", "FoFo", "Aço", "Outro"];
const TIPOS_PECA = [
  "LUVA", "ADAPTADOR", "REDUÇÃO", "TUBO", "TÊ", "TÊ B", "REGISTRO",
  "VÁLVULA", "HIDRANTE", "CAP", "CRUZETA", "CURVA 90", "CURVA 45",
  "CURVA 22", "DESCARGA", "FERRULE", "OUTRO",
];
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
    ordemServico: f.ordemServico,
    referencia: f.referencia,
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
    tipoServico: TIPOS_SERVICO.includes(f.tipoServico) ? f.tipoServico : "Outro",
    tipoServicoOutro: TIPOS_SERVICO.includes(f.tipoServico) ? "" : f.tipoServico,
    obsAdministrativo: f.obsAdministrativo,
    simulacao: f.simulacao,
    amarracaoMeioFioM: f.amarracaoMeioFioM ? s(f.amarracaoMeioFioM) : "",
    amarracaoPontoFixo: f.amarracaoPontoFixo,
    amarracaoDistanciaM: f.amarracaoDistanciaM ? s(f.amarracaoDistanciaM) : "",
    responsavelObra: f.responsavelObra,
    responsavelFuncao: f.responsavelFuncao,
    geoFonte: (f.geoFonte === "endereco" || f.geoFonte === "informada" || f.geoFonte === "simulacao" ? f.geoFonte : "") as GeoFonte,
    geoLat: f.geoLat ? String(f.geoLat) : "",
    geoLon: f.geoLon ? String(f.geoLon) : "",
    utmE: f.utmE ? String(Math.round(f.utmE * 100) / 100).replace(".", ",") : "",
    utmN: f.utmN ? String(Math.round(f.utmN * 100) / 100).replace(".", ",") : "",
    entorno: parseEntorno(f.entornoJson),
    fotos: f.fotos,
    edicaoCroqui: f.edicaoCroqui,
    baseImportada: parseBaseImportada(f.baseImportadaJson),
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

const pecaVazia = (): Peca => ({ tipo: "LUVA", dn: "", material: "PVC", pavimento: "ASFALTO", referencia: "", prof: "" });
const pontoVazio = (): Ponto => ({
  numeroPeca: "", pontos: "", distancia: "", coordenada: "", prof: "", larg: "", comp: "",
});

export function App() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(EXEMPLO);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [ehExemplo, setEhExemplo] = useState(true);
  const [aba, setAba] = useState<Aba>("dashboard");
  const [busca, setBusca] = useState("");
  const [notice, setNotice] = useState("");
  const [erro, setErro] = useState("");
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number | null>(null);
  const [geoModo, setGeoModo] = useState<"endereco" | "informada">("endereco");
  const [geoMsg, setGeoMsg] = useState("");
  const [geoCarregando, setGeoCarregando] = useState("");
  const [expandidoId, setExpandidoId] = useState<number | null>(null);
  const [ordenacaoData, setOrdenacaoData] = useState<"desc" | "asc">("desc");
  const [mapaTipo, setMapaTipo] = useState("");
  const [mapaBairro, setMapaBairro] = useState("");
  const [mapaInicio, setMapaInicio] = useState("");
  const [mapaFim, setMapaFim] = useState("");
  const [mapaSelecionadoId, setMapaSelecionadoId] = useState<number | null>(null);
  const [mapaIndisponivel, setMapaIndisponivel] = useState(false);
  const [editorAtivo, setEditorAtivo] = useState(false);
  const [msgFoto, setMsgFoto] = useState("");
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [msgBase, setMsgBase] = useState("");
  const [soPendencias, setSoPendencias] = useState(false);
  const [relatorioMes, setRelatorioMes] = useState(() => hoje().slice(0, 7));
  const [relatorioSimulacao, setRelatorioSimulacao] = useState(false);
  const croquiRef = useRef<HTMLDivElement>(null);
  const geoCacheCliente = useRef(new Map<string, unknown>());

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
    entorno: form.entorno,
    edicao: form.edicaoCroqui,
    baseImportada: form.baseImportada,
    editorAtivo,
    onEditarElemento: (elemento, dxM, dyM, indicePeca) => {
      setForm((f) => ({
        ...f,
        edicaoCroqui: aplicarArrastoEdicao(f.edicaoCroqui, elemento, dxM, dyM, indicePeca ?? -1),
      }));
      setNotice("");
    },
    onMoverPosicaoPct: (deltaPct) => {
      setForm((f) => ({
        ...f,
        posicaoPct: Math.min(100, Math.max(0, f.posicaoPct + deltaPct)),
      }));
    },
    centroUtm:
      num(form.utmE) > 0 && num(form.utmN) > 0
        ? [num(form.utmE), num(form.utmN)]
        : null,
    onMoverPonto: (dxM: number, dyM: number) => {
      setForm((f) => {
        const e = num(f.utmE) + dxM;
        const n = num(f.utmN) + dyM;
        const { lat, lon } = utmParaLatLon(e, n);
        return {
          ...f,
          utmE: String(Math.round(e * 100) / 100).replace(".", ","),
          utmN: String(Math.round(n * 100) / 100).replace(".", ","),
          geoLat: lat.toFixed(7),
          geoLon: lon.toFixed(7),
        };
      });
    },
  };
  const volumeEscavacao = num(form.escCompM) * num(form.escLargM) * num(form.escProfM);

  const salvar = useMutation({
    mutationFn: () =>
      api.saveFicha({
        id: editingId,
        protocolo: form.protocolo,
        ordemServico: form.ordemServico,
        referencia: form.referencia,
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
        tipoServico: tipoEfetivo(form),
        obsAdministrativo: form.obsAdministrativo,
        simulacao: form.simulacao,
        amarracaoMeioFioM: num(form.amarracaoMeioFioM),
        amarracaoPontoFixo: form.amarracaoPontoFixo,
        amarracaoDistanciaM: num(form.amarracaoDistanciaM),
        responsavelObra: form.responsavelObra,
        responsavelFuncao: form.responsavelFuncao,
        geoFonte: form.geoFonte,
        geoLat: num(form.geoLat),
        geoLon: num(form.geoLon),
        utmE: num(form.utmE),
        utmN: num(form.utmN),
        entornoJson: form.entorno ? JSON.stringify(form.entorno) : "",
        fotos: form.fotos.map(({ url: _url, ...foto }) => foto),
        edicaoCroqui: edicaoTemAjuste(form.edicaoCroqui) ? form.edicaoCroqui : null,
        baseImportadaJson: form.baseImportada ? JSON.stringify(form.baseImportada) : "",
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
      ordemServico: "",
      referencia: "",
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
      tipoServico: "Correção de vazamento",
      tipoServicoOutro: "",
      obsAdministrativo: "",
      simulacao: false,
      amarracaoMeioFioM: "",
      amarracaoPontoFixo: "",
      amarracaoDistanciaM: "",
      responsavelObra: "",
      responsavelFuncao: "",
      geoFonte: "",
      geoLat: "",
      geoLon: "",
      utmE: "",
      utmN: "",
      entorno: null,
      fotos: [],
      edicaoCroqui: null,
      baseImportada: null,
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

  const svgAtual = (): string => {
    const svg = croquiRef.current?.querySelector("svg");
    if (!svg) return "";
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[role="button"]').forEach((el) => el.remove());
    return clone.outerHTML;
  };

  const fotosDataUrl = async (fotos: FotoIntervencao[]): Promise<Map<string, string>> => {
    const mapa = new Map<string, string>();
    for (const foto of fotos) {
      if (!foto.url) continue;
      try {
        mapa.set(foto.blobKey, await urlParaDataUrl(foto.url));
      } catch {
        // mantém a URL original na folha
      }
    }
    return mapa;
  };

  const nomeArquivo = (prefixo: string) =>
    `${prefixo}-${(form.numeroSicar || form.ordemServico || form.protocolo || form.logradouro || "vazamento").replace(/[^\w-]+/g, "-")}`;

  const baixarCroqui = () => {
    const svg = svgAtual();
    if (!svg) return;
    baixar(`${nomeArquivo("croqui")}.svg`, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`, "image/svg+xml");
  };

  const baixarFicha = async () => {
    const dataUrls = await fotosDataUrl(form.fotos);
    baixar(`${nomeArquivo("folha-cadastro")}.html`, htmlFolhaOficial(form, svgAtual(), dataUrls), "text/html");
    setNotice("Folha baixada em HTML no padrão Embasa — abra o arquivo e imprima ou salve em PDF pelo navegador.");
  };

  const fichaDxfAtual = (): FichaDxf => ({
    ordemServico: form.ordemServico,
    referencia: form.referencia,
    amarracaoMeioFioM: num(form.amarracaoMeioFioM),
    amarracaoPontoFixo: form.amarracaoPontoFixo,
    amarracaoDistanciaM: num(form.amarracaoDistanciaM),
    responsavelObra: form.responsavelObra,
    responsavelFuncao: form.responsavelFuncao,
    empreiteira: form.empreiteira,
    equipe: form.equipe,
    dataServico: form.dataServico,
    zona: form.zona,
    numeroCroqui: form.numeroCroqui,
    matriculaSS: form.matriculaSS,
    numeroSicar: form.numeroSicar,
    folhaNumero: form.folhaNumero,
    escala: form.escala,
    logradouro: form.logradouro,
    numeroRef: form.numeroRef,
    bairro: form.bairro,
    municipio: form.municipio,
    transversal: form.transversal,
    tipoServico: tipoEfetivo(form),
    material: form.material,
    diametroMm: num(form.diametroMm),
    trechoM: num(form.trechoM),
    escCompM: num(form.escCompM),
    escLargM: num(form.escLargM),
    escProfM: num(form.escProfM),
    pavimento: form.pavimento,
    profundidadeRedeM: num(form.profundidadeRedeM),
    ladoRua: form.ladoRua,
    temRegistro: form.temRegistro,
    temRamal: form.temRamal,
    redesExistentes: form.redesExistentes,
    observacoes: form.observacoes,
    obsAdministrativo: form.obsAdministrativo,
    pecasLista: form.pecasLista,
    pontos: form.pontos,
    geoFonte: form.geoFonte,
    geoLat: num(form.geoLat),
    geoLon: num(form.geoLon),
    utmE: num(form.utmE),
    utmN: num(form.utmN),
    entorno: form.entorno,
    edicao: form.edicaoCroqui,
    baseImportada: form.baseImportada,
    fotosQtd: form.fotos.length,
  });

  const exportarDxf = () => {
    const ficha = fichaDxfAtual();
    const dxf = gerarDxf(ficha);
    const validacao = validarDxf(dxf);
    if (!validacao.ok) {
      setErro(`O DXF gerado não passou na validação: ${validacao.erros.join(" ")}`);
      return;
    }
    const nome = nomeArquivoDxf(ficha);
    baixar(nome, dxf, "application/dxf");
    setErro("");
    setNotice(
      `DXF exportado (${nome}) no padrão Embasa — layers, blocos com MATCHKEY/NUMERO e ` +
        (ficha.utmE > 0
          ? `coordenadas UTM reais (E ${fmtCoord(ficha.utmE)} · N ${fmtCoord(ficha.utmN)}). `
          : "coordenadas locais em metros (sem georreferenciamento). ") +
        "Abra no AutoCAD e salve como DWG.",
    );
  };

  // ---------- Georreferenciamento ----------
  const aplicarCoordenadas = (lat: number, lon: number, fonte: GeoFonte) => {
    const { e, n } = latLonParaUtm(lat, lon);
    setForm((f) => ({
      ...f,
      geoFonte: fonte,
      geoLat: lat.toFixed(7),
      geoLon: lon.toFixed(7),
      utmE: String(Math.round(e * 100) / 100).replace(".", ","),
      utmN: String(Math.round(n * 100) / 100).replace(".", ","),
    }));
    return { e, n };
  };

  const buscarEntornoPara = async (lat: number, lon: number): Promise<boolean> => {
    const chave = `entorno:${lat.toFixed(5)},${lon.toFixed(5)}`;
    const emCache = geoCacheCliente.current.get(chave) as Entorno | undefined;
    if (emCache) {
      setForm((f) => ({ ...f, entorno: emCache }));
      return true;
    }
    setGeoCarregando("Buscando vias e edificações do entorno (OpenStreetMap)…");
    try {
      const r = await api.buscarEntorno({ lat, lon, raioM: 120 });
      if (r.ok && r.vias.length > 0) {
        const entorno = entornoParaUtm({ vias: r.vias, edificacoes: r.edificacoes });
        geoCacheCliente.current.set(chave, entorno);
        setForm((f) => ({ ...f, entorno }));
        return true;
      }
      setForm((f) => ({ ...f, entorno: null }));
      setGeoMsg(
        r.ok
          ? "Coordenadas aplicadas, mas nenhuma via foi encontrada no entorno — croqui esquemático nas coordenadas informadas."
          : `${r.erro} Coordenadas mantidas; croqui esquemático.`,
      );
      return false;
    } catch {
      setForm((f) => ({ ...f, entorno: null }));
      setGeoMsg("Falha ao buscar o entorno real. Coordenadas mantidas; croqui esquemático.");
      return false;
    } finally {
      setGeoCarregando("");
    }
  };

  const buscarPeloEndereco = async () => {
    if (!form.logradouro.trim()) {
      setGeoMsg("Informe o logradouro (na seção Endereço) para buscar pelo endereço.");
      return;
    }
    setGeoMsg("");
    setGeoCarregando("Buscando o endereço no OpenStreetMap…");
    try {
      const chave = `geo:${form.logradouro}|${form.numeroRef}|${form.bairro}|${form.municipio}`.toLowerCase();
      let resultado = geoCacheCliente.current.get(chave) as
        | { lat: number; lon: number; displayName: string }
        | undefined;
      if (!resultado) {
        const r = await api.geocodificarEndereco({
          logradouro: form.logradouro,
          numeroRef: form.numeroRef,
          bairro: form.bairro,
          municipio: form.municipio || "Salvador/BA",
        });
        if (!r.ok) {
          setGeoMsg(r.erro);
          return;
        }
        resultado = { lat: r.lat, lon: r.lon, displayName: r.displayName };
        geoCacheCliente.current.set(chave, resultado);
      }
      const { e, n } = aplicarCoordenadas(resultado.lat, resultado.lon, "endereco");
      const entornoOk = await buscarEntornoPara(resultado.lat, resultado.lon);
      if (entornoOk) {
        setGeoMsg(
          `Endereço localizado: ${resultado.displayName} — UTM E ${fmtCoord(e)} · N ${fmtCoord(n)} (SIRGAS2000 24S). ` +
            "Ajuste o ponto arrastando o marcador no croqui ou editando E/N.",
        );
      }
    } catch {
      setGeoMsg("Falha na busca pelo endereço. O croqui esquemático continua disponível.");
    } finally {
      setGeoCarregando("");
    }
  };

  const aplicarCoordenadasInformadas = async () => {
    const e = num(form.utmE);
    const n = num(form.utmN);
    const lat = num(form.geoLat);
    const lon = num(form.geoLon);
    let latFinal = 0;
    let lonFinal = 0;
    if (e > 0 && n > 0) {
      if (e < 100000 || e > 900000 || n < 6000000 || n > 10100000) {
        setGeoMsg("Coordenadas UTM fora da faixa esperada (E entre 100.000 e 900.000; N entre 6.000.000 e 10.100.000). Confira os valores.");
        return;
      }
      const convertido = utmParaLatLon(e, n);
      latFinal = convertido.lat;
      lonFinal = convertido.lon;
    } else if (lat !== 0 && lon !== 0) {
      if (lat < -35 || lat > 6 || lon < -75 || lon > -30) {
        setGeoMsg("Latitude/longitude fora do Brasil. Confira os valores (ex.: lat -12,9957 · lon -38,4456).");
        return;
      }
      latFinal = lat;
      lonFinal = lon;
    } else {
      setGeoMsg("Informe UTM E/N ou latitude/longitude (a coordenada pode vir da matrícula no sistema da Embasa).");
      return;
    }
    setGeoMsg("");
    const utm = aplicarCoordenadas(latFinal, lonFinal, "informada");
    const entornoOk = await buscarEntornoPara(latFinal, lonFinal);
    if (entornoOk) {
      setGeoMsg(
        `Coordenadas aplicadas: UTM E ${fmtCoord(utm.e)} · N ${fmtCoord(utm.n)} (SIRGAS2000 24S), com entorno real. ` +
          "Ajuste o ponto arrastando o marcador no croqui ou editando E/N.",
      );
    }
  };

  const limparGeorreferenciamento = () => {
    setForm((f) => ({ ...f, geoFonte: "", geoLat: "", geoLon: "", utmE: "", utmN: "", entorno: null }));
    setGeoMsg("Georreferenciamento removido — croqui esquemático em coordenadas locais.");
  };


  // ---------- Downloads a partir de uma ficha salva (lote/relatório) ----------
  const fichaDxfDaFicha = (f: Ficha): FichaDxf => ({
    ordemServico: f.ordemServico,
    referencia: f.referencia,
    amarracaoMeioFioM: f.amarracaoMeioFioM,
    amarracaoPontoFixo: f.amarracaoPontoFixo,
    amarracaoDistanciaM: f.amarracaoDistanciaM,
    responsavelObra: f.responsavelObra,
    responsavelFuncao: f.responsavelFuncao,
    empreiteira: f.empreiteira,
    equipe: f.equipe,
    dataServico: f.dataServico,
    zona: f.zona,
    numeroCroqui: f.numeroCroqui,
    matriculaSS: f.matriculaSS,
    numeroSicar: f.numeroSicar,
    folhaNumero: f.folhaNumero,
    escala: f.escala,
    logradouro: f.logradouro,
    numeroRef: f.numeroRef,
    bairro: f.bairro,
    municipio: f.municipio,
    transversal: f.transversal,
    tipoServico: f.tipoServico,
    material: f.material,
    diametroMm: f.diametroMm,
    trechoM: f.trechoM,
    escCompM: f.escCompM,
    escLargM: f.escLargM,
    escProfM: f.escProfM,
    pavimento: f.pavimento,
    profundidadeRedeM: f.profundidadeRedeM,
    ladoRua: f.ladoRua,
    temRegistro: f.temRegistro,
    temRamal: f.temRamal,
    redesExistentes: f.redesExistentes,
    observacoes: f.observacoes,
    obsAdministrativo: f.obsAdministrativo,
    pecasLista: f.pecasLista,
    pontos: f.pontos,
    geoFonte: (f.geoFonte === "endereco" || f.geoFonte === "informada" || f.geoFonte === "simulacao" ? f.geoFonte : "") as GeoFonte,
    geoLat: f.geoLat,
    geoLon: f.geoLon,
    utmE: f.utmE,
    utmN: f.utmN,
    entorno: parseEntorno(f.entornoJson),
    edicao: f.edicaoCroqui,
    baseImportada: parseBaseImportada(f.baseImportadaJson),
    fotosQtd: f.fotos.length,
  });

  const nomeBaseFicha = (f: Ficha): string => {
    const dxf = nomeArquivoDxf(fichaDxfDaFicha(f)).replace(/\.dxf$/i, "");
    if (!dxf.startsWith("croqui-")) return dxf;
    const base = [f.ordemServico ? `OS-${f.ordemServico}` : "", f.logradouro, f.numeroRef, f.bairro]
      .filter(Boolean)
      .join("-")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-");
    return base || dxf;
  };

  const svgDaFicha = (f: Ficha): string =>
    renderToStaticMarkup(
      <Croqui
        d={{
          logradouro: f.logradouro,
          numeroRef: f.numeroRef,
          transversal: f.transversal,
          material: f.material,
          diametroMm: f.diametroMm,
          trechoM: f.trechoM,
          escCompM: f.escCompM,
          escLargM: f.escLargM,
          afastamentoMeioFioM: f.afastamentoMeioFioM,
          ladoRua: f.ladoRua,
          posicaoPct: f.posicaoPct,
          norte: f.norte,
          temRegistro: f.temRegistro,
          temRamal: f.temRamal,
          redesExistentes: f.redesExistentes,
          pecasTipos: f.pecasLista.map((p) => p.tipo),
          entorno: parseEntorno(f.entornoJson),
          edicao: f.edicaoCroqui,
          baseImportada: parseBaseImportada(f.baseImportadaJson),
          centroUtm: f.utmE > 0 && f.utmN > 0 ? [f.utmE, f.utmN] : null,
        }}
      />,
    );

  const baixarFolhaDaFicha = async (f: Ficha) => {
    const dataUrls = await fotosDataUrl(f.fotos);
    baixar(
      `${nomeBaseFicha(f)}-folha.html`,
      htmlFolhaOficial(formDaFicha(f), svgDaFicha(f), dataUrls),
      "text/html",
    );
  };

  const baixarDxfDaFicha = (f: Ficha) => {
    const dxf = gerarDxf(fichaDxfDaFicha(f));
    const validacao = validarDxf(dxf);
    if (!validacao.ok) {
      setErro(`O DXF de ${f.logradouro} não passou na validação: ${validacao.erros.join(" ")}`);
      return;
    }
    baixar(`${nomeBaseFicha(f)}.dxf`, dxf, "application/dxf");
  };

  // ---------- Geração em lote ----------
  interface PadroesLote {
    empreiteira: string;
    municipio: string;
    equipe: string;
    data: string;
    servico: string;
    material: string;
    diametroMm: string;
    trechoM: string;
    pavimento: string;
    profundidadeM: string;
    zona: string;
    redesExistentes: string;
  }
  type EstadoLinhaLote = "pendente" | "gerando" | "ok" | "atencao" | "erro";
  interface ResultadoLinhaLote {
    estado: EstadoLinhaLote;
    detalhe: string;
    ficha: Ficha | null;
  }
  const [textoColado, setTextoColado] = useState("");
  const [linhasLote, setLinhasLote] = useState<LinhaLote[]>([]);
  const [resultadosLote, setResultadosLote] = useState<ResultadoLinhaLote[]>([]);
  const [msgLote, setMsgLote] = useState("");
  const [gerandoLote, setGerandoLote] = useState(false);
  const [progressoLote, setProgressoLote] = useState("");
  const cancelarLoteRef = useRef(false);
  const [padroesLote, setPadroesLote] = useState<PadroesLote>({
    empreiteira: EXEMPLO.empreiteira,
    municipio: "Salvador/BA",
    equipe: EXEMPLO.equipe,
    data: hoje(),
    servico: "Correção de vazamento",
    material: "PEAD",
    diametroMm: "63",
    trechoM: "6",
    pavimento: "ASFALTO",
    profundidadeM: "0,60",
    zona: "",
    redesExistentes: "",
  });
  const setPadraoLote = <K extends keyof PadroesLote>(chave: K, valor: PadroesLote[K]) =>
    setPadroesLote((p) => ({ ...p, [chave]: valor }));

  const osExistentes = useMemo(
    () => new Set(fichas.map((f) => f.ordemServico.trim().toLowerCase()).filter(Boolean)),
    [fichas],
  );
  const osDoLote = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const l of linhasLote) {
      const os = l.ordemServico.trim().toLowerCase();
      if (os) mapa.set(os, (mapa.get(os) ?? 0) + 1);
    }
    return mapa;
  }, [linhasLote]);

  const adicionarLinhasLote = (novas: LinhaLote[], descricao: string) => {
    if (novas.length === 0) {
      setMsgLote("Nenhuma linha reconhecida. Cole a tabela com as colunas: ordem de serviço, logradouro, número, bairro, referência, serviço executado (e, se tiver, matrícula, equipe, data, observação).");
      return;
    }
    setLinhasLote((atuais) => [...atuais, ...novas].slice(0, 100));
    setResultadosLote((atuais) => [
      ...atuais,
      ...novas.map(() => ({ estado: "pendente" as EstadoLinhaLote, detalhe: "", ficha: null })),
    ].slice(0, 100));
    setMsgLote(`${descricao} Confira a prévia abaixo, ajuste o que precisar e toque em “Gerar lote”.`);
  };

  const interpretarColado = () => {
    const { linhas, descricao } = interpretarTabela(textoColado);
    adicionarLinhasLote(linhas, descricao);
    if (linhas.length > 0) setTextoColado("");
  };

  const lerArquivoLote = async (arquivo: File) => {
    const texto = await arquivo.text();
    const { linhas, descricao } = interpretarTabela(texto);
    adicionarLinhasLote(linhas, `Arquivo ${arquivo.name}: ${descricao}`);
  };

  const setLinhaLote = (i: number, chave: keyof LinhaLote, valor: string) => {
    setLinhasLote((atuais) => atuais.map((l, j) => (j === i ? { ...l, [chave]: valor } : l)));
    setResultadosLote((atuais) =>
      atuais.map((r, j) => (j === i && r.estado !== "gerando" ? { estado: "pendente", detalhe: "", ficha: null } : r)),
    );
  };

  const removerLinhaLote = (i: number) => {
    setLinhasLote((atuais) => atuais.filter((_, j) => j !== i));
    setResultadosLote((atuais) => atuais.filter((_, j) => j !== i));
  };

  const usarDadosDaFichaNosPadroes = () => {
    setPadroesLote({
      empreiteira: form.empreiteira,
      municipio: form.municipio || "Salvador/BA",
      equipe: form.equipe,
      data: form.dataServico || hoje(),
      servico: tipoEfetivo(form),
      material: form.material,
      diametroMm: form.diametroMm,
      trechoM: form.trechoM,
      pavimento: form.pavimento || "ASFALTO",
      profundidadeM: form.profundidadeRedeM,
      zona: form.zona,
      redesExistentes: form.redesExistentes,
    });
    setMsgLote("Padrões do lote copiados da ficha atual (empresa, equipe, DN/material, trecho…).");
  };

  const gerarLote = async () => {
    const validas = linhasLote
      .map((linha, i) => ({ linha, i }))
      .filter(({ linha }) => linha.logradouro.trim() !== "");
    if (validas.length === 0) {
      setMsgLote("Nenhuma linha válida para gerar: informe pelo menos o logradouro de cada demanda.");
      return;
    }
    if (num(padroesLote.diametroMm) <= 0) {
      setMsgLote("Informe o DN padrão da rede nova (mm) nos padrões do lote antes de gerar.");
      return;
    }
    cancelarLoteRef.current = false;
    setGerandoLote(true);
    setMsgLote("");
    let ok = 0;
    let atencao = 0;
    let erros = 0;
    const atualizarResultado = (i: number, r: ResultadoLinhaLote) =>
      setResultadosLote((atuais) => atuais.map((atual, j) => (j === i ? r : atual)));

    for (let k = 0; k < validas.length; k++) {
      if (cancelarLoteRef.current) {
        setProgressoLote(`Geração interrompida em ${k}/${validas.length} — as fichas já geradas estão salvas.`);
        break;
      }
      const { linha, i } = validas[k] as { linha: LinhaLote; i: number };
      const rotulo = linha.ordemServico ? `OS ${linha.ordemServico}` : linha.logradouro;
      setProgressoLote(
        `Gerando ${k + 1}/${validas.length} — ${rotulo} · ${linha.logradouro}${linha.numero ? `, nº ${linha.numero}` : ""} (buscando endereço e entorno real…)`,
      );
      atualizarResultado(i, { estado: "gerando", detalhe: "Buscando endereço e entorno real…", ficha: null });
      try {
        const notas: string[] = [];
        let lat = 0;
        let lon = 0;
        let utmE = 0;
        let utmN = 0;
        let entorno: Entorno | null = null;
        const geo = await api.geocodificarEndereco({
          logradouro: linha.logradouro,
          numeroRef: linha.numero,
          bairro: linha.bairro,
          municipio: padroesLote.municipio || "Salvador/BA",
        });
        if (geo.ok) {
          lat = geo.lat;
          lon = geo.lon;
          const utm = latLonParaUtm(lat, lon);
          utmE = utm.e;
          utmN = utm.n;
          try {
            const entornoResp = await api.buscarEntorno({ lat, lon, raioM: 120 });
            if (entornoResp.ok && entornoResp.vias.length > 0) {
              entorno = entornoParaUtm({ vias: entornoResp.vias, edificacoes: entornoResp.edificacoes });
            } else {
              notas.push("endereço localizado, mas o entorno real não veio — croqui esquemático nas coordenadas");
            }
          } catch {
            notas.push("endereço localizado, mas a busca do entorno falhou — croqui esquemático nas coordenadas");
          }
        } else {
          notas.push(
            "endereço não encontrado no OpenStreetMap — ficha salva sem georreferenciamento (croqui esquemático); confira logradouro/bairro e georreferencie depois na ficha",
          );
        }

        const dn = num(padroesLote.diametroMm);
        const trecho = num(padroesLote.trechoM);
        const servico = linha.servico.trim() || padroesLote.servico;
        const pecasLista: Peca[] = [
          { tipo: "LUVA", dn: String(dn), material: padroesLote.material, pavimento: padroesLote.pavimento, referencia: linha.referencia, prof: "" },
          { tipo: "LUVA", dn: String(dn), material: padroesLote.material, pavimento: padroesLote.pavimento, referencia: "", prof: "" },
          { tipo: "TUBO", dn: String(dn), material: padroesLote.material, pavimento: padroesLote.pavimento, referencia: "", prof: "" },
        ];
        const { ficha } = await api.saveFicha({
          id: null,
          protocolo: "",
          ordemServico: linha.ordemServico,
          referencia: linha.referencia,
          dataServico: linha.data || padroesLote.data,
          empreiteira: padroesLote.empreiteira,
          equipe: linha.equipe || padroesLote.equipe,
          responsavel: "",
          municipio: padroesLote.municipio,
          bairro: linha.bairro,
          logradouro: linha.logradouro,
          numeroRef: linha.numero,
          transversal: "",
          tipoRede: "Rede de distribuição",
          material: padroesLote.material,
          diametroMm: dn,
          causa: servico.toLowerCase().includes("vazamento") ? "Rompimento da tubulação" : "",
          trechoM: trecho,
          escCompM: trecho,
          escLargM: 0.6,
          escProfM: 0.6,
          pavimento: padroesLote.pavimento,
          profundidadeRedeM: num(padroesLote.profundidadeM),
          afastamentoMeioFioM: 0,
          ladoRua: "norte",
          posicaoPct: 50,
          norte: "N",
          temRegistro: false,
          temRamal: false,
          pecas: pecasLista.map((p) => `${p.tipo} DN${p.dn} ${p.material}`).join("; "),
          observacoes: "",
          status: "concluida",
          zona: padroesLote.zona,
          numeroCroqui: "",
          matriculaSS: linha.matricula,
          numeroSicar: "",
          folhaNumero: "",
          escala: "SEM ESCALA",
          redesExistentes: padroesLote.redesExistentes,
          pecasLista,
          pontos: [
            { numeroPeca: "", pontos: "A-B", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            { numeroPeca: "", pontos: "A1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            { numeroPeca: "", pontos: "B1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            {
              numeroPeca: "", pontos: "", distancia: "", coordenada: "",
              prof: "0,60", larg: "0,60",
              comp: trecho ? String(trecho).replace(".", ",") : "",
            },
          ],
          tipoServico: servico.slice(0, 120),
          obsAdministrativo: linha.observacao,
          simulacao: false,
          amarracaoMeioFioM: 0,
          amarracaoPontoFixo: "",
          amarracaoDistanciaM: 0,
          responsavelObra: "",
          responsavelFuncao: "",
          geoFonte: lat !== 0 ? "endereco" : "",
          geoLat: lat,
          geoLon: lon,
          utmE,
          utmN,
          entornoJson: entorno ? JSON.stringify(entorno) : "",
        });
        if (notas.length > 0) {
          atencao += 1;
          atualizarResultado(i, { estado: "atencao", detalhe: notas.join("; ") + ".", ficha });
        } else {
          ok += 1;
          atualizarResultado(i, {
            estado: "ok",
            detalhe: `Georreferenciada (UTM E ${fmtCoord(utmE)} · N ${fmtCoord(utmN)}) com entorno real — croqui na via real, folha e DXF prontos.`,
            ficha,
          });
        }
      } catch (e) {
        erros += 1;
        atualizarResultado(i, {
          estado: "erro",
          detalhe: `Não gerou: ${e instanceof Error ? e.message : "erro inesperado"}. Corrija a linha e gere de novo — o restante do lote não é afetado.`,
          ficha: null,
        });
      }
      // Pausa curta entre demandas (respeito ao Overpass; o Nominatim já é
      // espaçado no servidor).
      if (k + 1 < validas.length && !cancelarLoteRef.current) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    setGerandoLote(false);
    void queryClient.invalidateQueries({ queryKey: ["fichas"] });
    if (!cancelarLoteRef.current) {
      setProgressoLote(
        `Lote concluído: ${ok} gerada(s) certinha(s)${atencao ? `, ${atencao} com atenção (ver relatório)` : ""}${erros ? `, ${erros} com erro` : ""}. ` +
          "Todas estão em Cadastros executados e as georreferenciadas já aparecem no Mapa da unidade.",
      );
    }
  };

  const fichasDoLote = resultadosLote
    .map((r) => r.ficha)
    .filter((f): f is Ficha => f !== null);

  const baixarZipDoLote = async () => {
    if (fichasDoLote.length === 0) return;
    const arquivos: ArquivoZip[] = [];
    const usados = new Map<string, number>();
    const nomeUnico = (nome: string): string => {
      const qtd = usados.get(nome) ?? 0;
      usados.set(nome, qtd + 1);
      if (qtd === 0) return nome;
      const ponto = nome.lastIndexOf(".");
      return ponto > 0 ? `${nome.slice(0, ponto)}-${qtd + 1}${nome.slice(ponto)}` : `${nome}-${qtd + 1}`;
    };
    const relatorio: string[] = [
      "RELATÓRIO DE GERAÇÃO EM LOTE — CADASTRO DE REDE DE ÁGUA (EMBASA)",
      `Gerado em ${new Date().toLocaleString("pt-BR")}`,
      "",
    ];
    linhasLote.forEach((linha, i) => {
      const r = resultadosLote[i];
      const rotulo = `${linha.ordemServico ? `OS ${linha.ordemServico}` : "(sem OS)"} · ${linha.logradouro}${linha.numero ? `, nº ${linha.numero}` : ""}${linha.bairro ? ` — ${linha.bairro}` : ""} · ${linha.servico || padroesLote.servico}`;
      if (!r || r.estado === "pendente") relatorio.push(`[não gerada] ${rotulo}`);
      else if (r.estado === "ok") relatorio.push(`[ok] ${rotulo} — ${r.detalhe}`);
      else if (r.estado === "atencao") relatorio.push(`[atenção] ${rotulo} — ${r.detalhe}`);
      else if (r.estado === "erro") relatorio.push(`[erro] ${rotulo} — ${r.detalhe}`);
      else relatorio.push(`[gerando] ${rotulo}`);
    });
    // O relatório entra por último (para registrar fotos que falharem).
    for (const f of fichasDoLote) {
      const base = nomeBaseFicha(f);
      const dataUrls = await fotosDataUrl(f.fotos);
      arquivos.push({
        nome: nomeUnico(`${base}-folha.html`),
        conteudo: htmlFolhaOficial(formDaFicha(f), svgDaFicha(f), dataUrls),
      });
      const dxf = gerarDxf(fichaDxfDaFicha(f));
      if (validarDxf(dxf).ok) {
        arquivos.push({ nome: nomeUnico(`${base}.dxf`), conteudo: dxf });
      }
      for (let i = 0; i < f.fotos.length; i++) {
        const foto = f.fotos[i] as FotoIntervencao;
        if (!foto.url) continue;
        try {
          const bytes = await urlParaBytes(foto.url);
          arquivos.push({
            nome: nomeUnico(`${base}-foto-${i + 1}.jpg`),
            conteudo: bytes,
          });
        } catch {
          relatorio.push(`[foto não incluída] ${base} foto ${i + 1} — falha ao baixar do armazenamento.`);
        }
      }
    }
    arquivos.unshift({ nome: "relatorio-do-lote.txt", conteudo: relatorio.join("\n") + "\n" });
    const carimbo = hoje().replace(/-/g, "");
    baixarBlob(`lote-cadastros-${carimbo}.zip`, gerarZip(arquivos));
    setMsgLote(
      `ZIP baixado com ${arquivos.length} arquivo(s): relatório do lote + folha A4 (HTML p/ imprimir/PDF), DXF no padrão Embasa e fotos da intervenção de cada ficha gerada.`,
    );
  };


  // ---------- Modo de simulação/teste (50 croquis fictícios) ----------
  const [simulando, setSimulando] = useState(false);
  const [msgSimulacao, setMsgSimulacao] = useState("");
  const fichasSimulacao = fichas.filter((f) => f.simulacao);

  const gerarSimulacao = async () => {
    if (fichasSimulacao.length > 0) {
      setMsgSimulacao(
        `Já há ${fichasSimulacao.length} registro(s) de simulação. Limpe a simulação antes de gerar outra, para não duplicar.`,
      );
      return;
    }
    setSimulando(true);
    setMsgSimulacao("Gerando 50 croquis de simulação…");
    try {
      const demandas = gerarDemandasSimulacao(hoje(), 50);
      for (let i = 0; i < demandas.length; i++) {
        const d = demandas[i] as (typeof demandas)[number];
        const utm = latLonParaUtm(d.lat, d.lon);
        const pecasLista: Peca[] = d.pecasTipos.map((tipo) => ({
          tipo,
          dn: String(d.diametroMm),
          material: d.material,
          pavimento: d.pavimento,
          referencia: "",
          prof: "",
        }));
        await api.saveFicha({
          id: null,
          protocolo: "",
          ordemServico: d.ordemServico,
          referencia: d.referencia,
          dataServico: d.dataServico,
          empreiteira: form.empreiteira || EXEMPLO.empreiteira,
          equipe: d.equipe,
          responsavel: "",
          municipio: d.municipio,
          bairro: d.bairro,
          logradouro: d.logradouro,
          numeroRef: d.numeroRef,
          transversal: "",
          tipoRede: "Rede de distribuição",
          material: d.material,
          diametroMm: d.diametroMm,
          causa: d.tipoServico === "Correção de vazamento" ? "Rompimento da tubulação" : "",
          trechoM: d.trechoM,
          escCompM: d.trechoM,
          escLargM: 0.6,
          escProfM: 0.6,
          pavimento: d.pavimento,
          profundidadeRedeM: 0.6,
          afastamentoMeioFioM: 0,
          ladoRua: "norte",
          posicaoPct: 50,
          norte: "N",
          temRegistro: d.pecasTipos.includes("REGISTRO"),
          temRamal: d.tipoServico === "Ligação nova",
          pecas: pecasLista.map((p) => `${p.tipo} DN${p.dn} ${p.material}`).join("; "),
          observacoes: "",
          status: "concluida",
          zona: d.zona,
          numeroCroqui: "",
          matriculaSS: d.matriculaSS,
          numeroSicar: "",
          folhaNumero: "",
          escala: "SEM ESCALA",
          redesExistentes: "DN50 PVC; DN100 PVC",
          pecasLista,
          pontos: [
            { numeroPeca: "", pontos: "A-B", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            { numeroPeca: "", pontos: "A1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            { numeroPeca: "", pontos: "B1", distancia: "", coordenada: "", prof: "", larg: "", comp: "" },
            {
              numeroPeca: "", pontos: "", distancia: "", coordenada: "",
              prof: "0,60", larg: "0,60", comp: String(d.trechoM).replace(".", ","),
            },
          ],
          tipoServico: d.tipoServico,
          obsAdministrativo:
            "Registro de SIMULAÇÃO para validação visual do sistema — dados fictícios, não é cadastro real.",
          simulacao: true,
          amarracaoMeioFioM: 0,
          amarracaoPontoFixo: "",
          amarracaoDistanciaM: 0,
          responsavelObra: "",
          responsavelFuncao: "",
          geoFonte: "simulacao",
          geoLat: d.lat,
          geoLon: d.lon,
          utmE: utm.e,
          utmN: utm.n,
          entornoJson: "",
        });
        if ((i + 1) % 10 === 0) setMsgSimulacao(`Gerando simulação… ${i + 1}/50`);
      }
      await queryClient.invalidateQueries({ queryKey: ["fichas"] });
      setMsgSimulacao(
        "Simulação ativa: 50 croquis fictícios gerados (Salvador e Lauro de Freitas, últimos ~60 dias). " +
          "Dashboard, Cadastros executados e Mapa da unidade já refletem os registros de teste, marcados como SIMULAÇÃO.",
      );
    } catch (e) {
      setMsgSimulacao(
        `Falha ao gerar a simulação: ${e instanceof Error ? e.message : "erro inesperado"}. Os registros já criados podem ser removidos em “Limpar simulação”.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["fichas"] });
    } finally {
      setSimulando(false);
    }
  };

  const limparSimulacao = async () => {
    if (fichasSimulacao.length === 0) return;
    setSimulando(true);
    setMsgSimulacao(`Removendo ${fichasSimulacao.length} registro(s) de simulação…`);
    try {
      for (const f of fichasSimulacao) {
        await api.deleteFicha({ id: f.id });
      }
      await queryClient.invalidateQueries({ queryKey: ["fichas"] });
      setMsgSimulacao("Simulação removida. Os cadastros reais não foram tocados.");
    } catch (e) {
      setMsgSimulacao(
        `Falha ao limpar a simulação: ${e instanceof Error ? e.message : "erro inesperado"}.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["fichas"] });
    } finally {
      setSimulando(false);
    }
  };

  // ---------- Foto da intervenção (2) ----------
  const anexarFotos = async (arquivos: FileList | null) => {
    if (!arquivos || arquivos.length === 0) return;
    const lista = Array.from(arquivos);
    if (form.fotos.length + lista.length > 12) {
      setMsgFoto("Máximo de 12 fotos por ficha. Remova alguma antes de anexar mais.");
      return;
    }
    setEnviandoFoto(true);
    setMsgFoto(`Processando ${lista.length} foto(s): comprimindo e lendo data/GPS do EXIF…`);
    const novas: FotoIntervencao[] = [];
    const falhas: string[] = [];
    for (const arquivo of lista) {
      try {
        const [exif, comprimida] = await Promise.all([lerExif(arquivo), comprimirFoto(arquivo)]);
        const envio = await api.uploadFoto({
          dataBase64: comprimida.dataBase64,
          mimeType: comprimida.mimeType,
        });
        novas.push({
          id: crypto.randomUUID(),
          blobKey: envio.blobKey,
          url: envio.url,
          legenda: "",
          dataHora: exif.dataHora || dataHoraLocalDe(new Date(arquivo.lastModified || Date.now())),
          lat: exif.lat,
          lon: exif.lon,
          largura: comprimida.largura,
          altura: comprimida.altura,
          tamanhoKb: comprimida.tamanhoKb,
        });
      } catch (e) {
        falhas.push(`${arquivo.name}: ${e instanceof Error ? e.message : "falha ao processar"}`);
      }
    }
    if (novas.length) {
      setForm((f) => ({ ...f, fotos: [...f.fotos, ...novas].slice(0, 12) }));
    }
    setEnviandoFoto(false);
    setMsgFoto(
      [
        novas.length
          ? `${novas.length} foto(s) anexada(s) e comprimida(s) (${novas.map((f) => `${fmt(f.tamanhoKb, 0)} KB`).join(", ")}). ` +
            (novas.some((f) => f.lat !== 0)
              ? "GPS lido do EXIF de pelo menos uma foto."
              : "Sem GPS no EXIF — informe as coordenadas ou capture o GPS do aparelho em cada foto, se quiser.") +
            " Salve a ficha para gravar as fotos no cadastro."
          : "",
        ...falhas,
      ]
        .filter(Boolean)
        .join(" "),
    );
  };

  const setFoto = (id: string, patch: Partial<FotoIntervencao>) =>
    setForm((f) => ({
      ...f,
      fotos: f.fotos.map((foto) => (foto.id === id ? { ...foto, ...patch } : foto)),
    }));

  const capturarGpsFoto = (id: string) => {
    if (!navigator.geolocation) {
      setMsgFoto("Este aparelho/navegador não oferece GPS para a página. Informe latitude/longitude manualmente.");
      return;
    }
    setMsgFoto("Capturando GPS do aparelho…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFoto(id, {
          lat: Math.round(pos.coords.latitude * 1e7) / 1e7,
          lon: Math.round(pos.coords.longitude * 1e7) / 1e7,
        });
        setMsgFoto("GPS do aparelho aplicado à foto. Salve a ficha para gravar.");
      },
      () => setMsgFoto("Não foi possível capturar o GPS (permissão negada ou sinal fraco). Informe manualmente se precisar."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  // ---------- Importar base da Embasa (6) ----------
  const importarBase = async (arquivo: File | null) => {
    if (!arquivo) return;
    if (arquivo.size > LIMITE_DXF_MB * 1024 * 1024) {
      setMsgBase(
        `Arquivo com ${(arquivo.size / 1024 / 1024).toFixed(1)} MB — acima do limite de ${LIMITE_DXF_MB} MB. ` +
          "Recorte só o entorno da intervenção no AutoCAD (apague o restante da base), exporte o DXF de novo e importe.",
      );
      return;
    }
    setMsgBase("Lendo o DXF da base…");
    try {
      const conteudo = await arquivo.text();
      const { base, aviso } = importarDxfBase(arquivo.name, conteudo);
      setForm((f) => ({ ...f, baseImportada: base }));
      setMsgBase(`${aviso} Salve a ficha para gravar a camada no cadastro.`);
    } catch (e) {
      setMsgBase(e instanceof Error ? e.message : "Falha ao importar o DXF da base.");
    }
  };

  // ---------- Alertas (8) e histórico (9) da ficha em edição ----------
  const alertasForm = alertasDaFicha(
    {
      ordemServico: form.ordemServico,
      matriculaSS: form.matriculaSS,
      tipoServico: tipoEfetivo(form),
      material: form.material,
      diametroMm: num(form.diametroMm),
      trechoM: num(form.trechoM),
      dataServico: form.dataServico,
      redesExistentes: form.redesExistentes,
      utmE: num(form.utmE),
      utmN: num(form.utmN),
      fotos: form.fotos,
      simulacao: form.simulacao,
    },
    hoje(),
  );
  const historicoForm = useMemo(
    () => historicoDoLogradouro(fichas, form.logradouro, editingId),
    [fichas, form.logradouro, editingId],
  );

  const totais = useMemo(() => {
    const metros = fichas.reduce((s, f) => s + f.trechoM, 0);
    const volume = fichas.reduce((s, f) => s + f.escCompM * f.escLargM * f.escProfM, 0);
    const porDiametro = new Map<string, { qtd: number; metros: number }>();
    const porBairro = new Map<string, { qtd: number; metros: number }>();
    const porServico = new Map<string, { qtd: number; metros: number }>();
    for (const f of fichas) {
      const dk = `DN${fmt(f.diametroMm, 0)} · ${f.material}`;
      const d = porDiametro.get(dk) ?? { qtd: 0, metros: 0 };
      d.qtd += 1; d.metros += f.trechoM; porDiametro.set(dk, d);
      const bk = f.bairro || "(sem bairro)";
      const b = porBairro.get(bk) ?? { qtd: 0, metros: 0 };
      b.qtd += 1; b.metros += f.trechoM; porBairro.set(bk, b);
      const sk = f.tipoServico || "Correção de vazamento";
      const s = porServico.get(sk) ?? { qtd: 0, metros: 0 };
      s.qtd += 1; s.metros += f.trechoM; porServico.set(sk, s);
    }
    const ordenar = (m: Map<string, { qtd: number; metros: number }>) =>
      [...m.entries()].sort((a, b) => b[1].metros - a[1].metros);
    return {
      metros,
      volume,
      porDiametro: ordenar(porDiametro),
      porBairro: ordenar(porBairro),
      porServico: ordenar(porServico),
    };
  }, [fichas]);

  const fichasFiltradas = fichas
    .filter((f) => !soPendencias || alertasDaFicha(f, hoje()).length > 0)
    .filter((f) => {
      const q = busca.trim().toLowerCase();
      if (!q) return true;
      return [
        f.protocolo, f.ordemServico, f.referencia, f.logradouro, f.numeroRef, f.bairro, f.municipio, f.material,
        f.numeroSicar, f.zona, f.matriculaSS, f.tipoServico, f.equipe, String(f.diametroMm),
      ]
        .join(" ").toLowerCase().includes(q);
    })
    .sort((a, b) =>
      ordenacaoData === "desc"
        ? b.dataServico.localeCompare(a.dataServico) || b.id - a.id
        : a.dataServico.localeCompare(b.dataServico) || a.id - b.id,
    );

  // ---------- Mapa da unidade ----------
  const fichasGeo = fichas.filter((f) => f.utmE > 0 && f.utmN > 0 && f.geoLat !== 0);
  const fichasSemGeo = fichas.filter((f) => !(f.utmE > 0 && f.utmN > 0 && f.geoLat !== 0));
  const mapaFiltradas = fichasGeo.filter((f) => {
    if (mapaTipo && f.tipoServico !== mapaTipo) return false;
    if (mapaBairro && f.bairro !== mapaBairro) return false;
    if (mapaInicio && f.dataServico < mapaInicio) return false;
    if (mapaFim && f.dataServico > mapaFim) return false;
    return true;
  });
  const mapaSelecionada = fichas.find((f) => f.id === mapaSelecionadoId) ?? null;
  const tiposNoMapa = [...new Set(fichas.map((f) => f.tipoServico).filter(Boolean))].sort();
  const bairrosNoMapa = [...new Set(fichas.map((f) => f.bairro).filter(Boolean))].sort();
  const overlaysMapa = useMemo(() => {
    const features = mapaFiltradas
      .filter((f) => f.trechoM > 0)
      .map((f) => {
        const trecho = trechoRede(parseEntorno(f.entornoJson), [f.utmE, f.utmN], f.trechoM, f.ladoRua);
        return {
          type: "Feature",
          properties: { id: f.id },
          geometry: {
            type: "LineString",
            coordinates: trecho.caminho.map(([e, n]) => {
              const { lat, lon } = utmParaLatLon(e, n);
              return [lon, lat];
            }),
          },
        };
      });
    const overlays: unknown[] = [
      {
        id: "trechos-executados",
        data: { type: "FeatureCollection", features },
        layers: [
          {
            id: "trechos-executados-linha",
            type: "line",
            source: "trechos-executados",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#5f7d95", "line-width": 3, "line-opacity": 0.8 },
          },
        ],
      },
    ];
    // Camada da base importada (DXF) da ficha selecionada no mapa.
    const selecionadaBase = mapaSelecionadoId
      ? fichas.find((f) => f.id === mapaSelecionadoId)
      : null;
    const baseMapa = selecionadaBase
      ? parseBaseImportada(selecionadaBase.baseImportadaJson)
      : null;
    if (baseMapa && selecionadaBase) {
      const featuresBase = baseMapa.entidades
        .filter((e) => e.tipo === "linha" || e.tipo === "polilinha")
        .map((e) => ({
          type: "Feature",
          properties: { layer: e.layer },
          geometry: {
            type: "LineString",
            coordinates: e.pontos.map((pt) => {
              const [ee, nn] = pontoBaseParaUtm(baseMapa, pt, [selecionadaBase.utmE, selecionadaBase.utmN]);
              const { lat, lon } = utmParaLatLon(ee, nn);
              return [lon, lat];
            }),
          },
        }));
      if (featuresBase.length) {
        overlays.push({
          id: "base-importada",
          data: { type: "FeatureCollection", features: featuresBase },
          layers: [
            {
              id: "base-importada-linha",
              type: "line",
              source: "base-importada",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": "#9db3a8",
                "line-width": 1.6,
                "line-opacity": 0.9,
                "line-dasharray": [3, 2],
              },
            },
          ],
        });
      }
    }
    // Perímetro oficial da área de atendimento: quando o arquivo
    // (GeoJSON/KML convertido) for disponibilizado, basta preencher
    // PERIMETRO_UNIDADE_GEOJSON para sobrepor ao mapa base.
    if (PERIMETRO_UNIDADE_GEOJSON) {
      overlays.push({
        id: "perimetro-unidade",
        data: PERIMETRO_UNIDADE_GEOJSON,
        layers: [
          {
            id: "perimetro-unidade-preenchimento",
            type: "fill",
            source: "perimetro-unidade",
            paint: { "fill-color": "#cfe2f1", "fill-opacity": 0.18 },
          },
          {
            id: "perimetro-unidade-linha",
            type: "line",
            source: "perimetro-unidade",
            paint: { "line-color": "#5f7d95", "line-width": 1.6, "line-dasharray": [3, 2] },
          },
        ],
      });
    }
    return overlays;
  }, [mapaFiltradas, mapaSelecionadoId, fichas]);

  const relatorio = dadosRelatorioMensal(fichas, relatorioMes, relatorioSimulacao, hoje());
  const relatorioEmpresa =
    relatorio.fichas.find((f) => f.empreiteira)?.empreiteira ?? form.empreiteira;

  const painel = (qual: Aba) => (aba === qual ? "block" : "hidden");
  const mostrarFichaDados = aba === "ficha" || aba === "dados";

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

          <div className="mt-6 grid grid-cols-4 border-b border-[var(--border)] sm:grid-cols-7" role="tablist" aria-label="Guias do sistema">
            {([
              ["dashboard", "Dashboard"],
              ["ficha", "Folha e croqui"],
              ["dados", "Dados"],
              ["lote", "Gerar em lote"],
              ["registros", `Cadastros executados (${fichas.length})`],
              ["mapa", "Mapa da unidade"],
              ["relatorio", "Relatório mensal"],
            ] as [Aba, string][]).map(([qual, rotulo]) => (
              <button
                key={qual}
                type="button"
                role="tab"
                aria-selected={aba === qual || (qual === "ficha" && aba === "dados")}
                onClick={() => setAba(qual)}
                className={`-mb-px min-h-11 border-b px-1 text-[12.5px] leading-tight sm:text-[13.5px] ${aba === qual || (qual === "ficha" && aba === "dados") ? "border-[#a9c6dc] font-medium text-[var(--text)]" : "border-transparent font-normal text-[var(--dim)]"}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        {/* ------- Dashboard (tela inicial) ------- */}
        <section aria-label="Dashboard de produção" className={`${painel("dashboard")} no-print mt-4`}>
          <Dashboard
            fichas={fichas}
            carregando={fichasQuery.isPending}
            qtdSimulacao={fichasSimulacao.length}
            simulando={simulando}
            msgSimulacao={msgSimulacao}
            onSimular={() => void gerarSimulacao()}
            onLimparSimulacao={() => void limparSimulacao()}
            onNovaFicha={novaFicha}
            onIrPara={(qual) => setAba(qual)}
            onAbrirFicha={(f) => {
              abrirFicha(f);
              setExpandidoId(f.id);
              setAba("registros");
            }}
          />
        </section>

        <div className={`${mostrarFichaDados ? "grid" : "hidden"} mt-4 grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[460px_minmax(0,1fr)]`}>
          {/* ------- Formulário ------- */}
          <section aria-label="Dados do serviço" className={`${aba === "dados" ? "block" : "hidden"} lg:block no-print order-2 min-w-0 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 lg:order-1`}>
            <div className="flex flex-col gap-6">
              {alertasForm.length > 0 ? (
                <div role="status" className="border border-[#e5d3c3] bg-[#fdfaf5] px-3.5 py-3 dark:border-[var(--border)] dark:bg-[var(--surface2)]">
                  <p className="text-[12px] font-medium tracking-[0.14em] text-[#8a6d4f] uppercase dark:text-[var(--accent-strong)]">
                    Alertas de qualidade ({alertasForm.length}) — não bloqueiam salvar
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed">
                    {alertasForm.map((a) => (
                      <li key={a.codigo}>
                        <strong className="font-semibold">{a.rotulo}.</strong>{" "}
                        <span className="text-[var(--dim)]">{a.detalhe}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p role="status" className="border border-[#cfe2f1] bg-[#eef5fa] px-3.5 py-2.5 text-[13px] text-[#43586c] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
                  Sem alertas de qualidade nesta ficha: georreferenciada, com foto, OS, matrícula e DN conferidos.
                </p>
              )}
              {historicoForm.length > 0 ? (
                <HistoricoLogradouro
                  titulo={`Histórico de ${form.logradouro}`}
                  historico={historicoForm}
                  atual={{
                    numeroRef: form.numeroRef,
                    utmE: num(form.utmE),
                    utmN: num(form.utmN),
                    tipoServico: tipoEfetivo(form),
                  }}
                  onAbrir={(f) => {
                    abrirFicha(f);
                    setExpandidoId(f.id);
                    setAba("registros");
                  }}
                />
              ) : null}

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
                <Campo id="ordemServico" label="Ordem de Serviço (OS)">
                  <input id="ordemServico" {...FIELDS.saveFicha.ordemServico} className={`${inputCls} font-mono`} value={form.ordemServico} onChange={(e) => set("ordemServico", e.target.value)} placeholder="Ex.: 2026/012345" />
                </Campo>
                <Campo id="protocolo" label="Protocolo (interno)">
                  <input id="protocolo" {...FIELDS.saveFicha.protocolo} className={inputCls} value={form.protocolo} onChange={(e) => set("protocolo", e.target.value)} />
                </Campo>
                <Campo id="responsavel" label="Responsável (interno)">
                  <input id="responsavel" {...FIELDS.saveFicha.responsavel} className={inputCls} value={form.responsavel} onChange={(e) => set("responsavel", e.target.value)} />
                </Campo>
                <Campo id="responsavelObra" label="Responsável pela obra / fiscalização (carimbo)">
                  <input id="responsavelObra" {...FIELDS.saveFicha.responsavelObra} className={inputCls} value={form.responsavelObra} onChange={(e) => set("responsavelObra", e.target.value)} placeholder="Nome de quem responde pela obra" />
                </Campo>
                <Campo id="responsavelFuncao" label="Função do responsável">
                  <input id="responsavelFuncao" {...FIELDS.saveFicha.responsavelFuncao} className={inputCls} value={form.responsavelFuncao} onChange={(e) => set("responsavelFuncao", e.target.value)} placeholder="Ex.: fiscal da obra, encarregado" />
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
                <Campo id="referencia" label="Referência (ponto de referência)" className="col-span-2">
                  <input id="referencia" {...FIELDS.saveFicha.referencia} className={inputCls} value={form.referencia} onChange={(e) => set("referencia", e.target.value)} placeholder="Ex.: em frente ao nº 210, esquina com a padaria" />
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

              {/* Georreferenciamento */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Georreferenciamento (croqui na via real + DXF em UTM)
                </legend>
                <div className="clear-both">
                  <div className="grid grid-cols-2 border border-[var(--border)]" role="tablist" aria-label="Forma de georreferenciar">
                    {([
                      ["endereco", "Buscar pelo endereço"],
                      ["informada", "Informar coordenadas"],
                    ] as const).map(([modo, rotulo]) => (
                      <button
                        key={modo}
                        type="button"
                        role="tab"
                        aria-selected={geoModo === modo}
                        onClick={() => setGeoModo(modo)}
                        className={`min-h-11 px-2 text-[13.5px] ${geoModo === modo ? "bg-[var(--accent)] font-medium text-[var(--on-accent)]" : "bg-transparent font-normal text-[var(--dim)]"}`}
                      >
                        {rotulo}
                      </button>
                    ))}
                  </div>

                  {geoModo === "endereco" ? (
                    <div className="mt-3">
                      <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                        Usa logradouro, número, bairro e município (padrão Salvador/BA,
                        editável acima) para localizar o ponto no OpenStreetMap e
                        desenhar a via no traçado real, com as edificações do entorno.
                      </p>
                      <button
                        type="button"
                        onClick={() => void buscarPeloEndereco()}
                        disabled={geoCarregando !== ""}
                        className="mt-2.5 min-h-11 w-full border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] disabled:opacity-60 dark:border-[var(--border)]"
                      >
                        {geoCarregando ? "Buscando…" : "Buscar endereço e entorno real"}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3">
                      <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                        Digite as coordenadas obtidas do sistema da Embasa pela
                        matrícula/SS (campo no cabeçalho) — UTM E/N ou latitude/longitude.
                        O entorno real é buscado em volta do ponto.
                      </p>
                      <div className="mt-2.5 grid grid-cols-2 gap-3">
                        <Campo id="utmE" label="UTM E (m)">
                          <input id="utmE" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.utmE} onChange={(e) => set("utmE", e.target.value)} placeholder="Ex.: 560122,59" />
                        </Campo>
                        <Campo id="utmN" label="UTM N (m)">
                          <input id="utmN" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.utmN} onChange={(e) => set("utmN", e.target.value)} placeholder="Ex.: 8563274,32" />
                        </Campo>
                        <Campo id="geoLat" label="Latitude">
                          <input id="geoLat" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.geoLat} onChange={(e) => set("geoLat", e.target.value.replace(",", "."))} placeholder="Ex.: -12.9957006" />
                        </Campo>
                        <Campo id="geoLon" label="Longitude">
                          <input id="geoLon" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.geoLon} onChange={(e) => set("geoLon", e.target.value.replace(",", "."))} placeholder="Ex.: -38.4455925" />
                        </Campo>
                      </div>
                      <button
                        type="button"
                        onClick={() => void aplicarCoordenadasInformadas()}
                        disabled={geoCarregando !== ""}
                        className="mt-2.5 min-h-11 w-full border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] disabled:opacity-60 dark:border-[var(--border)]"
                      >
                        {geoCarregando ? "Buscando entorno…" : "Aplicar coordenadas e buscar entorno real"}
                      </button>
                    </div>
                  )}

                  {geoCarregando ? (
                    <p role="status" className="mt-2.5 text-[13px] text-[var(--dim)]">{geoCarregando}</p>
                  ) : null}
                  {geoMsg ? (
                    <p role="status" className="mt-2.5 border border-[var(--border)] bg-[var(--surface2)]/60 px-3 py-2.5 text-[13px] leading-relaxed">
                      {geoMsg}
                    </p>
                  ) : null}

                  {form.geoFonte && num(form.utmE) > 0 ? (
                    <div className="mt-3 border border-[#cfe2f1] bg-[#eef5fa] px-3 py-2.5 dark:border-[var(--border)] dark:bg-[var(--surface2)]">
                      <p className="text-[13px] leading-relaxed">
                        <span className="font-medium">
                          {form.geoFonte === "endereco" ? "Busca pelo endereço" : "Coordenadas informadas"}
                        </span>
                        {" · "}UTM E {fmtCoord(num(form.utmE))} · N {fmtCoord(num(form.utmN))} (SIRGAS2000 24S)
                        <br />
                        <span className="font-mono text-[12.5px] text-[var(--dim)]">
                          lat {form.geoLat} · lon {form.geoLon}
                          {form.entorno ? ` · entorno real: ${form.entorno.vias.length} vias, ${form.entorno.edificacoes.length} edificações` : " · sem entorno real (esquemático)"}
                        </span>
                      </p>
                      <p className="mt-1 text-[12.5px] text-[var(--dim)]">
                        Ajuste fino: arraste o marcador no croqui ou edite E/N em
                        “Informar coordenadas”. O DXF sai nessas coordenadas reais.
                      </p>
                      <button
                        type="button"
                        onClick={limparGeorreferenciamento}
                        className="mt-2 min-h-10 border border-[var(--border)] bg-transparent px-3 text-[13px] font-normal"
                      >
                        Remover georreferenciamento
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--dim)]">
                      Sem georreferenciamento, o croqui é esquemático e o DXF sai em
                      coordenadas locais (metros), sem encaixar na base da Embasa.
                    </p>
                  )}
                </div>
              </fieldset>


              {/* Base da Embasa importada (DXF) */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Rede existente da base Embasa (importar DXF)
                </legend>
                <div className="clear-both">
                  <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                    Exporte do DWG da base o entorno da intervenção em DXF
                    (AutoCAD: Salvar como → DXF) e importe aqui: a rede
                    existente vira camada de referência sob o croqui (folha,
                    SVG e mapa) e entra no DXF exportado nos layers
                    originais. DWG binário não é lido no navegador. Limite
                    de {LIMITE_DXF_MB} MB — recorte só o entorno se o arquivo
                    for grande.
                  </p>
                  <label className="mt-2.5 flex min-h-11 cursor-pointer items-center justify-center border border-[var(--border)] px-4 text-sm font-normal">
                    {form.baseImportada ? "Substituir base importada (DXF)" : "Importar DXF da base"}
                    <input
                      type="file"
                      accept=".dxf,.dwg"
                      className="sr-only"
                      aria-label="Importar arquivo DXF da base da Embasa"
                      onChange={(e) => {
                        void importarBase(e.target.files?.[0] ?? null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {form.baseImportada ? (
                    <div className="mt-3 border border-[#d7e2d9] bg-[#f4f8f4] px-3 py-2.5 dark:border-[var(--border)] dark:bg-[var(--surface2)]">
                      <p className="text-[13px] leading-relaxed">
                        <span className="font-medium">{form.baseImportada.nomeArquivo}</span>
                        {" · "}{form.baseImportada.totalEntidades} entidade(s) ·{" "}
                        {form.baseImportada.layers.length} layer(s):{" "}
                        <span className="font-mono text-[12px]">{form.baseImportada.layers.slice(0, 8).join(", ")}</span>
                        <br />
                        <span className="text-[var(--dim)]">
                          Coordenadas {form.baseImportada.coordenadas === "utm" ? "UTM (encaixa na base)" : "locais (ancoradas no ponto da intervenção)"}
                          {form.baseImportada.truncado ? " · camada limitada pelo tamanho do arquivo" : ""}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          set("baseImportada", null);
                          setMsgBase("Base importada removida desta ficha (salve para gravar).");
                        }}
                        className="mt-2 min-h-10 border border-[var(--border)] bg-transparent px-3 text-[13px] font-normal"
                      >
                        Remover base importada
                      </button>
                    </div>
                  ) : null}
                  {msgBase ? (
                    <p role="status" className="mt-2.5 border border-[var(--border)] bg-[var(--surface2)]/60 px-3 py-2.5 text-[13px] leading-relaxed">
                      {msgBase}
                    </p>
                  ) : null}
                </div>
              </fieldset>

              {/* Editor do croqui */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Editor do croqui (ajuste manual fino)
                </legend>
                <div className="clear-both">
                  <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                    Com o editor ligado, arraste no croqui (guia Folha e
                    croqui) o ponto da intervenção, os extremos A/B e o
                    trecho substituído, cada peça ao longo da via, o rótulo
                    DN e o círculo de destaque. Os ajustes abaixo fazem o
                    mesmo com precisão e ficam salvos na ficha — folha, SVG
                    e DXF respeitam as posições editadas.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={editorAtivo}
                      onClick={() => setEditorAtivo(!editorAtivo)}
                      className={`min-h-11 border px-4 text-sm ${editorAtivo ? "border-[#bcd4e8] bg-[var(--accent)] font-medium text-[var(--on-accent)] dark:border-[var(--border)]" : "border-[var(--border)] font-normal"}`}
                    >
                      Editor do croqui: {editorAtivo ? "ligado" : "desligado"}
                    </button>
                    <button
                      type="button"
                      disabled={!edicaoTemAjuste(form.edicaoCroqui)}
                      onClick={() => set("edicaoCroqui", null)}
                      className="min-h-11 border border-[var(--border)] px-4 text-sm font-normal disabled:opacity-50"
                    >
                      Voltar ao posicionamento automático
                    </button>
                  </div>
                  <p className="mt-2 text-[12.5px] text-[var(--dim)]" role="status">
                    {edicaoTemAjuste(form.edicaoCroqui)
                      ? "Posicionamento editado manualmente (salve a ficha para gravar)."
                      : "Posicionamento automático."}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {([
                      ["trechoInicioM", "Início do trecho A (m)", -30, 30],
                      ["trechoFimM", "Fim do trecho B (m)", -30, 30],
                      ["trechoLateralM", "Trecho — lateral (m)", -10, 10],
                      ["rotuloAoLongoM", "Rótulo DN — ao longo (m)", -40, 40],
                      ["rotuloLateralM", "Rótulo DN — lateral (m)", -10, 10],
                      ["destaqueAoLongoM", "Círculo — ao longo (m)", -40, 40],
                      ["destaqueLateralM", "Círculo — lateral (m)", -15, 15],
                      ["destaqueRaioExtraM", "Círculo — raio extra (m)", -10, 40],
                    ] as [keyof EdicaoCroqui, string, number, number][]).map(([chave, rotulo, min, max]) => {
                      const valor = (form.edicaoCroqui?.[chave] as number | undefined) ?? 0;
                      return (
                        <div key={chave}>
                          <label htmlFor={`edicao-${chave}`} className={labelCls}>
                            {rotulo} — <span className="font-mono">{fmt(valor, 1)}</span>
                          </label>
                          <input
                            id={`edicao-${chave}`}
                            type="range"
                            min={min}
                            max={max}
                            step={0.5}
                            value={valor}
                            onChange={(e) =>
                              set("edicaoCroqui", {
                                ...(form.edicaoCroqui ?? edicaoVazia()),
                                [chave]: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--obra)]"
                          />
                        </div>
                      );
                    })}
                  </div>
                  {form.pecasLista.length > 0 ? (
                    <div className="mt-3">
                      <span className={labelCls}>Peças ao longo da via (m a partir da posição automática)</span>
                      <div className="grid grid-cols-2 gap-3">
                        {form.pecasLista.map((peca, i) => {
                          const valor = form.edicaoCroqui?.pecasM[i] ?? 0;
                          return (
                            <div key={i}>
                              <label htmlFor={`edicao-peca-${i}`} className={labelCls}>
                                {i + 1}. {peca.tipo} — <span className="font-mono">{fmt(valor, 1)} m</span>
                              </label>
                              <input
                                id={`edicao-peca-${i}`}
                                type="range"
                                min={-20}
                                max={20}
                                step={0.5}
                                value={valor}
                                onChange={(e) => {
                                  const base = form.edicaoCroqui ?? edicaoVazia();
                                  const pecasM = [...base.pecasM];
                                  while (pecasM.length <= i) pecasM.push(0);
                                  pecasM[i] = Number(e.target.value);
                                  set("edicaoCroqui", { ...base, pecasM });
                                }}
                                className="w-full accent-[var(--obra)]"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              </fieldset>

              <SecaoForm titulo="Rede e serviço">
                <Campo id="tipoServico" label="Tipo de serviço realizado *" className="col-span-2">
                  <select
                    id="tipoServico"
                    className={`${inputCls} font-medium`}
                    value={form.tipoServico}
                    onChange={(e) => set("tipoServico", e.target.value)}
                  >
                    {TIPOS_SERVICO.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Campo>
                {form.tipoServico === "Outro" ? (
                  <Campo id="tipoServicoOutro" label="Descreva o serviço" className="col-span-2">
                    <input
                      id="tipoServicoOutro"
                      {...FIELDS.saveFicha.tipoServico}
                      className={inputCls}
                      value={form.tipoServicoOutro}
                      onChange={(e) => set("tipoServicoOutro", e.target.value)}
                      placeholder="Ex.: instalação de ventosa"
                    />
                  </Campo>
                ) : null}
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
                        <label className="block">
                          <span className={labelCls}>Profundidade da peça (m, opcional)</span>
                          <input {...FIELDS.saveFicha.pecasLista.prof} aria-label={`Profundidade da peça ${i + 1}`} className={`${inputPequenoCls} font-mono`} value={p.prof} onChange={(e) => setPeca(i, "prof", e.target.value)} placeholder="Ex.: 0,80" />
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

              <SecaoForm titulo="Amarrações a pontos fixos (opcional)">
                <Campo id="amarracaoMeioFio" label="Distância ao alinhamento predial / meio-fio (m)">
                  <input id="amarracaoMeioFio" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.amarracaoMeioFioM} onChange={(e) => set("amarracaoMeioFioM", e.target.value)} placeholder="Ex.: 1,20" />
                </Campo>
                <Campo id="amarracaoDistancia" label="Distância ao ponto fixo (m)">
                  <input id="amarracaoDistancia" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={form.amarracaoDistanciaM} onChange={(e) => set("amarracaoDistanciaM", e.target.value)} placeholder="Ex.: 8,50" />
                </Campo>
                <Campo id="amarracaoPontoFixo" label="Ponto fixo de referência" className="col-span-2">
                  <input id="amarracaoPontoFixo" {...FIELDS.saveFicha.amarracaoPontoFixo} className={inputCls} value={form.amarracaoPontoFixo} onChange={(e) => set("amarracaoPontoFixo", e.target.value)} placeholder="Ex.: poste nº 12345, esquina com a Rua Ceará, canto do imóvel nº 210" />
                </Campo>
              </SecaoForm>

              <SecaoForm titulo="Observações">
                <Campo id="observacoes" label="Observação técnica (rodapé da folha)" className="col-span-2">
                  <textarea id="observacoes" {...FIELDS.saveFicha.observacoes} rows={3} className={inputCls} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} placeholder="Ex.: A REDE DE DN 50 PVC ESTA NA VIA." />
                </Campo>
                <Campo id="obsAdministrativo" label="Observação do administrativo" className="col-span-2">
                  <textarea
                    id="obsAdministrativo"
                    {...FIELDS.saveFicha.obsAdministrativo}
                    rows={3}
                    className={inputCls}
                    value={form.obsAdministrativo}
                    onChange={(e) => set("obsAdministrativo", e.target.value)}
                    placeholder="Anotações de quem está fazendo a ficha (pendências, conferências, contatos…)"
                  />
                </Campo>
              </SecaoForm>


              {/* Foto da intervenção */}
              <fieldset className="border-t border-[var(--border)] pt-5">
                <legend className="float-left mb-1 w-full text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                  Foto da intervenção ({form.fotos.length}/12)
                </legend>
                <div className="clear-both">
                  <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                    Anexe fotos da vala aberta e da peça instalada. A foto é
                    comprimida no aparelho antes de enviar; data/hora e GPS
                    são lidos do EXIF quando existem. As fotos aparecem na
                    folha gerada e entram no zip do lote.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <label className="flex min-h-11 cursor-pointer items-center border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                      {enviandoFoto ? "Enviando…" : "Tirar foto (câmera)"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        aria-label="Tirar foto da intervenção com a câmera"
                        disabled={enviandoFoto}
                        onChange={(e) => {
                          void anexarFotos(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center border border-[var(--border)] px-4 text-sm font-normal">
                      Escolher da galeria
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        aria-label="Escolher fotos da intervenção da galeria"
                        disabled={enviandoFoto}
                        onChange={(e) => {
                          void anexarFotos(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {msgFoto ? (
                    <p role="status" className="mt-2.5 border border-[var(--border)] bg-[var(--surface2)]/60 px-3 py-2.5 text-[13px] leading-relaxed">
                      {msgFoto}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-col gap-3">
                    {form.fotos.map((foto, i) => (
                      <div key={foto.id} className="border border-[var(--border)] bg-[var(--surface2)]/50 p-2.5">
                        <div className="flex gap-3">
                          {foto.url ? (
                            <img
                              src={foto.url}
                              alt={foto.legenda || `Foto ${i + 1} da intervenção em ${form.logradouro}`}
                              className="h-24 w-24 shrink-0 border border-[var(--border)] object-cover"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <label className="block">
                              <span className={labelCls}>Legenda da foto {i + 1}</span>
                              <input
                                aria-label={`Legenda da foto ${i + 1}`}
                                className={inputPequenoCls}
                                value={foto.legenda}
                                maxLength={200}
                                onChange={(e) => setFoto(foto.id, { legenda: e.target.value })}
                                placeholder="Ex.: vala aberta, luva DN63 instalada"
                              />
                            </label>
                            <p className="mt-1.5 font-mono text-[11.5px] text-[var(--dim)]">
                              {foto.largura}×{foto.altura} · {fmt(foto.tamanhoKb, 0)} KB
                              {foto.lat !== 0 ? ` · GPS ${foto.lat.toFixed(6)}, ${foto.lon.toFixed(6)}` : " · sem GPS"}
                            </p>
                            <button
                              type="button"
                              onClick={() => set("fotos", form.fotos.filter((f) => f.id !== foto.id))}
                              className="mt-1.5 min-h-9 border border-[var(--border)] px-3 text-[13px] font-normal text-[#b08a6a]"
                            >
                              Remover foto
                            </button>
                          </div>
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className={labelCls}>Data/hora da foto</span>
                            <input
                              type="datetime-local"
                              aria-label={`Data e hora da foto ${i + 1}`}
                              className={`${inputPequenoCls} font-mono`}
                              value={foto.dataHora}
                              onChange={(e) => setFoto(foto.id, { dataHora: e.target.value })}
                            />
                          </label>
                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => capturarGpsFoto(foto.id)}
                              className="min-h-10 w-full border border-[var(--border)] px-3 text-[13px] font-normal"
                            >
                              Capturar GPS do aparelho
                            </button>
                          </div>
                          <label className="block">
                            <span className={labelCls}>Latitude da foto</span>
                            <input
                              aria-label={`Latitude da foto ${i + 1}`}
                              className={`${inputPequenoCls} font-mono`}
                              value={foto.lat ? String(foto.lat) : ""}
                              placeholder="Ex.: -12.995701"
                              onChange={(e) => setFoto(foto.id, { lat: num(e.target.value) })}
                            />
                          </label>
                          <label className="block">
                            <span className={labelCls}>Longitude da foto</span>
                            <input
                              aria-label={`Longitude da foto ${i + 1}`}
                              className={`${inputPequenoCls} font-mono`}
                              value={foto.lon ? String(foto.lon) : ""}
                              placeholder="Ex.: -38.445593"
                              onChange={(e) => setFoto(foto.id, { lon: num(e.target.value) })}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                    {form.fotos.length === 0 ? (
                      <p className="border border-dashed border-[var(--border)] px-3 py-4 text-center text-[13px] text-[var(--dim)]">
                        Nenhuma foto anexada — a fiscalização costuma pedir a
                        evidência fotográfica da vala/peça.
                      </p>
                    ) : null}
                  </div>
                </div>
              </fieldset>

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
          <section aria-label="Folha de cadastro no padrão Embasa" className={`${aba === "ficha" ? "block" : "hidden"} lg:block order-1 min-w-0 lg:order-2 lg:sticky lg:top-[68px]`}>
            <div className="no-print mb-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={() => void baixarFicha()} className="border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                Baixar folha (HTML p/ imprimir/PDF)
              </button>
              <button type="button" onClick={baixarCroqui} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal">
                Baixar croqui (SVG)
              </button>
              <button type="button" onClick={exportarDxf} className="border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                Exportar DXF (padrão Embasa)
              </button>
              <span className="flex items-center text-[12.5px] text-[var(--dim)]">
                {num(form.utmE) > 0
                  ? `DXF em UTM real · E ${fmtCoord(num(form.utmE))} · N ${fmtCoord(num(form.utmN))}`
                  : "DXF em coordenadas locais (sem georreferenciamento)"}
              </span>
              <button
                type="button"
                aria-pressed={editorAtivo}
                onClick={() => setEditorAtivo(!editorAtivo)}
                className={`border px-4 text-sm ${editorAtivo ? "border-[#bcd4e8] bg-[var(--accent)] font-medium text-[var(--on-accent)] dark:border-[var(--border)]" : "border-[var(--border)] bg-transparent font-normal"}`}
              >
                Editor do croqui: {editorAtivo ? "ligado" : "desligado"}
              </button>
              {edicaoTemAjuste(form.edicaoCroqui) ? (
                <button type="button" onClick={() => set("edicaoCroqui", null)} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal">
                  Voltar ao automático
                </button>
              ) : null}
              <button type="button" onClick={() => setAba("dados")} className="border border-[var(--border)] bg-transparent px-4 text-sm font-normal lg:hidden">
                Editar dados
              </button>
              {editorAtivo ? (
                <span className="flex w-full items-center text-[12.5px] leading-relaxed text-[var(--dim)]">
                  Arraste o ponto da intervenção, A/B, o trecho, as peças, o
                  rótulo DN e a alça do círculo de destaque. Ajustes finos
                  por controle deslizante ficam em Dados → Editor do croqui.
                </span>
              ) : null}
            </div>
            <FolhaOficial form={form} croquiData={croquiData} croquiRef={croquiRef} />
          </section>
        </div>

        {/* ------- Gerar em lote ------- */}
        <section aria-label="Gerar cadastros em lote" className={`${painel("lote")} no-print mt-4 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <h2 className="text-lg font-medium">Gerar em lote</h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--dim)]">
            Cole as demandas (por exemplo, 20 ordens de serviço) e o sistema gera
            todas as fichas de uma vez: para cada linha ele busca o
            georreferenciamento pelo endereço, desenha o croqui na via real com
            os símbolos técnicos das peças, salva em Cadastros executados e no
            Mapa da unidade — a mesma folha e o mesmo DXF no padrão Embasa da
            ficha individual, prontos para abrir no AutoCAD e salvar como DWG.
          </p>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div>
              <label htmlFor="colarLote" className={labelCls}>
                Colar tabela de demandas (Excel/planilha ou CSV)
              </label>
              <textarea
                id="colarLote"
                rows={7}
                className={`${inputCls} font-mono text-[12.5px] leading-relaxed`}
                value={textoColado}
                onChange={(e) => setTextoColado(e.target.value)}
                placeholder={
                  "Ordem de Serviço\tLogradouro\tNúmero\tBairro\tReferência\tServiço executado\n" +
                  "2026/012345\tRua Mons. Gaspar Sadoc\t201\tCosta Azul\tEm frente ao nº 210\tCorreção de vazamento\n" +
                  "2026/012346\tAv. Octávio Mangabeira\t1200\tPituba\tEsquina com a Rua Ceará\tSubstituição de rede"
                }
              />
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--dim)]">
                Colunas: ordem de serviço, logradouro, número do imóvel, bairro,
                referência, serviço executado — e, se tiver, matrícula, equipe,
                data e observação. Com cabeçalho, as colunas são reconhecidas
                pelo nome; sem cabeçalho, vale essa ordem.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={interpretarColado}
                  disabled={!textoColado.trim() || gerandoLote}
                  className="min-h-11 border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50 dark:border-[var(--border)]"
                >
                  Interpretar e adicionar à prévia
                </button>
                <label className="flex min-h-11 cursor-pointer items-center border border-[var(--border)] px-4 text-sm font-normal">
                  Enviar arquivo CSV/TXT
                  <input
                    type="file"
                    accept=".csv,.txt,.tsv,text/csv,text/plain"
                    className="sr-only"
                    aria-label="Enviar arquivo CSV ou TXT com as demandas"
                    onChange={(e) => {
                      const arquivo = e.target.files?.[0];
                      if (arquivo) void lerArquivoLote(arquivo);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => adicionarLinhasLote([linhaLoteVazia()], "Linha manual adicionada.")}
                  disabled={gerandoLote}
                  className="min-h-11 border border-[var(--border)] px-4 text-sm font-normal disabled:opacity-50"
                >
                  + Linha manual
                </button>
              </div>
            </div>

            <fieldset className="border border-[var(--border)] bg-[var(--surface2)]/40 p-4">
              <legend className="px-1 text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                Padrões técnicos do lote (editáveis)
              </legend>
              <p className="text-[12.5px] leading-relaxed text-[var(--dim)]">
                Valem para os dados que a tabela não traz. Cada ficha gerada pode
                ser aberta e ajustada depois em Cadastros executados.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Campo id="loteEmpreiteira" label="Empresa executora" className="col-span-2">
                  <input id="loteEmpreiteira" {...FIELDS.saveFicha.empreiteira} className={inputCls} value={padroesLote.empreiteira} onChange={(e) => setPadraoLote("empreiteira", e.target.value)} />
                </Campo>
                <Campo id="loteMunicipio" label="Município">
                  <input id="loteMunicipio" {...FIELDS.saveFicha.municipio} className={inputCls} value={padroesLote.municipio} onChange={(e) => setPadraoLote("municipio", e.target.value)} />
                </Campo>
                <Campo id="loteEquipe" label="Equipe padrão">
                  <input id="loteEquipe" {...FIELDS.saveFicha.equipe} className={inputCls} value={padroesLote.equipe} onChange={(e) => setPadraoLote("equipe", e.target.value)} />
                </Campo>
                <Campo id="loteData" label="Data padrão">
                  <input id="loteData" type="date" className={inputCls} value={padroesLote.data} onChange={(e) => setPadraoLote("data", e.target.value)} />
                </Campo>
                <Campo id="loteServico" label="Serviço padrão">
                  <select id="loteServico" className={inputCls} value={padroesLote.servico} onChange={(e) => setPadraoLote("servico", e.target.value)}>
                    {TIPOS_SERVICO.filter((t) => t !== "Outro").map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Campo>
                <Campo id="loteMaterial" label="Material da rede nova">
                  <select id="loteMaterial" className={inputCls} value={padroesLote.material} onChange={(e) => setPadraoLote("material", e.target.value)}>
                    {MATERIAIS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </Campo>
                <Campo id="loteDiametro" label="DN padrão (mm) *">
                  <input id="loteDiametro" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={padroesLote.diametroMm} onChange={(e) => setPadraoLote("diametroMm", e.target.value)} />
                </Campo>
                <Campo id="loteTrecho" label="Trecho padrão (m)">
                  <input id="loteTrecho" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={padroesLote.trechoM} onChange={(e) => setPadraoLote("trechoM", e.target.value)} />
                </Campo>
                <Campo id="lotePavimento" label="Pavimento">
                  <select id="lotePavimento" className={inputCls} value={padroesLote.pavimento} onChange={(e) => setPadraoLote("pavimento", e.target.value)}>
                    {PAVIMENTOS.map((pv) => <option key={pv} value={pv}>{pv}</option>)}
                  </select>
                </Campo>
                <Campo id="loteProfundidade" label="Profundidade da rede (m)">
                  <input id="loteProfundidade" type="text" inputMode="decimal" className={`${inputCls} font-mono`} value={padroesLote.profundidadeM} onChange={(e) => setPadraoLote("profundidadeM", e.target.value)} />
                </Campo>
                <Campo id="loteZona" label="Zona">
                  <input id="loteZona" {...FIELDS.saveFicha.zona} className={inputCls} value={padroesLote.zona} onChange={(e) => setPadraoLote("zona", e.target.value)} placeholder="Ex.: ZA 41" />
                </Campo>
                <Campo id="loteRedes" label="Redes existentes (separadas por ;)" className="col-span-2">
                  <input id="loteRedes" {...FIELDS.saveFicha.redesExistentes} className={`${inputCls} font-mono text-[13px]`} value={padroesLote.redesExistentes} onChange={(e) => setPadraoLote("redesExistentes", e.target.value)} placeholder="DN50 PVC; DN100 PVC" />
                </Campo>
              </div>
              <button
                type="button"
                onClick={usarDadosDaFichaNosPadroes}
                className="mt-3 min-h-10 border border-[var(--border)] bg-transparent px-3.5 text-[13px] font-normal"
              >
                Usar dados da ficha atual como padrão
              </button>
            </fieldset>
          </div>

          {msgLote ? (
            <p role="status" className="mt-4 border border-[#cfe2f1] bg-[#eef5fa] px-3.5 py-2.5 text-sm text-[#43586c] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
              {msgLote}
            </p>
          ) : null}

          {linhasLote.length > 0 ? (
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-medium">
                  Prévia do lote <span className="font-mono text-sm font-normal text-[var(--dim)]">({linhasLote.length} demanda(s))</span>
                </h3>
                <span className="text-[12.5px] text-[var(--dim)]">
                  Edite qualquer campo antes de gerar. A busca de endereço leva
                  alguns segundos por demanda (limite do OpenStreetMap).
                </span>
                <button
                  type="button"
                  disabled={gerandoLote}
                  onClick={() => {
                    setLinhasLote([]);
                    setResultadosLote([]);
                    setProgressoLote("");
                    setMsgLote("");
                  }}
                  className="ml-auto min-h-10 border border-[var(--border)] px-3.5 text-[13px] font-normal disabled:opacity-50"
                >
                  Limpar prévia
                </button>
              </div>

              <div className="mt-3 space-y-3">
                {linhasLote.map((linha, i) => {
                  const { erros, avisos } = validarLinhaLote(linha, osExistentes, osDoLote);
                  const resultado = resultadosLote[i];
                  const campoLote = (
                    chave: keyof LinhaLote,
                    rotulo: string,
                    props: Record<string, unknown> = {},
                    classe = "",
                  ) => (
                    <label className={`block ${classe}`}>
                      <span className={labelCls}>{rotulo}</span>
                      <input
                        {...props}
                        aria-label={`${rotulo} da demanda ${i + 1}`}
                        className={inputPequenoCls}
                        value={linha[chave]}
                        disabled={gerandoLote}
                        onChange={(e) => setLinhaLote(i, chave, e.target.value)}
                      />
                    </label>
                  );
                  return (
                    <div key={i} className="border border-[var(--border)] bg-[var(--surface2)]/40 p-3">
                      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-10">
                        {campoLote("ordemServico", "Ordem de Serviço", FIELDS.saveFicha.ordemServico)}
                        {campoLote("logradouro", "Logradouro *", FIELDS.saveFicha.logradouro, "col-span-2")}
                        {campoLote("numero", "Nº do imóvel", FIELDS.saveFicha.numeroRef)}
                        {campoLote("bairro", "Bairro", FIELDS.saveFicha.bairro)}
                        {campoLote("referencia", "Referência", FIELDS.saveFicha.referencia)}
                        {campoLote("servico", "Serviço executado", FIELDS.saveFicha.tipoServico)}
                        {campoLote("matricula", "Matrícula", FIELDS.saveFicha.matriculaSS)}
                        {campoLote("equipe", "Equipe", FIELDS.saveFicha.equipe)}
                        <label className="block">
                          <span className={labelCls}>Data</span>
                          <input
                            type="date"
                            aria-label={`Data da demanda ${i + 1}`}
                            className={inputPequenoCls}
                            value={linha.data}
                            disabled={gerandoLote}
                            onChange={(e) => setLinhaLote(i, "data", e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-mono text-[12px] text-[var(--dim)]">#{i + 1}</span>
                        {erros.length > 0 ? (
                          <span className="text-[12.5px] font-medium text-[#9a4a3c]">
                            Não gera: {erros.join("; ")}
                          </span>
                        ) : null}
                        {avisos.length > 0 ? (
                          <span className="text-[12.5px] text-[#8a6d4f]">Atenção: {avisos.join("; ")}</span>
                        ) : null}
                        {resultado && resultado.estado !== "pendente" ? (
                          <span
                            className={`text-[12.5px] ${
                              resultado.estado === "ok"
                                ? "font-medium text-[#4c6b57]"
                                : resultado.estado === "erro"
                                  ? "font-medium text-[#9a4a3c]"
                                  : "text-[#8a6d4f]"
                            }`}
                          >
                            {resultado.estado === "gerando"
                              ? "Gerando…"
                              : resultado.estado === "ok"
                                ? "✓ Gerada"
                                : resultado.estado === "atencao"
                                  ? "Gerada com atenção"
                                  : "Erro"}
                            {resultado.detalhe ? ` — ${resultado.detalhe}` : ""}
                          </span>
                        ) : null}
                        <span className="ml-auto flex gap-1.5">
                          {resultado?.ficha ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const f = resultado.ficha as Ficha;
                                  abrirFicha(f);
                                  setExpandidoId(f.id);
                                  setAba("registros");
                                }}
                                className="min-h-9 border border-[#bcd4e8] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                              >
                                Abrir ficha
                              </button>
                              <button
                                type="button"
                                onClick={() => void baixarFolhaDaFicha(resultado.ficha as Ficha)}
                                className="min-h-9 border border-[var(--border)] px-3 text-[13px] font-normal"
                              >
                                Folha
                              </button>
                              <button
                                type="button"
                                onClick={() => baixarDxfDaFicha(resultado.ficha as Ficha)}
                                className="min-h-9 border border-[var(--border)] px-3 text-[13px] font-normal"
                              >
                                DXF
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`Remover demanda ${i + 1} da prévia`}
                            disabled={gerandoLote}
                            onClick={() => removerLinhaLote(i)}
                            className="min-h-9 border border-[var(--border)] px-2.5 text-sm text-[var(--dim)] disabled:opacity-50"
                          >
                            ✕
                          </button>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void gerarLote()}
                  disabled={gerandoLote}
                  className="min-h-12 border border-[#bcd4e8] bg-[var(--accent)] px-5 text-[15px] font-medium text-[var(--on-accent)] disabled:opacity-60 dark:border-[var(--border)]"
                >
                  {gerandoLote ? "Gerando lote…" : `Gerar lote (${linhasLote.filter((l) => l.logradouro.trim()).length} demanda(s))`}
                </button>
                {gerandoLote ? (
                  <button
                    type="button"
                    onClick={() => {
                      cancelarLoteRef.current = true;
                    }}
                    className="min-h-12 border border-[var(--border)] px-4 text-sm font-normal"
                  >
                    Interromper após a atual
                  </button>
                ) : null}
                {fichasDoLote.length > 0 && !gerandoLote ? (
                  <button
                    type="button"
                    onClick={() => void baixarZipDoLote()}
                    className="min-h-12 border border-[#bcd4e8] bg-[var(--accent)] px-5 text-[15px] font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                  >
                    Baixar tudo (.zip) — {fichasDoLote.length} folha(s) + DXF(s)
                  </button>
                ) : null}
              </div>
              {progressoLote ? (
                <p role="status" className="mt-3 border border-[var(--border)] bg-[var(--surface2)]/60 px-3.5 py-2.5 text-sm leading-relaxed">
                  {progressoLote}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-5 border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--dim)]">
              Nenhuma demanda na prévia ainda. Cole a tabela acima (vale colar
              direto do Excel), envie um CSV ou adicione linhas manualmente.
            </p>
          )}
        </section>

        {/* ------- Cadastros executados ------- */}
        <section aria-label="Cadastros executados" className={`${painel("registros")} no-print mt-6 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-lg font-medium text-[var(--text)]">
              Cadastros executados <span className="font-mono text-sm font-normal text-[var(--dim)]">({fichas.length})</span>
            </h2>
            <input
              aria-label="Buscar cadastros por ordem de serviço, matrícula, bairro, logradouro ou serviço"
              className={`${inputCls} max-w-xs`}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar OS, matrícula, bairro, rua, serviço…"
            />
            <button
              type="button"
              aria-pressed={soPendencias}
              onClick={() => setSoPendencias(!soPendencias)}
              className={`min-h-11 border px-3.5 text-sm ${soPendencias ? "border-[#d9bda6] bg-[#faf3ec] font-medium text-[#7a5c44] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]" : "border-[var(--border)] font-normal"}`}
            >
              Só com pendências
            </button>
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--dim)]">
            Clique no logradouro de uma linha para ver o histórico completo
            daquela rua (reincidência de vazamento em destaque). A coluna OS
            sinaliza os alertas de qualidade de cada cadastro.
          </p>
          {busca.trim() && historicoDoLogradouro(fichas, busca).length > 0 ? (
            <div className="mt-4">
              <HistoricoLogradouro
                titulo={`Histórico de ${busca.trim()}`}
                historico={historicoDoLogradouro(fichas, busca)}
                onAbrir={(f) => {
                  abrirFicha(f);
                  setExpandidoId(f.id);
                  setAba("registros");
                }}
              />
            </div>
          ) : null}

          {fichas.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <ResumoLista titulo="Por tipo de serviço" itens={totais.porServico} />
              <ResumoLista titulo="Por diâmetro / material" itens={totais.porDiametro} />
              <ResumoLista titulo="Por bairro / localidade" itens={totais.porBairro} />
            </div>
          ) : null}

          <div className="mt-4">
            {fichasQuery.isPending ? (
              <p className="py-6 text-center text-sm text-[var(--dim)]">Carregando cadastros…</p>
            ) : fichasQuery.isError ? (
              <p className="py-6 text-center text-sm font-normal">
                Não foi possível carregar os cadastros.{" "}
                <button type="button" className="underline" onClick={() => void fichasQuery.refetch()}>Tentar de novo</button>
              </p>
            ) : fichas.length === 0 ? (
              <p className="border border-dashed border-[var(--border)] px-4 py-8 text-center text-[15px] text-[var(--dim)]">
                Nenhum cadastro salvo ainda. A folha já vem preenchida com o exemplo
                da Rua Mons. Gaspar Sadoc — ajuste os dados (ou toque em “Nova ficha”)
                e salve para começar o cadastro.
              </p>
            ) : fichasFiltradas.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--dim)]">Nenhum cadastro encontrado para “{busca}”.</p>
            ) : (
              <div className="overflow-x-auto border border-[var(--border)]">
                <table className="w-full min-w-[980px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[var(--surface2)]/70">
                      {["Ordem de Serviço", "Matrícula", "Bairro", "Logradouro", "Referência", "Serviço executado"].map((h) => (
                        <th key={h} className="border-b border-[var(--border)] px-3 py-2.5 text-[11px] font-medium tracking-[0.12em] text-[var(--dim)] uppercase">
                          {h}
                        </th>
                      ))}
                      <th className="border-b border-[var(--border)] px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setOrdenacaoData(ordenacaoData === "desc" ? "asc" : "desc")}
                          aria-label={`Ordenar por data (${ordenacaoData === "desc" ? "mais recentes primeiro" : "mais antigas primeiro"})`}
                          className="min-h-0 text-[11px] font-medium tracking-[0.12em] text-[var(--accent-strong)] uppercase"
                        >
                          Data {ordenacaoData === "desc" ? "↓" : "↑"}
                        </button>
                      </th>
                      {["Equipe", "SICAR / folha", ""].map((h) => (
                        <th key={h} className="border-b border-[var(--border)] px-3 py-2.5 text-[11px] font-medium tracking-[0.12em] text-[var(--dim)] uppercase">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {fichasFiltradas.map((f) => {
                      const referencia =
                        f.referencia ||
                        f.transversal ||
                        f.pecasLista.find((p) => p.referencia)?.referencia ||
                        "—";
                      const expandido = expandidoId === f.id;
                      const alertas = alertasDaFicha(f, hoje());
                      return (
                        <tr
                          key={f.id}
                          className={`border-b border-[var(--border)] align-top ${expandido ? "bg-[#eef5fa] dark:bg-[var(--surface2)]" : ""}`}
                        >
                          <td className="px-3 py-2.5 font-mono text-[13px] font-medium whitespace-nowrap">
                            {f.ordemServico || "—"}
                            {f.simulacao ? (
                              <span className="mt-1 block w-fit border border-[#d9bda6] bg-[#faf3ec] px-1.5 py-0.5 font-sans text-[10px] font-semibold tracking-[0.14em] text-[#8a6d4f] dark:border-[var(--border)] dark:bg-[var(--surface2)]">
                                SIMULAÇÃO
                              </span>
                            ) : null}
                            {alertas.length > 0 ? (
                              <span
                                title={alertas.map((a) => a.rotulo).join("; ")}
                                className="mt-1 block w-fit border border-[#e5d3c3] bg-[#fdfaf5] px-1.5 py-0.5 font-sans text-[10.5px] font-semibold tracking-wide text-[#8a6d4f] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]"
                              >
                                ⚠ {alertas.length} pendência{alertas.length === 1 ? "" : "s"}
                              </span>
                            ) : (
                              <span className="mt-1 block w-fit border border-[#d7e2d9] bg-[#f4f8f4] px-1.5 py-0.5 font-sans text-[10.5px] font-medium tracking-wide text-[#5c7263] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
                                ✓ completo
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[13px]">{f.matriculaSS || "—"}</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.bairro || "—"}</td>
                          <td className="px-3 py-2.5 text-[13.5px] font-medium">
                            <button
                              type="button"
                              onClick={() => setBusca(f.logradouro)}
                              aria-label={`Ver histórico de ${f.logradouro}`}
                              className="min-h-0 text-left font-medium text-[var(--accent-strong)] underline decoration-[#cfe2f1] underline-offset-4"
                            >
                              {f.logradouro}
                            </button>
                            {f.numeroRef ? `, nº ${f.numeroRef}` : ""}
                            <span className="block font-mono text-[12px] font-normal text-[var(--dim)]">
                              DN{fmt(f.diametroMm, 0)} {f.material} · {fmt(f.trechoM)} m
                              {f.utmE > 0 ? " · georreferenciado" : " · sem localização"}
                              {f.fotos.length > 0 ? ` · ${f.fotos.length} foto(s)` : " · sem foto"}
                              {f.baseImportadaJson ? " · base importada" : ""}
                            </span>
                            {alertas.length > 0 ? (
                              <span className="block text-[12px] font-normal text-[#8a6d4f]">
                                {alertas.map((a) => a.rotulo).join(" · ")}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5 text-[13.5px]">{referencia}</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.tipoServico}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">{dataBr(f.dataServico)}</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.equipe || "—"}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">
                            {f.numeroSicar || "—"}
                            {f.folhaNumero ? <span className="block text-[12px] text-[var(--dim)]">folha {f.folhaNumero}</span> : null}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              aria-expanded={expandido}
                              aria-label={`${expandido ? "Fechar" : "Abrir"} ficha de ${f.logradouro}`}
                              onClick={() => {
                                if (expandido) {
                                  setExpandidoId(null);
                                } else {
                                  abrirFicha(f);
                                  setExpandidoId(f.id);
                                  setAba("registros");
                                }
                              }}
                              className="min-h-9 border border-[#bcd4e8] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                            >
                              {expandido ? "Fechar" : "Abrir"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {expandidoId !== null && editingId === expandidoId ? (
            <div className="mt-4 border border-[var(--border)] bg-[var(--surface2)]/40 p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void baixarFicha()} className="border border-[#bcd4e8] bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                  Baixar folha A4 (HTML p/ PDF)
                </button>
                <button type="button" onClick={baixarCroqui} className="border border-[var(--border)] bg-transparent px-3.5 text-sm font-normal">
                  Croqui SVG
                </button>
                <button type="button" onClick={exportarDxf} className="border border-[#bcd4e8] bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]">
                  Exportar DXF (padrão Embasa)
                </button>
                <button type="button" onClick={() => setAba("dados")} className="border border-[var(--border)] bg-transparent px-3.5 text-sm font-normal">
                  Editar
                </button>
                {confirmandoExclusao === expandidoId ? (
                  <span className="flex items-center gap-1.5">
                    <button type="button" onClick={() => excluir.mutate(expandidoId)} disabled={excluir.isPending} className="border border-[#d9bda6] bg-[#f3e4d6] px-3.5 text-sm font-medium text-[#7a5c44] disabled:opacity-60 dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]">
                      Confirmar exclusão
                    </button>
                    <button type="button" onClick={() => setConfirmandoExclusao(null)} className="border border-[var(--border)] px-3 text-sm font-normal">
                      Cancelar
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmandoExclusao(expandidoId)} className="px-3 text-sm font-normal text-[#b08a6a]">
                    Excluir
                  </button>
                )}
              </div>
              {alertasForm.length > 0 ? (
                <p role="status" className="mb-3 border border-[#e5d3c3] bg-[#fdfaf5] px-3.5 py-2.5 text-[13px] leading-relaxed dark:border-[var(--border)] dark:bg-[var(--surface)]">
                  <strong className="font-semibold">Pendências desta ficha:</strong>{" "}
                  {alertasForm.map((a) => a.rotulo).join(" · ")}. Corrija em Editar — os alertas somem conforme você completa.
                </p>
              ) : null}
              {historicoForm.length > 0 ? (
                <div className="mb-3">
                  <HistoricoLogradouro
                    titulo={`Histórico de ${form.logradouro}`}
                    historico={historicoForm}
                    atual={{
                      numeroRef: form.numeroRef,
                      utmE: num(form.utmE),
                      utmN: num(form.utmN),
                      tipoServico: tipoEfetivo(form),
                    }}
                    onAbrir={(f) => {
                      abrirFicha(f);
                      setExpandidoId(f.id);
                      setAba("registros");
                    }}
                  />
                </div>
              ) : null}
              <FolhaOficial form={form} croquiData={croquiData} croquiRef={croquiRef} />
            </div>
          ) : null}
        </section>

        {/* ------- Mapa da unidade ------- */}
        <section aria-label="Mapa da unidade" className={`${painel("mapa")} no-print mt-6 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-medium text-[var(--text)]">Mapa da unidade</h2>
            <p className="text-sm text-[var(--dim)]">
              Intervenções executadas em Salvador e Lauro de Freitas/BA ·{" "}
              <span className="font-mono">{mapaFiltradas.length}</span> visível(is) de{" "}
              <span className="font-mono">{fichasGeo.length}</span> georreferenciada(s)
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Campo id="mapaTipo" label="Tipo de serviço">
              <select id="mapaTipo" className={inputCls} value={mapaTipo} onChange={(e) => setMapaTipo(e.target.value)}>
                <option value="">Todos</option>
                {tiposNoMapa.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo id="mapaBairro" label="Bairro">
              <select id="mapaBairro" className={inputCls} value={mapaBairro} onChange={(e) => setMapaBairro(e.target.value)}>
                <option value="">Todos</option>
                {bairrosNoMapa.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </Campo>
            <Campo id="mapaInicio" label="Período — de">
              <input id="mapaInicio" type="date" className={inputCls} value={mapaInicio} onChange={(e) => setMapaInicio(e.target.value)} />
            </Campo>
            <Campo id="mapaFim" label="Período — até">
              <input id="mapaFim" type="date" className={inputCls} value={mapaFim} onChange={(e) => setMapaFim(e.target.value)} />
            </Campo>
          </div>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              {mapaIndisponivel ? (
                <div className="border border-dashed border-[var(--border)] px-4 py-6">
                  <p className="text-sm font-medium">Mapa indisponível neste navegador — intervenções georreferenciadas:</p>
                  <ul className="mt-3 space-y-2">
                    {mapaFiltradas.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="flex-1">
                          {f.logradouro}{f.numeroRef ? `, nº ${f.numeroRef}` : ""} · {f.bairro} · {f.tipoServico} · {dataBr(f.dataServico)}
                        </span>
                        <button type="button" onClick={() => { abrirFicha(f); setExpandidoId(f.id); setAba("registros"); }} className="min-h-9 border border-[var(--border)] px-3 text-[13px]">
                          Abrir ficha
                        </button>
                      </li>
                    ))}
                    {mapaFiltradas.length === 0 ? (
                      <li className="text-sm text-[var(--dim)]">Nenhuma intervenção georreferenciada nos filtros atuais.</li>
                    ) : null}
                  </ul>
                </div>
              ) : (
                <MapViewer
                  className="h-[420px] w-full border border-[var(--border)] sm:h-[520px]"
                  baseStyle="light"
                  center={{ lat: -12.93, lng: -38.43 }}
                  zoom={11}
                  places={mapaFiltradas.map((f) => ({
                    label: `${f.logradouro}${f.numeroRef ? `, ${f.numeroRef}` : ""}`,
                    lat: f.geoLat,
                    lng: f.geoLon,
                  }))}
                  overlays={overlaysMapa}
                  selectedIndex={
                    mapaSelecionadoId === null
                      ? null
                      : mapaFiltradas.findIndex((f) => f.id === mapaSelecionadoId)
                  }
                  onSelectPlace={(indice) => {
                    setMapaSelecionadoId(indice === null ? null : (mapaFiltradas[indice]?.id ?? null));
                  }}
                  marker={(_place, _indice, selecionado) =>
                    `<div style="width:${selecionado ? 14 : 10}px;height:${selecionado ? 14 : 10}px;background:${selecionado ? "#c25e4e" : "#5f7d95"};border:2px solid #ffffff;box-shadow:0 0 0 1px rgba(95,125,149,.55)"></div>`
                  }
                  onUnavailable={() => setMapaIndisponivel(true)}
                />
              )}
              <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--dim)]">
                Pontos = intervenções georreferenciadas; linhas = trechos de rede executados.
                Perímetro oficial da área de atendimento: aguardando o arquivo
                (GeoJSON/KML) — a estrutura de sobreposição já está pronta.
              </p>

              {mapaSelecionada ? (
                <div className="mt-3 border border-[#cfe2f1] bg-[#eef5fa] px-4 py-3 dark:border-[var(--border)] dark:bg-[var(--surface2)]">
                  <p className="font-medium">
                    {mapaSelecionada.logradouro}
                    {mapaSelecionada.numeroRef ? `, nº ${mapaSelecionada.numeroRef}` : ""}
                    {mapaSelecionada.bairro ? ` · ${mapaSelecionada.bairro}` : ""}
                  </p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--dim)]">
                    Matrícula {mapaSelecionada.matriculaSS || "—"} · {mapaSelecionada.tipoServico} ·{" "}
                    {dataBr(mapaSelecionada.dataServico)} · equipe {mapaSelecionada.equipe || "—"} ·{" "}
                    DN{fmt(mapaSelecionada.diametroMm, 0)} {mapaSelecionada.material} · {fmt(mapaSelecionada.trechoM)} m
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => { abrirFicha(mapaSelecionada); setExpandidoId(mapaSelecionada.id); setAba("registros"); }}
                      className="min-h-10 border border-[#bcd4e8] bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                    >
                      Abrir ficha completa
                    </button>
                    <button
                      type="button"
                      onClick={() => { setBusca(mapaSelecionada.logradouro); setAba("registros"); }}
                      className="min-h-10 border border-[var(--border)] bg-transparent px-3.5 text-sm font-normal"
                    >
                      Histórico desta rua
                    </button>
                  </div>
                  {mapaSelecionada.baseImportadaJson ? (
                    <p className="mt-2 text-[12.5px] text-[var(--dim)]">
                      Linha tracejada verde: rede existente importada da base
                      (DXF) desta ficha.
                    </p>
                  ) : null}
                  {historicoDoLogradouro(fichas, mapaSelecionada.logradouro, mapaSelecionada.id).length > 0 ? (
                    <div className="mt-3">
                      <HistoricoLogradouro
                        titulo={`Outras intervenções em ${mapaSelecionada.logradouro}`}
                        historico={historicoDoLogradouro(fichas, mapaSelecionada.logradouro, mapaSelecionada.id)}
                        atual={{
                          numeroRef: mapaSelecionada.numeroRef,
                          utmE: mapaSelecionada.utmE,
                          utmN: mapaSelecionada.utmN,
                          tipoServico: mapaSelecionada.tipoServico,
                        }}
                        onAbrir={(f) => {
                          abrirFicha(f);
                          setExpandidoId(f.id);
                          setAba("registros");
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <aside aria-label="Cadastros sem localização" className="border border-[var(--border)] bg-[var(--surface2)]/40 p-3.5">
              <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                Sem localização ({fichasSemGeo.length})
              </h3>
              {fichasSemGeo.length === 0 ? (
                <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  Todos os cadastros salvos estão georreferenciados.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2.5">
                  {fichasSemGeo.map((f) => (
                    <li key={f.id} className="border-b border-[var(--border)] pb-2.5 last:border-b-0 last:pb-0">
                      <p className="text-[13.5px] font-medium">
                        {f.logradouro}{f.numeroRef ? `, nº ${f.numeroRef}` : ""}
                      </p>
                      <p className="text-[12.5px] text-[var(--dim)]">
                        {f.bairro || "—"} · {f.tipoServico} · {dataBr(f.dataServico)}
                      </p>
                      <button
                        type="button"
                        onClick={() => { abrirFicha(f); setGeoModo("endereco"); setAba("dados"); }}
                        className="mt-1.5 min-h-9 border border-[var(--border)] bg-transparent px-3 text-[13px] font-normal"
                      >
                        Georreferenciar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        </section>


        {/* ------- Relatório mensal ------- */}
        <section aria-label="Relatório mensal de produção" className={`${painel("relatorio")} no-print mt-6 border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-lg font-medium text-[var(--text)]">
              Relatório mensal — {relatorio.rotuloMes}
            </h2>
            <Campo id="relatorioMes" label="Mês do relatório">
              <input
                id="relatorioMes"
                aria-label="Mês do relatório"
                type="month"
                className={inputCls}
                value={relatorioMes}
                onChange={(e) => e.target.value && setRelatorioMes(e.target.value)}
              />
            </Campo>
            <label className="flex min-h-11 items-center gap-2.5 pt-5 text-sm font-normal">
              <input
                type="checkbox"
                aria-label="Incluir simulação no relatório"
                checked={relatorioSimulacao}
                onChange={(e) => setRelatorioSimulacao(e.target.checked)}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              Incluir simulação
            </label>
            <button
              type="button"
              onClick={() =>
                baixar(
                  `relatorio-mensal-${relatorioMes}.html`,
                  htmlRelatorioMensal(relatorio, relatorioEmpresa),
                  "text/html",
                )
              }
              className="mt-5 min-h-11 border border-[#bcd4e8] bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
            >
              Baixar relatório (HTML p/ imprimir/PDF)
            </button>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--dim)]">
            Produção do mês pronta para a medição do contrato: totais,
            evolução por dia, metros acumulados, produção por equipe, bairro
            e tipo de serviço, e a lista dos cadastros com OS. Abra o arquivo
            baixado e imprima ou salve em PDF pelo navegador.
            {!relatorioSimulacao && fichas.some((f) => f.simulacao && f.dataServico.startsWith(relatorioMes))
              ? " Registros de simulação deste mês estão fora do relatório."
              : ""}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border border-[var(--border)] bg-[var(--surface2)]/40 p-4 sm:grid-cols-4">
            {[
              { rotulo: "Cadastros no mês", valor: String(relatorio.total) },
              { rotulo: "Metros substituídos", valor: `${fmt(relatorio.metros)} m` },
              { rotulo: "Volume escavado", valor: `${fmt(relatorio.volume)} m³` },
              { rotulo: "Georreferenciados", valor: `${relatorio.georreferenciados}/${relatorio.total}` },
              { rotulo: "Com foto da intervenção", valor: `${relatorio.comFoto}/${relatorio.total}` },
              { rotulo: "Alertas de qualidade", valor: String(relatorio.pendencias) },
              { rotulo: "Bairros atendidos", valor: String(relatorio.porBairro.length) },
              { rotulo: "Equipes", valor: String(relatorio.porEquipe.length) },
            ].map((item) => (
              <div key={item.rotulo} className="border-t border-[var(--border)] pt-3">
                <div className="font-mono text-[21px] leading-none">{item.valor}</div>
                <div className="mt-2 text-[12px] text-[var(--dim)]">{item.rotulo}</div>
              </div>
            ))}
          </div>

          {relatorio.total === 0 ? (
            <p className="mt-4 border border-dashed border-[var(--border)] px-4 py-8 text-center text-[15px] text-[var(--dim)]">
              Nenhum cadastro com data de serviço em {relatorio.rotuloMes}.
              Escolha outro mês ou gere cadastros em lote.
            </p>
          ) : (
            <>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="border border-[var(--border)] p-4">
                  <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                    Cadastros por dia do mês
                  </h3>
                  <div
                    className="mt-2"
                    dangerouslySetInnerHTML={{
                      __html: graficoLinhasSvg(
                        relatorio.porDia.map((d) => ({ rotulo: String(d.dia), valor: d.qtd })),
                        "#5f7d95",
                        "cadastros",
                      ),
                    }}
                  />
                </div>
                <div className="border border-[var(--border)] p-4">
                  <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                    Metros substituídos acumulados
                  </h3>
                  <div
                    className="mt-2"
                    dangerouslySetInnerHTML={{
                      __html: graficoLinhasSvg(
                        relatorio.porDia.map((d) => ({ rotulo: String(d.dia), valor: d.metrosAcumulados })),
                        "#c49a78",
                        "m acumulados",
                      ),
                    }}
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                {([
                  ["Produção por equipe", relatorio.porEquipe],
                  ["Produção por bairro", relatorio.porBairro],
                  ["Produção por tipo de serviço", relatorio.porServico],
                ] as const).map(([titulo, grupos]) => (
                  <div key={titulo} className="border border-[var(--border)] p-4">
                    <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                      {titulo}
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {grupos.map((g) => (
                        <li key={g.nome} className="flex items-baseline justify-between gap-3 text-[13.5px]">
                          <span className="min-w-0 truncate">{g.nome}</span>
                          <span className="shrink-0 font-mono text-[12.5px] text-[var(--dim)]">
                            {g.qtd} cad. · {fmt(g.metros)} m · {fmt(g.volume)} m³
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
                Cadastros do mês ({relatorio.total})
              </h3>
              <div className="mt-3 overflow-x-auto border border-[var(--border)]">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[var(--surface2)]/70">
                      {["OS", "Data", "Logradouro", "Bairro", "Serviço", "Equipe", "Rede", "Trecho", "Geo", "Fotos", ""].map((h) => (
                        <th key={h} className="border-b border-[var(--border)] px-3 py-2.5 text-[11px] font-medium tracking-[0.12em] text-[var(--dim)] uppercase">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {relatorio.fichas.map((f) => {
                      const ficha = fichas.find((x) => x.id === f.id);
                      return (
                        <tr key={f.id} className="border-b border-[var(--border)] align-top">
                          <td className="px-3 py-2.5 font-mono text-[13px]">{f.ordemServico || "—"}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">{dataBr(f.dataServico)}</td>
                          <td className="px-3 py-2.5 text-[13.5px] font-medium">
                            {f.logradouro}{f.numeroRef ? `, nº ${f.numeroRef}` : ""}
                          </td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.bairro || "—"}</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.tipoServico}</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.equipe || "—"}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">DN{fmt(f.diametroMm, 0)} {f.material}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">{fmt(f.trechoM)} m</td>
                          <td className="px-3 py-2.5 text-[13.5px]">{f.utmE > 0 ? "sim" : "não"}</td>
                          <td className="px-3 py-2.5 font-mono text-[13px]">{f.fotos.length || "—"}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {ficha ? (
                              <button
                                type="button"
                                aria-label={`Abrir ficha de ${f.logradouro}`}
                                onClick={() => {
                                  abrirFicha(ficha);
                                  setExpandidoId(ficha.id);
                                  setAba("registros");
                                }}
                                className="min-h-9 border border-[#bcd4e8] bg-[var(--accent)] px-3 text-[13px] font-medium text-[var(--on-accent)] dark:border-[var(--border)]"
                              >
                                Abrir
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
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
              <strong className="font-medium text-[var(--text)]">Exportar DXF (padrão Embasa):</strong>{" "}
              gera o desenho parametrizado com os layers e cores do DWG oficial
              (TUBOAGUA, TEXTOTUBOAGUA, LUVA, TE, REDUCAO, EIXO_DA_RUA, REDE_PROJ
              tracejado, _QUADRAS/_LOTES/_CASAS…), blocos de peças com atributos
              MATCHKEY (SICAR + nº da peça) e NUMERO, estilos ROMANS/EMBASA/ARIAL
              e os textos da folha. Com georreferenciamento, sai em coordenadas
              UTM SIRGAS2000 reais e encaixa na base da Embasa; sem, em
              coordenadas locais (metros). No AutoCAD é só abrir e salvar como DWG.
            </p>
            <p>
              <strong className="font-medium text-[var(--text)]">Georreferenciamento:</strong>{" "}
              pela busca do endereço (OpenStreetMap/Nominatim) ou por coordenadas
              informadas (UTM ou lat/lon, ex.: da matrícula no sistema da Embasa).
              O entorno real (vias e edificações, via Overpass) faz o croqui
              seguir o traçado verdadeiro da rua; o ponto pode ser ajustado
              arrastando o marcador. Os cadastros georreferenciados aparecem no
              Mapa da unidade (Salvador/Lauro de Freitas), prontos para sobrepor
              o perímetro oficial quando o arquivo GeoJSON/KML for disponibilizado.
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


function HistoricoLogradouro({
  titulo,
  historico,
  atual,
  onAbrir,
}: {
  titulo: string;
  historico: Ficha[];
  atual?: { numeroRef: string; utmE: number; utmN: number; tipoServico: string } | null;
  onAbrir: (ficha: Ficha) => void;
}) {
  const reincidencia = analisarReincidencia(historico, atual ?? null);
  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-[12px] font-medium tracking-[0.14em] text-[var(--accent-strong)] uppercase">
          {titulo}
        </h3>
        <span className="font-mono text-[12px] text-[var(--dim)]">
          {historico.length} intervenção(ões) registrada(s)
        </span>
      </div>
      <p
        role="status"
        className={`mt-2 border px-3 py-2 text-[13px] leading-relaxed ${
          reincidencia.mesmoTrecho
            ? "border-[#e5d3c3] bg-[#fdfaf5] text-[#7a5c44] dark:border-[var(--border)] dark:bg-[var(--surface2)] dark:text-[var(--text)]"
            : "border-[var(--border)] bg-[var(--surface2)]/50 text-[var(--dim)]"
        }`}
      >
        {reincidencia.mesmoTrecho ? <strong className="font-semibold">⚠ </strong> : null}
        {reincidencia.detalhe}
      </p>
      <ul className="mt-2 divide-y divide-[var(--border)]">
        {historico.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">
                {f.simulacao ? "SIMULAÇÃO · " : ""}
                {dataBr(f.dataServico)} · {f.tipoServico}
                {f.numeroRef ? ` · nº ${f.numeroRef}` : ""}
                {f.bairro ? ` · ${f.bairro}` : ""}
              </span>
              <span className="block font-mono text-[12px] text-[var(--dim)]">
                {f.ordemServico ? `OS ${f.ordemServico} · ` : ""}
                DN{fmt(f.diametroMm, 0)} {f.material} · {fmt(f.trechoM)} m · equipe {f.equipe || "—"}
                {f.fotos.length > 0 ? ` · ${f.fotos.length} foto(s)` : ""}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onAbrir(f)}
              aria-label={`Abrir cadastro de ${dataBr(f.dataServico)} em ${f.logradouro}`}
              className="min-h-9 border border-[var(--border)] px-3 text-[13px] font-normal"
            >
              Abrir
            </button>
          </li>
        ))}
      </ul>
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
                {v.qtd} cad. · {fmt(v.metros)} m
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


// Legenda de blocos como no modelo oficial: uma linha por peça distinta
// (tipo + DN + material). DN em par (ex.: 110/63) só aparece quando foi
// informado como par na própria peça — peças separadas nunca são fundidas
// numa falsa peça de transição.
function legendaPecas(pecas: Peca[]): { tipo: string; dn: string; material: string }[] {
  const vistos = new Set<string>();
  const linhas: { tipo: string; dn: string; material: string }[] = [];
  for (const p of pecas) {
    const tipo = p.tipo.trim().toUpperCase() === "TÊ" ? "TÊ B" : p.tipo;
    const chave = `${tipo}|${p.dn.trim()}|${p.material.trim()}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    linhas.push({ tipo, dn: p.dn.trim(), material: p.material.trim() });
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
          {form.simulacao ? (
            <p className="mt-2 inline-block border border-[#d9bda6] bg-[#faf3ec] px-2.5 py-1 text-[11px] font-semibold tracking-[0.18em] text-[#8a6d4f] uppercase">
              Simulação — registro fictício de teste
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border border-[#dbe7f1] bg-[#f2f8fc] px-4 py-3">
        <span className="text-[10px] font-medium tracking-[0.22em] text-[#93a5b5] uppercase">
          Tipo de serviço realizado
        </span>
        <span className="text-[16px] font-semibold tracking-wide text-[#33424f] uppercase">
          {tipoEfetivo(form)}
        </span>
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
        <CelulaFolha icone="documento" rotulo="Ordem de Serviço (OS)" valor={form.ordemServico} className="col-span-2" />
        <CelulaFolha icone="local" rotulo="Referência" valor={form.referencia} className="col-span-2" />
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
        {form.baseImportada ? (
          <span className="flex items-center gap-2">
            <svg width="32" height="8" aria-hidden="true"><line x1="1" y1="4" x2="31" y2="4" stroke="#9db3a8" strokeWidth="2" strokeDasharray="5 3" /></svg>
            Rede existente importada da base ({form.baseImportada.nomeArquivo})
          </span>
        ) : null}
        {edicaoTemAjuste(form.edicaoCroqui) ? (
          <span>Posicionamento ajustado manualmente no editor do croqui.</span>
        ) : null}
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-[#6b7c8c]">
        {form.geoFonte && num(form.utmE) > 0 ? (
          <>
            Coordenada da intervenção:{" "}
            <span className="font-mono font-medium text-[#43586c]">
              E {fmtCoord(num(form.utmE))} · N {fmtCoord(num(form.utmN))} UTM SIRGAS2000 24S
            </span>{" "}
            (lat {form.geoLat} · lon {form.geoLon}) — fonte:{" "}
            {form.geoFonte === "endereco"
              ? "busca pelo endereço (OpenStreetMap)"
              : form.geoFonte === "simulacao"
                ? "coordenadas fictícias da simulação de teste"
                : "coordenadas informadas (matrícula/sistema Embasa)"}
            {form.entorno ? "; via e edificações no traçado real (OpenStreetMap)." : "."}
          </>
        ) : (
          "Sem georreferenciamento — croqui esquemático, sem escala."
        )}
      </p>

      <div className="grid gap-x-6 md:grid-cols-2">
        <div>
          <TituloFolha icone="pecas">Legenda — tipos de peça</TituloFolha>
          <div className="overflow-x-auto border border-[#e6edf3]">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>Símbolo</th>
                  <th className={thCls}>Tipo de peça</th>
                  <th className={thCls}>Descrição</th>
                </tr>
              </thead>
              <tbody>
                {(form.pecasLista.length ? legendaPecas(form.pecasLista) : [{ tipo: "LUVA", dn: "", material: "" }]).map((p, i) => (
                  <tr key={i}>
                    <td className={tdCls}><SimboloPeca tipo={p.tipo} tamanho={0.9} /></td>
                    <td className={`${tdCls} font-medium whitespace-nowrap`}>
                      {simboloDaPeca(p.tipo).nome}{p.dn ? ` ${p.dn}` : ""}{p.material ? ` ${p.material}` : ""}
                    </td>
                    <td className={`${tdCls} normal-case`}>{simboloDaPeca(p.tipo).descricao}</td>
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

      <TituloFolha icone="observacao">Observação do administrativo</TituloFolha>
      <div className="border border-[#e6edf3] bg-[#fbfcfe] px-5 py-4">
        <p className="text-[13.5px] leading-relaxed font-normal whitespace-pre-wrap text-[#43586c]">
          {form.obsAdministrativo || "—"}
        </p>
      </div>

      {num(form.amarracaoMeioFioM) > 0 || form.amarracaoPontoFixo.trim() || num(form.amarracaoDistanciaM) > 0 ? (
        <>
          <TituloFolha icone="regua">Amarrações a pontos fixos</TituloFolha>
          <div className="overflow-x-auto border border-[#e6edf3]">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>Amarração</th>
                  <th className={thCls}>Distância</th>
                </tr>
              </thead>
              <tbody>
                {num(form.amarracaoMeioFioM) > 0 ? (
                  <tr>
                    <td className={tdCls}>Alinhamento predial / meio-fio</td>
                    <td className={`${tdCls} font-mono`}>{fmt(num(form.amarracaoMeioFioM))} m</td>
                  </tr>
                ) : null}
                {form.amarracaoPontoFixo.trim() || num(form.amarracaoDistanciaM) > 0 ? (
                  <tr>
                    <td className={tdCls}>{form.amarracaoPontoFixo || "Ponto fixo de referência"}</td>
                    <td className={`${tdCls} font-mono`}>
                      {num(form.amarracaoDistanciaM) > 0 ? `${fmt(num(form.amarracaoDistanciaM))} m` : "—"}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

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
              {["Peças", "Diâmetro", "Material", "Pavimento", "Referência",
                ...(form.pecasLista.some((p) => p.prof.trim()) ? ["Prof. (m)"] : []),
              ].map((h) => (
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
                {form.pecasLista.some((x) => x.prof.trim()) ? (
                  <td className={`${tdCls} font-mono`}>{p.prof || "—"}</td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form.fotos.length > 0 ? (
        <>
          <TituloFolha icone="observacao">Registro fotográfico da intervenção</TituloFolha>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {form.fotos.map((foto, i) => (
              <figure key={foto.id} className="border border-[#e6edf3] bg-[#fbfcfe]">
                {foto.url ? (
                  <img
                    src={foto.url}
                    alt={foto.legenda || `Foto ${i + 1} da intervenção em ${form.logradouro}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : null}
                <figcaption className="px-2.5 py-2 text-[11px] leading-relaxed text-[#6b7c8c]">
                  <span className="font-medium text-[#43586c]">
                    {foto.legenda || `Foto ${i + 1}`}
                  </span>
                  <br />
                  {dataHoraBr(foto.dataHora)}
                  {foto.lat !== 0 ? (
                    <>
                      <br />
                      <span className="font-mono">
                        GPS {foto.lat.toFixed(6)}, {foto.lon.toFixed(6)}
                      </span>
                    </>
                  ) : null}
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : null}

      {form.responsavelObra.trim() ? (
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-[#dbe7f1] pt-4">
          <div>
            <div className="text-[9.5px] font-medium tracking-[0.16em] text-[#93a5b5] uppercase">
              Responsável pela obra / fiscalização
            </div>
            <div className="mt-6 border-t border-[#b9c9d6] pt-1.5 text-[13px] font-medium text-[#33424f] uppercase">
              {form.responsavelObra}
              {form.responsavelFuncao.trim() ? (
                <span className="font-normal text-[#6b7c8c]"> · {form.responsavelFuncao}</span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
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
  const def = simboloDaPeca(tipo);
  const caixa = caixaSimbolo(def);
  const escala = Math.min(40 / (caixa.maxX - caixa.minX), 26 / (caixa.maxY - caixa.minY));
  const cx = 22 - ((caixa.minX + caixa.maxX) / 2) * escala;
  const cy = 15 + ((caixa.minY + caixa.maxY) / 2) * escala;
  return `<svg width="44" height="30" viewBox="0 0 44 30" xmlns="http://www.w3.org/2000/svg"><path d="${caminhoSvgSimbolo(def, cx, cy, escala)}" fill="none" stroke="#5f7d95" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function htmlFolhaOficial(form: Form, svgCroqui: string, fotosDataUrl?: Map<string, string>): string {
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
${form.simulacao ? `<div style="margin-top:14px;border:1px solid #d9bda6;background:#faf3ec;padding:8px 14px;font-size:11px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#8a6d4f">Simulação — registro fictício de teste</div>` : ""}
<div style="margin-top:18px;border:1px solid #dbe7f1;background:#f2f8fc;padding:10px 14px"><span style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#93a5b5">Tipo de serviço realizado&nbsp;&nbsp;</span><strong style="font-size:16px;text-transform:uppercase;color:#33424f">${e(tipoEfetivo(form))}</strong></div>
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
${celula("Ordem de Serviço (OS)", form.ordemServico, 2)}
${celula("Referência", form.referencia, 2)}
</div>
${titulo("Croqui da intervenção")}
<div class="croqui">${svgCroqui}</div>
<div class="legenda-croqui">Rede existente rotulada DN + material · trecho novo/substituído em destaque (${fmt(num(form.trechoM))} m) · círculo tracejado = área da intervenção · pontos A, B, A1, B1 identificados no desenho.${
    form.geoFonte && num(form.utmE) > 0
      ? `<br>Coordenada da intervenção: E ${fmtCoord(num(form.utmE))} · N ${fmtCoord(num(form.utmN))} UTM SIRGAS2000 24S (lat ${e(form.geoLat)} · lon ${e(form.geoLon)}) — fonte: ${form.geoFonte === "endereco" ? "busca pelo endereço (OpenStreetMap)" : "coordenadas informadas (matrícula/sistema Embasa)"}.`
      : "<br>Sem georreferenciamento — croqui esquemático, sem escala."
  }</div>
<div class="duas">
<div>${titulo("Legenda — tipos de peça")}
${tabela(["Símbolo", "Tipo de peça", "Descrição"], legendaPecas(form.pecasLista).map((p) => [simboloSvg(p.tipo), e(`${simboloDaPeca(p.tipo).nome}${p.dn ? ` ${p.dn}` : ""}${p.material ? ` ${p.material}` : ""}`), e(simboloDaPeca(p.tipo).descricao)]))}
</div>
<div>${titulo("Observação")}
<div class="obs">${e(form.observacoes || "—")}</div>
</div>
</div>
${titulo("Observação do administrativo")}
<div class="obs" style="min-height:0;justify-content:flex-start;text-align:left;text-transform:none">${e(form.obsAdministrativo || "—")}</div>
${num(form.amarracaoMeioFioM) > 0 || form.amarracaoPontoFixo.trim() || num(form.amarracaoDistanciaM) > 0
    ? `${titulo("Amarrações a pontos fixos")}${tabela(
        ["Amarração", "Distância"],
        [
          ...(num(form.amarracaoMeioFioM) > 0
            ? [["Alinhamento predial / meio-fio", `${fmt(num(form.amarracaoMeioFioM))} m`]]
            : []),
          ...(form.amarracaoPontoFixo.trim() || num(form.amarracaoDistanciaM) > 0
            ? [[
                e(form.amarracaoPontoFixo || "Ponto fixo de referência"),
                num(form.amarracaoDistanciaM) > 0 ? `${fmt(num(form.amarracaoDistanciaM))} m` : "—",
              ]]
            : []),
        ],
      )}`
    : ""}
${titulo("Pontos")}
${tabela(
    ["Nº peça", "Pontos", "Distância", "Coordenada", "Prof.", "Larg.", "Comp."],
    form.pontos.map((p) => [e(p.numeroPeca), e(p.pontos), e(p.distancia), e(p.coordenada), e(p.prof), e(p.larg), e(p.comp)]),
  )}
${titulo("Peças empregadas")}
${tabela(
    ["Peças", "Diâmetro", "Material", "Pavimento", "Referência",
      ...(form.pecasLista.some((p) => p.prof.trim()) ? ["Prof. (m)"] : [])],
    form.pecasLista.map((p) => [
      `${simboloSvg(p.tipo)} ${e(p.tipo)}`, e(p.dn), e(p.material), e(p.pavimento), e(p.referencia),
      ...(form.pecasLista.some((x) => x.prof.trim()) ? [e(p.prof)] : []),
    ]),
  )}
${form.fotos.length > 0
    ? `${titulo("Registro fotográfico da intervenção")}<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${form.fotos
        .map((foto, i) => {
          const src = fotosDataUrl?.get(foto.blobKey) ?? foto.url;
          return `<figure style="margin:0;border:1px solid #e6edf3;background:#fbfcfe">${src ? `<img src="${escaparHtml(src)}" alt="${e(foto.legenda || `Foto ${i + 1} da intervenção`)}" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block">` : ""}<figcaption style="padding:7px 9px;font-size:11px;color:#6b7c8c"><strong style="color:#43586c">${e(foto.legenda || `Foto ${i + 1}`)}</strong><br>${e(dataHoraBr(foto.dataHora))}${foto.lat !== 0 ? `<br><span style="font-family:monospace">GPS ${foto.lat.toFixed(6)}, ${foto.lon.toFixed(6)}</span>` : ""}</figcaption></figure>`;
        })
        .join("")}</div>`
    : ""}
${form.baseImportada ? `<div class="legenda-croqui" style="margin-top:14px">Camada de referência importada da base da Embasa: ${e(form.baseImportada.nomeArquivo)} (${form.baseImportada.totalEntidades} entidades, layers originais ${e(form.baseImportada.layers.slice(0, 8).join(", "))}).</div>` : ""}
${form.responsavelObra.trim()
    ? `<div style="margin-top:26px;border-top:1px solid #dbe7f1;padding-top:14px"><div style="font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#93a5b5">Responsável pela obra / fiscalização</div><div style="display:inline-block;margin-top:26px;border-top:1px solid #b9c9d6;padding-top:6px;font-size:13px;font-weight:600;text-transform:uppercase">${e(form.responsavelObra)}${form.responsavelFuncao.trim() ? ` <span style="font-weight:400;color:#6b7c8c">· ${e(form.responsavelFuncao)}</span>` : ""}</div></div>`
    : ""}
<footer><span>Controle de atualização cadastral de rede de água · Geoprocessamento — UMBO</span><span>${form.numeroSicar ? `SICAR ${e(form.numeroSicar)} · ` : ""}Folha ${e(form.folhaNumero || "—")} · ${e(form.escala || "SEM ESCALA")}</span></footer>
</body></html>`;
}
