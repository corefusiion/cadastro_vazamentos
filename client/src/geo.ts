// Georreferenciamento: conversão lat/lon <-> UTM SIRGAS2000 (fuso 24S,
// meridiano central -39°) e geometria da rede ao longo da via real.
// SIRGAS2000 usa o elipsoide GRS80; para fins de cadastro ele coincide
// com o WGS84 do OpenStreetMap a menos de centímetros.

export interface ViaEntorno {
  nome: string;
  tipo: string;
  /** Pontos [E, N] em UTM (metros). */
  pontos: [number, number][];
}

export interface EdificacaoEntorno {
  pontos: [number, number][];
}

export interface Entorno {
  vias: ViaEntorno[];
  edificacoes: EdificacaoEntorno[];
}

export type GeoFonte = "" | "endereco" | "informada" | "simulacao";

const A = 6378137.0; // semieixo maior GRS80
const F = 1 / 298.257222101;
const K0 = 0.9996;
const LON0 = (-39 * Math.PI) / 180; // fuso 24S
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);

export function latLonParaUtm(latGraus: number, lonGraus: number): { e: number; n: number } {
  const lat = (latGraus * Math.PI) / 180;
  const lon = (lonGraus * Math.PI) / 180;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);
  const nRad = A / Math.sqrt(1 - E2 * sinLat * sinLat);
  const t = tanLat * tanLat;
  const c = EP2 * cosLat * cosLat;
  const aTerm = (lon - LON0) * cosLat;
  const m =
    A *
    ((1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256) * lat -
      ((3 * E2) / 8 + (3 * E2 * E2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * lat) +
      ((15 * E2 * E2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * lat) -
      ((35 * E2 ** 3) / 3072) * Math.sin(6 * lat));
  const e =
    500000 +
    K0 *
      nRad *
      (aTerm +
        ((1 - t + c) * aTerm ** 3) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * EP2) * aTerm ** 5) / 120);
  const n =
    10000000 +
    K0 *
      (m +
        nRad *
          tanLat *
          (aTerm ** 2 / 2 +
            ((5 - t + 9 * c + 4 * c * c) * aTerm ** 4) / 24 +
            ((61 - 58 * t + t * t + 600 * c - 330 * EP2) * aTerm ** 6) / 720));
  return { e, n };
}

export function utmParaLatLon(e: number, n: number): { lat: number; lon: number } {
  const m = (n - 10000000) / K0;
  const mu = m / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const fp =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const sinFp = Math.sin(fp);
  const cosFp = Math.cos(fp);
  const tanFp = Math.tan(fp);
  const c1 = EP2 * cosFp * cosFp;
  const t1 = tanFp * tanFp;
  const n1 = A / Math.sqrt(1 - E2 * sinFp * sinFp);
  const r1 = (A * (1 - E2)) / (1 - E2 * sinFp * sinFp) ** 1.5;
  const d = (e - 500000) / (n1 * K0);
  const lat =
    fp -
    ((n1 * tanFp) / r1) *
      (d ** 2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d ** 6) / 720);
  const lon =
    LON0 +
    (d -
      ((1 + 2 * t1 + c1) * d ** 3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 8 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d ** 5) / 120) /
      cosFp;
  return { lat: (lat * 180) / Math.PI, lon: (lon * 180) / Math.PI };
}

/** Converte o entorno vindo do servidor ([lat, lon]) para UTM ([E, N]). */
export function entornoParaUtm(bruto: {
  vias: { nome: string; tipo: string; pontos: [number, number][] }[];
  edificacoes: { pontos: [number, number][] }[];
}): Entorno {
  const conv = (pontos: [number, number][]): [number, number][] =>
    pontos.map(([lat, lon]) => {
      const { e, n } = latLonParaUtm(lat, lon);
      return [Math.round(e * 100) / 100, Math.round(n * 100) / 100];
    });
  return {
    vias: bruto.vias.map((v) => ({ nome: v.nome, tipo: v.tipo, pontos: conv(v.pontos) })),
    edificacoes: bruto.edificacoes.map((ed) => ({ pontos: conv(ed.pontos) })),
  };
}

