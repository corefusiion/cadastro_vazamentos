// Símbolos técnicos padrão CAD das peças de rede de água, com a geometria
// real dos blocos do DWG oficial da Embasa (folha 150460, Rua Mons. Gaspar
// Sadoc): TE, TE_B, LUVA, REDUCAO, REGISTRO, VALVULA, HIDRANTE, CAP,
// CRUZETA, CURVA_90_B, CURVA_45_B, CURVA_22_F, DESCARGA e FERRULLE,
// extraídos do arquivo modelo (pontos e "bulges" das LWPOLYLINEs, na
// unidade do bloco — inseridos em escala 1 no desenho UTM).
// A mesma geometria alimenta a legenda da folha, o croqui (SVG) e os
// blocos do DXF exportado, para o símbolo ser idêntico nos três lugares.
// ADAPTADOR e TUBO não têm bloco próprio no modelo: seguem o desenho
// técnico usual (retângulo sobre a linha; linha da tubulação).

export type EntidadeSimbolo =
  | { tipo: "polilinha"; pontos: [number, number][]; bulges: number[] }
  | { tipo: "circulo"; centro: [number, number]; raio: number }
  | { tipo: "arco"; centro: [number, number]; raio: number; iniGraus: number; fimGraus: number }
  | { tipo: "linha"; de: [number, number]; para: [number, number] };

export interface SimboloPecaDef {
  /** Nome do bloco no padrão Embasa (ex.: CURVA_90_B). */
  bloco: string;
  /** Nome como aparece na legenda da folha (ex.: CURVA 90). */
  nome: string;
  descricao: string;
  entidades: EntidadeSimbolo[];
}

const poli = (pontos: [number, number][], bulges: number[] = []): EntidadeSimbolo => ({
  tipo: "polilinha",
  pontos,
  bulges,
});

