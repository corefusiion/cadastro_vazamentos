// Melhorias 2/4/6/7/8/9: tipos compartilhados (foto, edição do croqui,
// base importada), alertas de qualidade e histórico por logradouro.

export interface FotoIntervencao {
  id: string;
  blobKey: string;
  url: string;
  legenda: string;
  /** ISO local "2026-12-15T10:32" (datetime-local) ou "" */
  dataHora: string;
  lat: number;
  lon: number;
  largura: number;
  altura: number;
  tamanhoKb: number;
}

export interface EdicaoCroqui {
  trechoInicioM: number;
  trechoFimM: number;
  trechoLateralM: number;
  /** Deslocamento ao longo da via (m) por índice de peça. */
  pecasM: number[];
  rotuloAoLongoM: number;
  rotuloLateralM: number;
  destaqueAoLongoM: number;
  destaqueLateralM: number;
  destaqueRaioExtraM: number;
}

export const edicaoVazia = (): EdicaoCroqui => ({
  trechoInicioM: 0,
  trechoFimM: 0,
  trechoLateralM: 0,
  pecasM: [],
  rotuloAoLongoM: 0,
  rotuloLateralM: 0,
  destaqueAoLongoM: 0,
  destaqueLateralM: 0,
  destaqueRaioExtraM: 0,
});

export const edicaoTemAjuste = (e: EdicaoCroqui | null | undefined): boolean =>
  !!e &&
  (e.trechoInicioM !== 0 ||
    e.trechoFimM !== 0 ||
    e.trechoLateralM !== 0 ||
    e.rotuloAoLongoM !== 0 ||
    e.rotuloLateralM !== 0 ||
    e.destaqueAoLongoM !== 0 ||
    e.destaqueLateralM !== 0 ||
    e.destaqueRaioExtraM !== 0 ||
    e.pecasM.some((v) => v !== 0));

export type ElementoEditavel =
  | "trecho-inicio"
  | "trecho-fim"
  | "trecho"
  | "peca"
  | "rotulo"
  | "destaque"
  | "ponto";

/** Aplica um arrasto (dx = ao longo da via em m, dy = lateral em m). */
export function aplicarArrastoEdicao(
  atual: EdicaoCroqui | null,
  elemento: ElementoEditavel,
  dxM: number,
  dyM: number,
  indicePeca = -1,
): EdicaoCroqui {
  const e: EdicaoCroqui = { ...(atual ?? edicaoVazia()), pecasM: [...(atual?.pecasM ?? [])] };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  if (elemento === "trecho-inicio") e.trechoInicioM = r2(e.trechoInicioM + dxM);
  else if (elemento === "trecho-fim") e.trechoFimM = r2(e.trechoFimM + dxM);
  else if (elemento === "trecho") {
    e.trechoInicioM = r2(e.trechoInicioM + dxM);
    e.trechoFimM = r2(e.trechoFimM + dxM);
    e.trechoLateralM = r2(e.trechoLateralM + dyM);
  } else if (elemento === "peca" && indicePeca >= 0) {
    while (e.pecasM.length <= indicePeca) e.pecasM.push(0);
    e.pecasM[indicePeca] = r2((e.pecasM[indicePeca] ?? 0) + dxM);
  } else if (elemento === "rotulo") {
    e.rotuloAoLongoM = r2(e.rotuloAoLongoM + dxM);
    e.rotuloLateralM = r2(e.rotuloLateralM + dyM);
  } else if (elemento === "destaque") {
    e.destaqueAoLongoM = r2(e.destaqueAoLongoM + dxM);
    e.destaqueLateralM = r2(e.destaqueLateralM + dyM);
  }
  return e;
}

// ---------- Base importada (DXF da rede existente) ----------

export interface EntidadeBase {
  tipo: "linha" | "polilinha" | "circulo" | "texto";
  layer: string;
  /** Pontos [x, y] em metros (UTM ou locais, conforme `coordenadas`). */
  pontos: [number, number][];
  fechada?: boolean;
  raio?: number;
  texto?: string;
  altura?: number;
  rotacao?: number;
}

