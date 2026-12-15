// Interpretação da tabela de demandas colada (Excel/planilha, com
// tabulações) ou em CSV (separador ; ou ,) para a geração em lote.
//
// Colunas esperadas, nesta ordem quando não há cabeçalho:
//   ordem de serviço | logradouro | número do imóvel | bairro |
//   referência | serviço executado | matrícula | equipe | data | observação
// Com cabeçalho, as colunas são reconhecidas pelo nome (aceita variações
// como "OS", "Rua", "Nº", "Serviço", "Matrícula/SS", "Obs.").

export interface LinhaLote {
  ordemServico: string;
  logradouro: string;
  numero: string;
  bairro: string;
  referencia: string;
  servico: string;
  matricula: string;
  equipe: string;
  data: string; // ISO (aaaa-mm-dd) ou ""
  observacao: string;
}

export const linhaLoteVazia = (): LinhaLote => ({
  ordemServico: "",
  logradouro: "",
  numero: "",
  bairro: "",
  referencia: "",
  servico: "",
  matricula: "",
  equipe: "",
  data: "",
  observacao: "",
});

type ChaveLinha = keyof LinhaLote;

const ORDEM_POSICIONAL: ChaveLinha[] = [
  "ordemServico",
  "logradouro",
  "numero",
  "bairro",
  "referencia",
  "servico",
  "matricula",
  "equipe",
  "data",
  "observacao",
];

const semAcento = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function chaveDoCabecalho(celula: string): ChaveLinha | null {
  const c = semAcento(celula).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!c) return null;
  if (c === "os" || c.includes("ordem") || c.includes("ordem de servico")) return "ordemServico";
  if (c.includes("logradouro") || c === "rua" || c === "endereco" || c.includes("endereco")) return "logradouro";
  if (
    c === "numero" || c === "num" || c === "n" || c.includes("numero do imovel") ||
    c.includes("numero imovel") || c.includes("imovel") || c === "n do imovel"
  ) return "numero";
  if (c.includes("bairro") || c.includes("localidade")) return "bairro";
  if (c.includes("referencia") || c === "ref") return "referencia";
  if (c.includes("servico")) return "servico";
  if (c.includes("matricula") || c === "ss") return "matricula";
  if (c.includes("equipe")) return "equipe";
  if (c.includes("data")) return "data";
  if (c.includes("observa") || c === "obs") return "observacao";
  return null;
}

/** Divide uma linha CSV respeitando aspas ("" escapa a aspa). */
function dividirCsv(linha: string, separador: string): string[] {
  const celulas: string[] = [];
  let atual = "";
  let emAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i] ?? "";
    if (emAspas) {
      if (ch === '"') {
        if (linha[i + 1] === '"') {
          atual += '"';
          i++;
        } else {
          emAspas = false;
        }
      } else {
        atual += ch;
      }
    } else if (ch === '"') {
      emAspas = true;
    } else if (ch === separador) {
      celulas.push(atual);
      atual = "";
    } else {
      atual += ch;
    }
  }
  celulas.push(atual);
  return celulas.map((c) => c.trim());
}

/** "02/10/2026" ou "2026-10-02" -> "2026-10-02"; inválida -> "". */
export function normalizarData(texto: string): string {
  const t = texto.trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const br = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (br) {
    const dia = (br[1] ?? "").padStart(2, "0");
    const mes = (br[2] ?? "").padStart(2, "0");
    let ano = br[3] ?? "";
    if (ano.length === 2) ano = `20${ano}`;
    const d = Number(dia);
    const m = Number(mes);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) return `${ano}-${mes}-${dia}`;
  }
  return "";
}

export interface ResultadoParseLote {
  linhas: LinhaLote[];
  /** Descrição de como a tabela foi interpretada (para mostrar ao usuário). */
  descricao: string;
}

export function interpretarTabela(texto: string): ResultadoParseLote {
  const brutas = texto
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => l.trim() !== "");
  if (brutas.length === 0) return { linhas: [], descricao: "" };

  const primeira = brutas[0] ?? "";
  const separador = primeira.includes("\t")
    ? "\t"
    : (primeira.split(";").length >= primeira.split(",").length ? ";" : ",");
  const nomeSeparador =
    separador === "\t" ? "tabulações (colar do Excel)" : separador === ";" ? "CSV com ;" : "CSV com ,";

  const grade = brutas.map((l) =>
    separador === "\t" ? l.split("\t").map((c) => c.trim()) : dividirCsv(l, separador),
  );

  // Cabeçalho: primeira linha com pelo menos 2 células reconhecidas.
  const cabecalho = (grade[0] ?? []).map(chaveDoCabecalho);
  const reconhecidas = cabecalho.filter(Boolean).length;
  const temCabecalho = reconhecidas >= 2;
  const mapa: (ChaveLinha | null)[] = temCabecalho ? cabecalho : ORDEM_POSICIONAL;
  const dados = temCabecalho ? grade.slice(1) : grade;

  const linhas: LinhaLote[] = [];
  for (const celulas of dados) {
    if (celulas.every((c) => !c)) continue;
    const linha = linhaLoteVazia();
    celulas.forEach((valor, i) => {
      const chave = mapa[i];
      if (chave && valor) linha[chave] = valor;
    });
    linha.data = normalizarData(linha.data);
    linhas.push(linha);
  }

  return {
    linhas,
    descricao:
      `${linhas.length} linha(s) interpretada(s) — ${nomeSeparador}` +
      (temCabecalho
        ? ", colunas reconhecidas pelo cabeçalho."
        : ", sem cabeçalho (ordem: OS, logradouro, número, bairro, referência, serviço, matrícula, equipe, data, observação)."),
  };
}

/** Problemas que impedem gerar a linha (erros) e avisos (não impedem). */
export function validarLinhaLote(
  linha: LinhaLote,
  osExistentes: Set<string>,
  osDoLote: Map<string, number>,
): { erros: string[]; avisos: string[] } {
  const erros: string[] = [];
  const avisos: string[] = [];
  if (!linha.logradouro.trim()) erros.push("sem logradouro");
  if (!linha.ordemServico.trim()) avisos.push("sem ordem de serviço");
  if (!linha.bairro.trim()) avisos.push("sem bairro (a busca do endereço fica menos precisa)");
  if (!linha.numero.trim()) avisos.push("sem número do imóvel");
  const os = linha.ordemServico.trim().toLowerCase();
  if (os && osExistentes.has(os)) avisos.push("OS já existe nos cadastros executados");
  if (os && (osDoLote.get(os) ?? 0) > 1) avisos.push("OS repetida no lote");
  return { erros, avisos };
}