export const SIMBOLOS: Record<string, SimboloPecaDef> = {
  TE: {
    bloco: "TE", nome: "TÊ",
    descricao: "Derivação em T da rede",
    entidades: [
      poli([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 2], [1, 3], [-1, 3], [0, 2], [0, 0], [-2, 0], [-3, 1], [-3, -1], [-2, 0], [2, 0], [3, -1], [3, 1], [2, 0]], [0, 2.0798, -3, -0.0468, 0, 0.4142, -1, 0.4142, 0, 0, 0.4142, -1, 0.4142, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  TE_B: {
    bloco: "TE_B", nome: "TÊ B",
    descricao: "Derivação em T da rede (bloco TE_B do padrão Embasa)",
    entidades: [
      poli([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 2], [1, 3], [-1, 3], [0, 2], [0, 0], [-2, 0], [-3, 1], [-3, -1], [-2, 0], [2, 0], [3, -1], [3, 1], [2, 0]], [0, 2.0798, -3, -0.0468, 0, 0.4142, -1, 0.4142, 0, 0, 0.4142, -1, 0.4142, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  REDUCAO: {
    bloco: "REDUCAO", nome: "REDUÇÃO",
    descricao: "Redução de diâmetro da rede",
    entidades: [
      poli([[-3.4641, -2], [-3.4641, 2], [0, 0]]),
    ],
  },
  REGISTRO: {
    bloco: "REGISTRO", nome: "REGISTRO",
    descricao: "Registro de manobra — abre e fecha o trecho da rede",
    entidades: [
      poli([[0, -2], [0, 2], [0, -2], [0, 2.5], [0, 0], [-2.5, 0], [2.5, 0], [0, 0], [0, -2.5]], [1, 1, 0, 0, 0, 0, 0, 0, 0]),
      poli([[0, -2], [0, 2]], [1, 1]),
    ],
  },
  VALVULA: {
    bloco: "VALVULA", nome: "VÁLVULA",
    descricao: "Válvula de bloqueio e manobra da rede",
    entidades: [
      poli([[-1.4142, -1.4142], [1.4142, 1.4142], [-1.4142, -1.4142], [1.4142, -1.4142], [-1.4142, 1.4142], [1.4142, 1.4142]], [1, 1, 0, 0, 0, 0]),
    ],
  },
  HIDRANTE: {
    bloco: "HIDRANTE", nome: "HIDRANTE",
    descricao: "Hidrante de coluna",
    entidades: [
      poli([[0, -2], [0, 2], [0, 1.8], [0.8718, 1.8], [0, 1.8], [0, 1.6], [1.2, 1.6], [0, 1.6], [0, 1.4], [1.4283, 1.4], [0, 1.4], [0, 1.2], [1.6, 1.2], [0, 1.2], [0, 1], [1.7321, 1], [0, 1], [0, 0.8], [1.833, 0.8], [0, 0.8], [0, 0.6], [1.9079, 0.6], [0, 0.6], [0, 0.4], [1.9596, 0.4], [0, 0.4], [0, 0.2], [1.99, 0.2], [0, 0.2], [0, 0], [2, 0], [-2, 0], [0, 0], [0, -0.2], [-1.99, -0.2], [0, -0.2], [0, -0.4], [-1.9596, -0.4], [0, -0.4], [0, -0.6], [-1.9079, -0.6], [0, -0.6], [0, -0.8], [-1.833, -0.8], [0, -0.8], [0, -1], [-1.7321, -1], [0, -1], [0, -1.2], [-1.6, -1.2], [0, -1.2], [0, -1.4], [-1.4283, -1.4], [0, -1.4], [0, -1.6], [-1.2, -1.6], [0, -1.6], [0, -1.8], [-0.8718, -1.8], [0, -1.8], [0, -2], [0, 2], [-2, 0]], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4142, 0.4142]),
    ],
  },
  CAP: {
    bloco: "CAP", nome: "CAP",
    descricao: "Cap — fechamento de ponta de rede",
    entidades: [
      poli([[-2, -2], [0, -2], [0, 2], [-2, 2], [0, 2], [0, -2]]),
    ],
  },
  CRUZETA: {
    bloco: "CRUZETA", nome: "CRUZETA",
    descricao: "Cruzeta — derivação em cruz, quatro saídas",
    entidades: [
      poli([[0, 0], [-2, 0], [-3, 1], [-3, -1], [-2, 0], [2, 0], [3, -1], [3, 1], [2, 0], [0, 0], [0, 2], [1, 3], [-1, 3], [0, 2], [0, -2], [-1, -3], [1, -3], [0, -2]], [0, 0.4142, -1, 0.4142, 0, 0.4142, -1, 0.4142, 0, 0, 0.4142, -1, 0.4142, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  LUVA: {
    bloco: "LUVA", nome: "LUVA",
    descricao: "Luva — junção de dois tubos de mesmo diâmetro",
    entidades: [
      poli([[0, 0], [1, 0], [2, -1], [2, 1], [1, 0], [-1, 0], [-2, 1], [-2, -1], [-1, 0]], [0, 0.4142, -1, 0.4142, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  CURVA_90_B: {
    bloco: "CURVA_90_B", nome: "CURVA 90",
    descricao: "Curva de 90° — mudança de direção da rede",
    entidades: [
      poli([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, -2], [-1, -3], [1, -3], [0, -2], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [-2, 0], [-3, 1], [-3, -1], [-2, 0]], [0, 2.0798, -3, -0.0468, 0, 0.4142, -1, 0.4142, 0, 0, -0.0468, -3, -0.0468, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  CURVA_45_B: {
    bloco: "CURVA_45_B", nome: "CURVA 45",
    descricao: "Curva de 45° — mudança de direção da rede",
    entidades: [
      poli([[0, 0], [1.4142, -1.4142], [1.4142, -2.8284], [2.8284, -1.4142], [1.4142, -1.4142], [0, 0], [-2, 0], [-3, 1], [-3, -1], [-2, 0]], [0, 0.4142, -1, 0.4142, 0, 0, 0.4142, -1, 0.4142, 0]),
    ],
  },
  CURVA_22_F: {
    bloco: "CURVA_22_F", nome: "CURVA 22",
    descricao: "Curva de 22°30′ — mudança de direção da rede",
    entidades: [
      poli([[0, 0], [-2, 0], [-2, 1], [-2, -1], [-2, 0], [0, 0], [1.8544, -0.7492], [2.2451, 0.1713], [1.8544, -0.7492], [1.4798, -1.6764], [1.8544, -0.7492]]),
    ],
  },
  DESCARGA: {
    bloco: "DESCARGA", nome: "DESCARGA",
    descricao: "Descarga da rede — drenagem e limpeza do trecho",
    entidades: [
      poli([[0, 0], [-1, 0.0014], [-1, 2.0014], [0, 2.0014], [-2, 2.0014], [-1, 2.0014], [-1, -1.9986], [-2, -1.9986], [0, -1.9986], [-1, -1.9986], [-1, 0.0014], [0, 0], [0, 1], [0, -1], [0, 0], [1, 0.0014], [3, 0.0014], [1, 0.0014]], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0]),
    ],
  },
  FERRULLE: {
    bloco: "FERRULLE", nome: "FERRULE",
    descricao: "Ferrule — tomada do ramal predial na rede",
    entidades: [
      poli([[-0.1629, 0.2747], [-0.2549, 0.2615], [-0.3615, 0.2286], [-0.4909, 0.1889], [-0.6234, 0.1211], [-0.6521, 0.0988], [-0.6776, 0.067], [-0.6935, 0.013], [-0.6967, -0.0506], [-0.6839, -0.0888], [-0.6648, -0.1238], [-0.6202, -0.1683], [-0.547, -0.216], [-0.4324, -0.2605], [-0.3114, -0.2955], [-0.2063, -0.305], [-0.1299, -0.3082], [0.042, -0.3082]]),
      { tipo: "circulo", centro: [-0.614, 0], raio: 0.043 },
      { tipo: "circulo", centro: [0.0034, 0.0025], raio: 0.2013 },
      poli([[0.188, 0.1912], [-0.0081, 0.261], [-0.1922, 0.1717], [-0.2507, -0.0461], [-0.1586, -0.1992], [0.0315, -0.2547], [0.1949, -0.1714], [0.2613, 0.024], [0.188, 0.1912]]),
      { tipo: "arco", centro: [0.0015, 0.0034], raio: 0.2942, iniGraus: 123.1935, fimGraus: 56.8944 },
      poli([[0.163, 0.2747], [0.255, 0.2615], [0.3617, 0.2286], [0.491, 0.1889], [0.6236, 0.1211], [0.6522, 0.0988], [0.6777, 0.067], [0.6936, 0.013], [0.6968, -0.0506], [0.684, -0.0888], [0.6649, -0.1238], [0.6204, -0.1683], [0.5472, -0.216], [0.4325, -0.2605], [0.3115, -0.2955], [0.2065, -0.305], [0.13, -0.3082], [-0.0419, -0.3082]]),
      { tipo: "circulo", centro: [0.6066, 0], raio: 0.043 },
      poli([[-0.1596, 0.1876], [-0.1596, 0.4636], [0.1622, 0.4636], [0.1622, 0.2004]]),
      { tipo: "linha", de: [0.0021, 0.0728], para: [0.0717, -0.0099] },
      { tipo: "linha", de: [0.0021, 0.0728], para: [0, 0] },
      { tipo: "linha", de: [-0.0028, -0.0727], para: [-0.0724, 0.01] },
      { tipo: "linha", de: [0, 0], para: [-0.0724, 0.01] },
      { tipo: "linha", de: [0.0717, -0.0099], para: [-0.0028, -0.0727] },
      { tipo: "linha", de: [0, 0], para: [0.0717, -0.0099] },
      { tipo: "linha", de: [0, 0], para: [-0.0028, -0.0727] },
      { tipo: "linha", de: [-0.0724, 0.01], para: [0.0021, 0.0728] },
    ],
  },
  ADAPTADOR: {
    bloco: "ADAPTADOR", nome: "ADAPTADOR",
    descricao: "Adaptador — transição entre materiais ou tipos de junta",
    entidades: [
      { tipo: "linha", de: [-3, 0], para: [3, 0] },
      poli([[-1, -0.8], [1, -0.8], [1, 0.8], [-1, 0.8], [-1, -0.8]]),
    ],
  },
  TUBO: {
    bloco: "TUBO", nome: "TUBO",
    descricao: "Tubo — trecho de tubulação nova/substituída",
    entidades: [{ tipo: "linha", de: [-3, 0], para: [3, 0] }],
  },
};

/** Resolve o tipo de peça da ficha para o símbolo/bloco do padrão. */
export function simboloDaPeca(tipo: string): SimboloPecaDef {
  const t = tipo.trim().toUpperCase();
  if (t.startsWith("LUVA")) return SIMBOLOS.LUVA as SimboloPecaDef;
  if (t.startsWith("ADAPTADOR")) return SIMBOLOS.ADAPTADOR as SimboloPecaDef;
  if (t.startsWith("REDU")) return SIMBOLOS.REDUCAO as SimboloPecaDef;
  if (t === "TÊ B" || t === "TE_B" || t === "TE B") return SIMBOLOS.TE_B as SimboloPecaDef;
  if (t.startsWith("TÊ") || t.startsWith("TE")) return SIMBOLOS.TE as SimboloPecaDef;
  if (t.startsWith("TUBO")) return SIMBOLOS.TUBO as SimboloPecaDef;
  if (t.startsWith("REGISTRO")) return SIMBOLOS.REGISTRO as SimboloPecaDef;
  if (t.startsWith("VÁLVULA") || t.startsWith("VALVULA")) return SIMBOLOS.VALVULA as SimboloPecaDef;
  if (t.startsWith("HIDRANTE")) return SIMBOLOS.HIDRANTE as SimboloPecaDef;
  if (t.startsWith("CAP")) return SIMBOLOS.CAP as SimboloPecaDef;
  if (t.startsWith("CRUZETA")) return SIMBOLOS.CRUZETA as SimboloPecaDef;
  if (t.startsWith("CURVA 90") || t.startsWith("CURVA_90")) return SIMBOLOS.CURVA_90_B as SimboloPecaDef;
  if (t.startsWith("CURVA 45") || t.startsWith("CURVA_45")) return SIMBOLOS.CURVA_45_B as SimboloPecaDef;
  if (t.startsWith("CURVA 22") || t.startsWith("CURVA_22")) return SIMBOLOS.CURVA_22_F as SimboloPecaDef;
  if (t.startsWith("DESCARGA")) return SIMBOLOS.DESCARGA as SimboloPecaDef;
  if (t.startsWith("FERRU")) return SIMBOLOS.FERRULLE as SimboloPecaDef;
  return SIMBOLOS.LUVA as SimboloPecaDef;
}

/** Caixa envolvente da geometria do símbolo (unidades do bloco). */
export function caixaSimbolo(def: SimboloPecaDef): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const incluir = (x: number, y: number) => {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  };
  for (const e of def.entidades) {
    if (e.tipo === "polilinha") e.pontos.forEach(([x, y]) => incluir(x, y));
    else if (e.tipo === "linha") { incluir(...e.de); incluir(...e.para); }
    else {
      incluir(e.centro[0] - e.raio, e.centro[1] - e.raio);
      incluir(e.centro[0] + e.raio, e.centro[1] + e.raio);
    }
  }
  // Arcos de bulge podem passar um pouco dos vértices: margem de respiro.
  const mx = Math.max(0.35, (maxX - minX) * 0.12);
  const my = Math.max(0.35, (maxY - minY) * 0.12);
  return { minX: minX - mx, minY: minY - my, maxX: maxX + mx, maxY: maxY + my };
}

/**
 * Caminho SVG da geometria do símbolo, já em coordenadas de tela:
 * centro (cx, cy), escala em px por unidade do bloco e rotação em graus
 * (sentido do desenho: positivo = anti-horário no plano, como no CAD).
 * Os "bulges" viram arcos SVG com o raio e os flags corretos.
 */
export function caminhoSvgSimbolo(
  def: SimboloPecaDef,
  cx: number,
  cy: number,
  escala: number,
  rotacaoGraus = 0,
): string {
  const rad = (rotacaoGraus * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sen = Math.sin(rad);
  const px = (x: number, y: number): [number, number] => [
    cx + escala * (x * cos - y * sen),
    cy - escala * (x * sen + y * cos),
  ];
  const f = (v: number) => Math.round(v * 100) / 100;
  const partes: string[] = [];
  for (const e of def.entidades) {
    if (e.tipo === "linha") {
      const [x1, y1] = px(...e.de);
      const [x2, y2] = px(...e.para);
      partes.push(`M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}`);
    } else if (e.tipo === "circulo") {
      const [x, y] = px(...e.centro);
      const r = escala * e.raio;
      partes.push(
        `M${f(x - r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)}`,
      );
    } else if (e.tipo === "arco") {
      const passos = 24;
      let ini = e.iniGraus;
      let fim = e.fimGraus;
      if (fim < ini) fim += 360;
      for (let i = 0; i <= passos; i++) {
        const ang = ((ini + ((fim - ini) * i) / passos) * Math.PI) / 180;
        const [x, y] = px(
          e.centro[0] + e.raio * Math.cos(ang),
          e.centro[1] + e.raio * Math.sin(ang),
        );
        partes.push(`${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`);
      }
    } else {
      e.pontos.forEach(([x, y], i) => {
        const [sx, sy] = px(x, y);
        if (i === 0) {
          partes.push(`M${f(sx)} ${f(sy)}`);
          return;
        }
        const bulge = e.bulges[i - 1] ?? 0;
        const anterior = e.pontos[i - 1] as [number, number];
        const corda = Math.hypot(x - anterior[0], y - anterior[1]);
        if (Math.abs(bulge) < 1e-9 || corda < 1e-9) {
          partes.push(`L${f(sx)} ${f(sy)}`);
        } else {
          const raio = (corda * (1 + bulge * bulge)) / (4 * Math.abs(bulge));
          const anguloIncluido = Math.abs(4 * Math.atan(bulge));
          const arcoMaior = anguloIncluido > Math.PI ? 1 : 0;
          // Bulge positivo = arco anti-horário no plano CAD = horário na tela.
          const varredura = bulge > 0 ? 1 : 0;
          partes.push(
            `A${f(escala * raio)} ${f(escala * raio)} 0 ${arcoMaior} ${varredura} ${f(sx)} ${f(sy)}`,
          );
        }
      });
    }
  }
  return partes.join(" ");
}