export function parseEntorno(json: string): Entorno | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Entorno;
    if (!Array.isArray(parsed.vias) || !Array.isArray(parsed.edificacoes)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Largura aproximada da via (m) pelo tipo OSM — só para desenho. */
export function larguraVia(tipo: string): number {
  switch (tipo) {
    case "motorway":
    case "trunk":
      return 16;
    case "primary":
      return 14;
    case "secondary":
      return 12;
    case "tertiary":
      return 10;
    case "residential":
    case "unclassified":
    case "living_street":
      return 8;
    case "service":
      return 5;
    case "pedestrian":
      return 4;
    default:
      return 2.5;
  }
}

export interface GeometriaRede {
  /** Ponto da intervenção projetado na via (ou o próprio centro). */
  proj: [number, number];
  /** Direção unitária da via no ponto. */
  dir: [number, number];
  /** Perpendicular unitária (esquerda da direção). */
  perp: [number, number];
  /** Ângulo da via em graus (para rótulos), normalizado p/ leitura. */
  anguloGraus: number;
  /** Nome da via mais próxima ("" se nenhuma). */
  nomeVia: string;
  /** Distância do centro até a via (m). */
  distanciaVia: number;
  /** Via mais próxima (para a rede seguir a curva da rua). */
  via: ViaEntorno | null;
  /** Distância ao longo da via (m desde o 1º vértice) do ponto projetado. */
  arcoProj: number;
}

/**
 * Encontra a via mais próxima do centro e a direção dela no ponto —
 * a rede é desenhada ao longo dessa via, no traçado real da rua.
 * Sem entorno/vias, devolve a direção leste (croqui esquemático).
 */
export function geometriaRede(entorno: Entorno | null, centro: [number, number]): GeometriaRede {
  let melhor: {
    proj: [number, number];
    dir: [number, number];
    dist: number;
    nome: string;
    via: ViaEntorno;
    arco: number;
  } | null = null;
  if (entorno) {
    for (const via of entorno.vias) {
      let arco = 0;
      for (let i = 0; i + 1 < via.pontos.length; i++) {
        const p1 = via.pontos[i] as [number, number];
        const p2 = via.pontos[i + 1] as [number, number];
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const comp = Math.hypot(dx, dy);
        if (comp < 0.1) continue;
        const t = Math.min(
          1,
          Math.max(0, ((centro[0] - p1[0]) * dx + (centro[1] - p1[1]) * dy) / (comp * comp)),
        );
        const proj: [number, number] = [p1[0] + t * dx, p1[1] + t * dy];
        const dist = Math.hypot(centro[0] - proj[0], centro[1] - proj[1]);
        if (!melhor || dist < melhor.dist) {
          melhor = {
            proj,
            dir: [dx / comp, dy / comp],
            dist,
            nome: via.nome,
            via,
            arco: arco + t * comp,
          };
        }
        arco += comp;
      }
    }
  }
  if (!melhor) {
    return {
      proj: centro,
      dir: [1, 0],
      perp: [0, 1],
      anguloGraus: 0,
      nomeVia: "",
      distanciaVia: 0,
      via: null,
      arcoProj: 0,
    };
  }
  let [dx, dy] = melhor.dir;
  if (dx < 0) {
    dx = -dx;
    dy = -dy;
  }
  return {
    proj: melhor.proj,
    dir: [dx, dy],
    perp: [-dy, dx],
    anguloGraus: (Math.atan2(dy, dx) * 180) / Math.PI,
    nomeVia: melhor.nome,
    distanciaVia: melhor.dist,
    via: melhor.via,
    arcoProj: melhor.arco,
  };
}

/**
 * Pontos ao longo da via real entre `deM` e `ateM` (metros a partir do
 * ponto da intervenção, seguindo a curva da rua), com deslocamento
 * lateral. Sem via, devolve a reta esquemática. Além dos extremos da
 * via mapeada, prolonga em linha reta.
 */
export function caminhoAoLongoVia(
  geo: GeometriaRede,
  deM: number,
  ateM: number,
  lateralM: number,
): [number, number][] {
  if (!geo.via) {
    const ponto = (m: number): [number, number] => [
      geo.proj[0] + geo.dir[0] * m + geo.perp[0] * lateralM,
      geo.proj[1] + geo.dir[1] * m + geo.perp[1] * lateralM,
    ];
    return [ponto(deM), ponto(ateM)];
  }
  // A direção de leitura (dir) pode ser oposta à ordem dos vértices da
  // via; o arco cresce no sentido dos vértices.
  const via = geo.via;
  const primeiro = via.pontos[0] as [number, number];
  const ultimo = via.pontos[via.pontos.length - 1] as [number, number];
  const sentidoVia: [number, number] = [ultimo[0] - primeiro[0], ultimo[1] - primeiro[1]];
  const alinhado = sentidoVia[0] * geo.dir[0] + sentidoVia[1] * geo.dir[1] >= 0;
  const fator = alinhado ? 1 : -1;
  const arcoDe = geo.arcoProj + fator * deM;
  const arcoAte = geo.arcoProj + fator * ateM;
  const arcoIni = Math.min(arcoDe, arcoAte);
  const arcoFim = Math.max(arcoDe, arcoAte);

  // Vértices com arco acumulado e perpendicular local.
  const vertices: { arco: number; ponto: [number, number]; perp: [number, number] }[] = [];
  let arco = 0;
  for (let i = 0; i < via.pontos.length; i++) {
    const p = via.pontos[i] as [number, number];
    const anterior = via.pontos[Math.max(0, i - 1)] as [number, number];
    const proximo = via.pontos[Math.min(via.pontos.length - 1, i + 1)] as [number, number];
    if (i > 0) arco += Math.hypot(p[0] - anterior[0], p[1] - anterior[1]);
    const dx = proximo[0] - anterior[0];
    const dy = proximo[1] - anterior[1];
    const comp = Math.hypot(dx, dy) || 1;
    // Perpendicular no sentido de leitura (esquerda de dir).
    let perp: [number, number] = [-(dy / comp) * fator, (dx / comp) * fator];
    if (perp[0] * geo.perp[0] + perp[1] * geo.perp[1] < 0) perp = [-perp[0], -perp[1]];
    vertices.push({ arco, ponto: p, perp });
  }
  const arcoTotal = vertices[vertices.length - 1]?.arco ?? 0;

  const pontoNoArco = (alvo: number): [number, number] => {
    if (alvo <= 0) {
      const v = vertices[0] as (typeof vertices)[number];
      const seguinte = vertices[1] ?? v;
      const dx = seguinte.ponto[0] - v.ponto[0];
      const dy = seguinte.ponto[1] - v.ponto[1];
      const comp = Math.hypot(dx, dy) || 1;
      return [
        v.ponto[0] + (dx / comp) * alvo + v.perp[0] * lateralM,
        v.ponto[1] + (dy / comp) * alvo + v.perp[1] * lateralM,
      ];
    }
    if (alvo >= arcoTotal) {
      const v = vertices[vertices.length - 1] as (typeof vertices)[number];
      const anterior = vertices[vertices.length - 2] ?? v;
      const dx = v.ponto[0] - anterior.ponto[0];
      const dy = v.ponto[1] - anterior.ponto[1];
      const comp = Math.hypot(dx, dy) || 1;
      const extra = alvo - arcoTotal;
      return [
        v.ponto[0] + (dx / comp) * extra + v.perp[0] * lateralM,
        v.ponto[1] + (dy / comp) * extra + v.perp[1] * lateralM,
      ];
    }
    for (let i = 0; i + 1 < vertices.length; i++) {
      const v1 = vertices[i] as (typeof vertices)[number];
      const v2 = vertices[i + 1] as (typeof vertices)[number];
      if (alvo >= v1.arco && alvo <= v2.arco) {
        const t = v2.arco > v1.arco ? (alvo - v1.arco) / (v2.arco - v1.arco) : 0;
        const perp: [number, number] = [
          v1.perp[0] + (v2.perp[0] - v1.perp[0]) * t,
          v1.perp[1] + (v2.perp[1] - v1.perp[1]) * t,
        ];
        return [
          v1.ponto[0] + (v2.ponto[0] - v1.ponto[0]) * t + perp[0] * lateralM,
          v1.ponto[1] + (v2.ponto[1] - v1.ponto[1]) * t + perp[1] * lateralM,
        ];
      }
    }
    const v = vertices[vertices.length - 1] as (typeof vertices)[number];
    return [v.ponto[0] + v.perp[0] * lateralM, v.ponto[1] + v.perp[1] * lateralM];
  };

  const pontos: [number, number][] = [pontoNoArco(arcoIni)];
  for (const v of vertices) {
    if (v.arco > arcoIni && v.arco < arcoFim) {
      pontos.push([v.ponto[0] + v.perp[0] * lateralM, v.ponto[1] + v.perp[1] * lateralM]);
    }
  }
  pontos.push(pontoNoArco(arcoFim));
  return fator === 1 ? pontos : pontos.reverse();
}

/** Deslocamento lateral da rede em relação ao eixo da via, pelo lado escolhido. */
export function afastamentoLado(lado: "norte" | "centro" | "sul"): number {
  return lado === "norte" ? 3 : lado === "sul" ? -3 : 0;
}

export interface TrechoRede {
  a: [number, number];
  b: [number, number];
  centro: [number, number];
  a1: [number, number];
  b1: [number, number];
  geo: GeometriaRede;
  /** Polilinha do trecho novo seguindo a curva da via. */
  caminho: [number, number][];
  /** Deslocamento lateral aplicado (m). */
  lateral: number;
}

export interface AjusteTrecho {
  trechoInicioM: number;
  trechoFimM: number;
  trechoLateralM: number;
}

/** Pontos A/B (extremos do trecho novo) e A1/B1 (referências laterais). */
export function trechoRede(
  entorno: Entorno | null,
  centro: [number, number],
  trechoM: number,
  lado: "norte" | "centro" | "sul",
  ajuste?: AjusteTrecho | null,
): TrechoRede {
  const geo = geometriaRede(entorno, centro);
  const comp = Math.max(trechoM, 4);
  const off = afastamentoLado(lado) + (ajuste?.trechoLateralM ?? 0);
  const deM = -comp / 2 + (ajuste?.trechoInicioM ?? 0);
  const ateM = comp / 2 + (ajuste?.trechoFimM ?? 0);
  const caminho = caminhoAoLongoVia(geo, deM, ateM, off);
  const a = caminho[0] as [number, number];
  const b = caminho[caminho.length - 1] as [number, number];
  const meio = caminhoAoLongoVia(geo, (deM + ateM) / 2, (deM + ateM) / 2, off)[0] as [number, number];
  const a1: [number, number] = [a[0] + geo.perp[0] * 9, a[1] + geo.perp[1] * 9];
  const b1: [number, number] = [b[0] - geo.perp[0] * 9, b[1] - geo.perp[1] * 9];
  return { a, b, centro: meio, a1, b1, geo, caminho, lateral: off };
}

export const fmtCoord = (v: number, casas = 2): string =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