export interface BaseImportada {
  nomeArquivo: string;
  importadoEm: string;
  coordenadas: "utm" | "locais";
  totalEntidades: number;
  ignoradas: number;
  truncado: boolean;
  layers: string[];
  entidades: EntidadeBase[];
  extensao: { minX: number; minY: number; maxX: number; maxY: number };
}

export function parseBaseImportada(json: string): BaseImportada | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as BaseImportada;
    if (!Array.isArray(parsed.entidades) || parsed.entidades.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Converte um ponto da base para UTM: se a base já está em UTM, mantém;
 * se está em coordenadas locais, ancora no centro da intervenção.
 */
export function pontoBaseParaUtm(
  base: BaseImportada,
  p: [number, number],
  centroUtm: [number, number] | null,
): [number, number] {
  if (base.coordenadas === "utm") return p;
  const cx = (base.extensao.minX + base.extensao.maxX) / 2;
  const cy = (base.extensao.minY + base.extensao.maxY) / 2;
  const [ox, oy] = centroUtm ?? [0, 0];
  return [ox + (p[0] - cx), oy + (p[1] - cy)];
}

// ---------- Alertas de qualidade (8) ----------

export interface FichaAlertavel {
  ordemServico: string;
  matriculaSS: string;
  tipoServico: string;
  material: string;
  diametroMm: number;
  trechoM: number;
  dataServico: string;
  redesExistentes: string;
  utmE: number;
  utmN: number;
  fotos: unknown[];
  simulacao?: boolean;
}

export interface AlertaQualidade {
  codigo: string;
  rotulo: string;
  detalhe: string;
}

export function alertasDaFicha(f: FichaAlertavel, hojeIso: string): AlertaQualidade[] {
  const alertas: AlertaQualidade[] = [];
  if (!(f.utmE > 0 && f.utmN > 0)) {
    alertas.push({
      codigo: "sem-geo",
      rotulo: "Sem georreferenciamento",
      detalhe: "Busque pelo endereço ou informe as coordenadas da matrícula para o croqui/DXF encaixarem na base.",
    });
  }
  if (!f.fotos || f.fotos.length === 0) {
    alertas.push({
      codigo: "sem-foto",
      rotulo: "Sem foto da intervenção",
      detalhe: "Anexe foto da vala aberta ou da peça instalada como evidência para a fiscalização.",
    });
  }
  if (!f.ordemServico.trim()) {
    alertas.push({
      codigo: "sem-os",
      rotulo: "Sem ordem de serviço",
      detalhe: "Informe o nº da OS da demanda.",
    });
  }
  if (!f.matriculaSS.trim()) {
    alertas.push({
      codigo: "sem-matricula",
      rotulo: "Sem matrícula/SS",
      detalhe: "Informe a matrícula ou o nº SS do cadastro.",
    });
  }
  const servico = f.tipoServico.toLowerCase();
  const dnsExistentes = [...f.redesExistentes.matchAll(/DN\s*(\d+(?:[.,]\d+)?)/gi)].map((m) =>
    Number((m[1] ?? "0").replace(",", ".")),
  );
  if (
    dnsExistentes.length > 0 &&
    f.diametroMm > 0 &&
    !dnsExistentes.includes(f.diametroMm) &&
    (servico.includes("substitui") || servico.includes("vazamento") || servico.includes("corre"))
  ) {
    alertas.push({
      codigo: "dn-incompativel",
      rotulo: `DN${f.diametroMm} não consta nas redes existentes`,
      detalhe: `Redes informadas: ${f.redesExistentes}. Confira se o DN/material da rede nova está correto ou atualize as redes existentes.`,
    });
  }
  if (servico.includes("substitui") && f.trechoM <= 0) {
    alertas.push({
      codigo: "trecho-zero",
      rotulo: "Substituição com trecho zero",
      detalhe: "Informe os metros de rede substituídos.",
    });
  }
  if (f.dataServico && hojeIso && f.dataServico > hojeIso) {
    alertas.push({
      codigo: "data-futura",
      rotulo: "Data do serviço no futuro",
      detalhe: `Data informada (${f.dataServico.split("-").reverse().join("/")}) é posterior a hoje.`,
    });
  }
  if (!f.dataServico) {
    alertas.push({
      codigo: "sem-data",
      rotulo: "Sem data do serviço",
      detalhe: "Informe a data em que o serviço foi executado.",
    });
  }
  return alertas;
}

// ---------- Histórico por logradouro (9) ----------

export function normalizarLogradouro(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(rua|r\.|avenida|av\.|travessa|tv\.|praca|alameda|estrada|rodovia|beco|ladeira)\s+/, "")
    .replace(/\bmons\b/g, "monsenhor")
    .replace(/\bdr\b/g, "doutor")
    .replace(/\bdra\b/g, "doutora")
    .replace(/\bpe\b/g, "padre")
    .replace(/\bprof\b/g, "professor")
    .replace(/\beng\b/g, "engenheiro")
    .replace(/\bcel\b/g, "coronel")
    .replace(/\bpres\b/g, "presidente")
    .replace(/\bsta\b/g, "santa")
    .replace(/\bsto\b/g, "santo")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface FichaHistorico {
  id: number;
  logradouro: string;
  numeroRef: string;
  bairro: string;
  tipoServico: string;
  dataServico: string;
  diametroMm: number;
  material: string;
  equipe: string;
  ordemServico: string;
  trechoM: number;
  utmE: number;
  utmN: number;
  simulacao: boolean;
}

export function historicoDoLogradouro<T extends FichaHistorico>(
  fichas: T[],
  logradouro: string,
  excluirId?: number | null,
): T[] {
  const alvo = normalizarLogradouro(logradouro);
  if (!alvo) return [];
  return fichas
    .filter((f) => f.id !== excluirId && normalizarLogradouro(f.logradouro) === alvo)
    .sort((a, b) => b.dataServico.localeCompare(a.dataServico) || b.id - a.id);
}

export interface Reincidencia {
  vazamentos: number;
  mesmoTrecho: boolean;
  detalhe: string;
}

export function analisarReincidencia<T extends FichaHistorico>(
  historico: T[],
  atual?: { numeroRef: string; utmE: number; utmN: number; tipoServico: string } | null,
): Reincidencia {
  const vaz = historico.filter((f) => f.tipoServico.toLowerCase().includes("vazamento"));
  let mesmoTrecho = false;
  if (atual) {
    mesmoTrecho = vaz.some((f) => {
      if (atual.numeroRef && f.numeroRef && atual.numeroRef.trim() === f.numeroRef.trim()) return true;
      if (atual.utmE > 0 && f.utmE > 0) {
        return Math.hypot(atual.utmE - f.utmE, atual.utmN - f.utmN) <= 30;
      }
      return false;
    });
  } else {
    // Sem ficha atual: dois vazamentos a até 30 m ou no mesmo número.
    for (let i = 0; i < vaz.length && !mesmoTrecho; i++) {
      for (let j = i + 1; j < vaz.length; j++) {
        const a = vaz[i] as T;
        const b = vaz[j] as T;
        if (a.numeroRef && a.numeroRef.trim() === b.numeroRef.trim()) mesmoTrecho = true;
        else if (a.utmE > 0 && b.utmE > 0 && Math.hypot(a.utmE - b.utmE, a.utmN - b.utmN) <= 30)
          mesmoTrecho = true;
      }
    }
  }
  const detalhe =
    vaz.length === 0
      ? "Nenhuma correção de vazamento anterior nesta rua."
      : mesmoTrecho
        ? `Reincidência no mesmo trecho: ${vaz.length} correção(ões) de vazamento anterior(es) a até 30 m ou no mesmo número.`
        : `${vaz.length} correção(ões) de vazamento anterior(es) nesta rua (trechos distintos).`;
  return { vazamentos: vaz.length, mesmoTrecho, detalhe };
}
