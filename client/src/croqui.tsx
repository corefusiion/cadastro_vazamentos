// Croqui no padrão da folha oficial Embasa (Geoprocessamento – UMBO):
// lotes/quadras em amarelo claro, redes existentes em linhas azuis/magenta
// rotuladas ao longo do traçado (DN50PVC, DN100PVC...), trecho novo/
// substituído em vermelho, símbolos de peças sobre a rede e grande círculo
// preto destacando a área da intervenção. Sem escala.
//
// Quando a ficha está georreferenciada e há entorno real (OpenStreetMap),
// o croqui desenha a via no traçado verdadeiro da rua — eixo, bordas e
// edificações do entorno em coordenadas UTM — com a rede ao longo da via
// e o marcador da intervenção arrastável para ajuste fino do ponto.

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { caminhoAoLongoVia, larguraVia, trechoRede, type Entorno } from "./geo";

export type LadoRua = "norte" | "centro" | "sul";

export interface CroquiData {
  logradouro: string;
  numeroRef: string;
  transversal: string;
  material: string;
  diametroMm: number;
  trechoM: number;
  escCompM: number;
  escLargM: number;
  afastamentoMeioFioM: number;
  ladoRua: LadoRua;
  posicaoPct: number;
  norte: string;
  temRegistro: boolean;
  temRamal: boolean;
  /** Redes existentes separadas por ";", ex.: "DN50 PVC; DN100 PVC; DN150 VINILFER" */
  redesExistentes: string;
  /** Tipos das peças da lista, desenhados como símbolos sobre o trecho novo. */
  pecasTipos: string[];
  /** Entorno real (vias/edificações em UTM) quando georreferenciado. */
  entorno?: Entorno | null;
  /** Centro da intervenção [E, N] UTM, quando georreferenciado. */
  centroUtm?: [number, number] | null;
  /** Ajuste manual do ponto: deslocamento em metros (leste, norte). */
  onMoverPonto?: (dxM: number, dyM: number) => void;
}

export function fmt(n: number, casas = 2): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const AZUL = "#5f7d95";
const MAGENTA = "#a8bfd2";
const VERMELHO = "#c25e4e";
const AMARELO = "#ddd2b8";
const PRETO = "#8a94a0";

/** "DN50 PVC" -> "DN50PVC"; "50 PVC" -> "DN50PVC" */
export function rotuloRede(texto: string): string {
  const limpo = texto.trim().toUpperCase().replace(/\s+/g, "");
  if (!limpo) return "";
  return limpo.startsWith("DN") ? limpo : `DN${limpo}`;
}

export function parseRedesExistentes(texto: string): string[] {
  return texto
    .split(/[;\n]/)
    .map((s) => rotuloRede(s))
    .filter(Boolean)
    .slice(0, 5);
}

/** Símbolo (bloco) de uma peça, como na legenda do modelo. Caixa 36×24. */
export function SimboloPeca({ tipo, tamanho = 1 }: { tipo: string; tamanho?: number }) {
  const t = tipo.trim().toUpperCase();
  const w = 36 * tamanho;
  const h = 24 * tamanho;
  const comum = {
    width: w,
    height: h,
    viewBox: "0 0 36 24",
    "aria-hidden": true as const,
    className: "inline-block shrink-0",
  };
  if (t.startsWith("LUVA")) {
    return (
      <svg {...comum}>
        <path d="M15 3 A9 9 0 1 0 15 21" fill="none" stroke={AZUL} strokeWidth="1.8" />
        <path d="M21 3 A9 9 0 1 1 21 21" fill="none" stroke={AZUL} strokeWidth="1.8" />
      </svg>
    );
  }
  if (t.startsWith("ADAPTADOR")) {
    return (
      <svg {...comum}>
        <line x1="1" y1="12" x2="35" y2="12" stroke={AZUL} strokeWidth="1.6" />
        <rect x="12" y="8" width="12" height="8" fill={AZUL} />
      </svg>
    );
  }
  if (t.startsWith("REDU")) {
    return (
      <svg {...comum}>
        <line x1="1" y1="12" x2="8" y2="12" stroke={AZUL} strokeWidth="1.4" />
        <polygon points="8,3 8,21 28,12" fill="none" stroke={AZUL} strokeWidth="1.8" />
        <line x1="28" y1="12" x2="35" y2="12" stroke={AZUL} strokeWidth="1.4" />
      </svg>
    );
  }
  if (t.startsWith("TÊ") || t.startsWith("TE")) {
    return (
      <svg {...comum}>
        <line x1="2" y1="9" x2="34" y2="9" stroke={AZUL} strokeWidth="1.8" />
        <line x1="18" y1="9" x2="18" y2="20" stroke={AZUL} strokeWidth="1.8" />
        <path d="M12 21 A6 4 0 0 1 24 21" fill="none" stroke={AZUL} strokeWidth="1.5" />
        <path d="M4 4 A5 5 0 0 1 4 14" fill="none" stroke={AZUL} strokeWidth="1.4" />
        <path d="M32 4 A5 5 0 0 0 32 14" fill="none" stroke={AZUL} strokeWidth="1.4" />
      </svg>
    );
  }
  if (t.startsWith("TUBO")) {
    return (
      <svg {...comum}>
        <line x1="1" y1="12" x2="35" y2="12" stroke={AZUL} strokeWidth="2" />
      </svg>
    );
  }
  if (t.startsWith("REGISTRO") || t.startsWith("VÁLVULA") || t.startsWith("VALVULA")) {
    return (
      <svg {...comum}>
        <circle cx="18" cy="12" r="8" fill="#fff" stroke={AZUL} strokeWidth="1.6" />
        <path d="M12 7 L24 17 L24 7 L12 17 Z" fill="none" stroke={AZUL} strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg {...comum}>
      <circle cx="18" cy="12" r="6" fill="#fff" stroke={AZUL} strokeWidth="1.6" />
      <circle cx="18" cy="12" r="1.8" fill={AZUL} />
    </svg>
  );
}

function CroquiGeo({ d }: { d: CroquiData }) {
  const entorno = d.entorno as Entorno;
  const centro = d.centroUtm as [number, number];
  const redes = parseRedesExistentes(d.redesExistentes);
  const rotuloNova = rotuloRede(`DN${fmt(d.diametroMm, 0)} ${d.material}`);
  const trecho = trechoRede(entorno, centro, d.trechoM, d.ladoRua);
  const { geo } = trecho;
  const pecas = d.pecasTipos.filter(Boolean).slice(0, 8);

  const S = 3.3; // px por metro (raio visível ~115 m)
  const px = (p: [number, number]): [number, number] => [
    400 + (p[0] - centro[0]) * S,
    380 - (p[1] - centro[1]) * S,
  ];
  const caminho = (pontos: [number, number][]): string =>
    pontos.map((p) => px(p).join(",")).join(" ");
  const aoLongo = (base: [number, number], aoLongoM: number, lateralM: number): [number, number] => [
    base[0] + geo.dir[0] * aoLongoM + geo.perp[0] * lateralM,
    base[1] + geo.dir[1] * aoLongoM + geo.perp[1] * lateralM,
  ];
  const angSvg = -geo.anguloGraus;
  const rotuloAoLongo = (pos: [number, number], textoRotulo: string, cor: string, tamanho = 17) => {
    const [x, y] = px(pos);
    return (
      <g key={`${textoRotulo}-${x}-${y}`} transform={`rotate(${angSvg} ${x} ${y})`}>
        <rect x={x - 58} y={y - tamanho} width="116" height={tamanho + 4} fill="#ffffff" opacity="0.88" />
        <text x={x} y={y} fontSize={tamanho} fill={cor} textAnchor="middle" letterSpacing="0.5">
          {textoRotulo}
        </text>
      </g>
    );
  };

  const arrasto = useRef<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const mover = (e: ReactPointerEvent) => {
    if (!arrasto.current || !d.onMoverPonto || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const escalaTela = 800 / rect.width;
    const dxPx = (e.clientX - arrasto.current.x) * escalaTela;
    const dyPx = (e.clientY - arrasto.current.y) * escalaTela;
    arrasto.current = { x: e.clientX, y: e.clientY };
    d.onMoverPonto(dxPx / S, -dyPx / S);
  };

  const [centroPx, centroPy] = px(centro);
  const [trechoCx, trechoCy] = px(trecho.centro);
  const raioDestaque = Math.max(14, d.trechoM / 2 + 8) * S;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 800 760"
      role="img"
      aria-label={`Croqui georreferenciado da intervenção em ${d.logradouro || "logradouro não informado"}, rede nova ${rotuloNova}, via no traçado real`}
      className="block h-auto w-full bg-white"
      fontFamily="Arial, Helvetica, sans-serif"
    >
      <rect x="0" y="0" width="800" height="760" fill="#fdfbf7" />

      {/* Edificações do entorno */}
      {entorno.edificacoes.map((ed, i) => (
        <polygon
          key={`ed-${i}`}
          points={caminho(ed.pontos)}
          fill="#f1ead9"
          stroke={AMARELO}
          strokeWidth="1.1"
        />
      ))}

      {/* Vias reais: bordas (casing) + leito + eixo */}
      {entorno.vias.map((via, i) => (
        <polyline
          key={`via-borda-${i}`}
          points={caminho(via.pontos)}
          fill="none"
          stroke="#cfc8b8"
          strokeWidth={larguraVia(via.tipo) * S}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
      {entorno.vias.map((via, i) => (
        <polyline
          key={`via-leito-${i}`}
          points={caminho(via.pontos)}
          fill="none"
          stroke="#ffffff"
          strokeWidth={Math.max(1.5, (larguraVia(via.tipo) - 0.9) * S)}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
      {entorno.vias.map((via, i) => (
        <polyline
          key={`via-eixo-${i}`}
          points={caminho(via.pontos)}
          fill="none"
          stroke="#d9b3a8"
          strokeWidth="1"
          strokeDasharray="7 6"
        />
      ))}

      {/* Nomes das ruas ao longo do traçado */}
      {entorno.vias
        .filter((via) => via.nome && via.pontos.length >= 2)
        .map((via, vi) => {
          let melhorI = 0;
          let melhorComp = 0;
          for (let i = 0; i + 1 < via.pontos.length; i++) {
            const p1 = via.pontos[i] as [number, number];
            const p2 = via.pontos[i + 1] as [number, number];
            const comp = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
            if (comp > melhorComp) {
              melhorComp = comp;
              melhorI = i;
            }
          }
          if (melhorComp < 22) return null;
          const p1 = via.pontos[melhorI] as [number, number];
          const p2 = via.pontos[melhorI + 1] as [number, number];
          const [mx, my] = px([(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]);
          let ang = (-Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI;
          if (ang > 90) ang -= 180;
          if (ang < -90) ang += 180;
          return (
            <text
              key={`nome-via-${vi}`}
              x={mx}
              y={my - 4}
              fontSize="14.5"
              letterSpacing="2.5"
              fill={PRETO}
              textAnchor="middle"
              transform={`rotate(${ang} ${mx} ${my})`}
            >
              {via.nome.toUpperCase()}
            </text>
          );
        })}

      {/* Redes existentes seguindo a curva da via */}
      {redes.map((rotulo, i) => {
        const off = [-3.2, 3.2, -1.6, 1.6, 0][i] ?? 0;
        return (
          <g key={`${rotulo}-${i}`}>
            <polyline
              points={caminho(caminhoAoLongoVia(geo, -105, 105, off))}
              fill="none"
              stroke={i % 2 ? MAGENTA : AZUL}
              strokeWidth="1.8"
            />
            {rotuloAoLongo(
              caminhoAoLongoVia(geo, i % 2 === 0 ? -52 : 52, i % 2 === 0 ? -52 : 52, off + 1.6)[0] as [number, number],
              rotulo,
              AZUL,
            )}
          </g>
        );
      })}

      {/* Rede nova: continuação + trecho substituído, na curva da via */}
      {(() => {
        const metade = Math.max(d.trechoM, 4) / 2;
        return (
          <g fill="none">
            <polyline points={caminho(caminhoAoLongoVia(geo, -105, -metade, trecho.lateral))} stroke={AZUL} strokeWidth="2" />
            <polyline points={caminho(caminhoAoLongoVia(geo, metade, 105, trecho.lateral))} stroke={AZUL} strokeWidth="2" />
            <polyline points={caminho(trecho.caminho)} stroke={VERMELHO} strokeWidth="4" />
            <polyline points={caminho(trecho.caminho)} stroke="#ffffff" strokeWidth="1.1" strokeDasharray="7 6" />
          </g>
        );
      })()}
      {rotuloAoLongo(aoLongo(trecho.centro, 0, 2.4), rotuloNova, AZUL, 18)}

      {/* Símbolos das peças sobre o trecho */}
      {pecas.map((tipo, i) => {
        const t = pecas.length === 1 ? 0.5 : i / (pecas.length - 1);
        const metade = Math.max(d.trechoM, 4) / 2;
        const m = -metade + t * metade * 2;
        const pos = caminhoAoLongoVia(geo, m, m, trecho.lateral)[0] as [number, number];
        const [x, y] = px(pos);
        return (
          <g key={`${tipo}-${i}`} transform={`translate(${x} ${y}) rotate(${angSvg}) translate(-15 -10) scale(0.85)`}>
            <rect x="-2" y="-2" width="40" height="28" fill="#ffffff" opacity="0.85" />
            <SimboloPeca tipo={tipo} />
          </g>
        );
      })}

      {d.temRegistro
        ? (() => {
            const [x, y] = px(aoLongo(trecho.a, -7, 0));
            return (
              <g transform={`translate(${x - 18} ${y - 12})`}>
                <SimboloPeca tipo="REGISTRO" />
              </g>
            );
          })()
        : null}
      {d.temRamal
        ? (() => {
            const base = aoLongo(trecho.b, 7, 0);
            const fim = aoLongo(base, 0, 8);
            const [x1, y1] = px(base);
            const [x2, y2] = px(fim);
            return (
              <g stroke={AZUL} strokeWidth="1.8">
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                <rect x={x2 - 10} y={y2 - 7} width="20" height="14" fill="#ffffff" />
              </g>
            );
          })()
        : null}

      {/* Área da intervenção + pontos A/B/A1/B1 */}
      <circle cx={trechoCx} cy={trechoCy} r={raioDestaque} fill="none" stroke={VERMELHO} strokeWidth="2.2" strokeDasharray="10 7" opacity="0.85" />
      {(
        [
          [trecho.a, "A"],
          [trecho.b, "B"],
          [trecho.a1, "A1"],
          [trecho.b1, "B1"],
        ] as [[number, number], string][]
      ).map(([pos, rotulo]) => {
        const [x, y] = px(pos);
        return (
          <g key={rotulo}>
            <circle cx={x} cy={y} r="13" fill="#ffffff" stroke={AZUL} strokeWidth="1.4" />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#43586c">
              {rotulo}
            </text>
          </g>
        );
      })}

      {/* Cota do trecho */}
      {(() => {
        const pos = aoLongo(trecho.centro, 0, -5.5);
        const [x, y] = px(pos);
        return (
          <g transform={`rotate(${angSvg} ${x} ${y})`}>
            <rect x={x - 88} y={y - 12} width="176" height="24" fill="#ffffff" stroke="#e3c4bc" strokeWidth="0.9" />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="13.5" fill="#9a4a3c">
              {`${fmt(d.trechoM)} m substituídos`}
            </text>
          </g>
        );
      })()}

      {/* Marcador da intervenção (arrastável p/ ajuste fino) */}
      <g
        transform={`translate(${centroPx} ${centroPy})`}
        style={d.onMoverPonto ? { cursor: "grab", touchAction: "none" } : undefined}
        onPointerDown={
          d.onMoverPonto
            ? (e) => {
                arrasto.current = { x: e.clientX, y: e.clientY };
                (e.target as Element).setPointerCapture(e.pointerId);
              }
            : undefined
        }
        onPointerMove={d.onMoverPonto ? mover : undefined}
        onPointerUp={d.onMoverPonto ? () => { arrasto.current = null; } : undefined}
        role={d.onMoverPonto ? "button" : undefined}
        aria-label={d.onMoverPonto ? "Ponto da intervenção — arraste para ajustar a posição" : undefined}
      >
        <circle r="17" fill="transparent" />
        <circle r="7" fill="#ffffff" stroke={VERMELHO} strokeWidth="2.2" />
        <circle r="2.4" fill={VERMELHO} />
      </g>

      {/* Norte */}
      <g transform="translate(742 64)">
        <circle r="27" fill="#ffffff" stroke="#a8bfd2" strokeWidth="1" />
        <polygon points="0,-20 7,7 0,1 -7,7" fill="#5f7d95" />
        <polygon points="0,20 5,3 -5,3" fill="#d6e7f2" />
        <text y="-34" textAnchor="middle" fontSize="14" fontWeight="600" fill="#5f7d95">N</text>
      </g>
      <text x="788" y="744" textAnchor="end" fontSize="11" fill="#9aa3ad" letterSpacing="1.5">
        CROQUI GEORREFERENCIADO · UTM SIRGAS2000 24S · ENTORNO OPENSTREETMAP
      </text>
    </svg>
  );
}

export function Croqui({ d }: { d: CroquiData }) {
  if (d.entorno && d.centroUtm && d.entorno.vias.length > 0) {
    return <CroquiGeo d={d} />;
  }
  const redes = parseRedesExistentes(d.redesExistentes);
  const rotuloNova = rotuloRede(`DN${fmt(d.diametroMm, 0)} ${d.material}`);
  const leakX = 250 + (clamp(d.posicaoPct, 0, 100) / 100) * 320;
  const redeY = d.ladoRua === "norte" ? 348 : d.ladoRua === "sul" ? 412 : 380;
  const trechoPx = clamp(d.trechoM * 13, 110, 430);
  const trechoIni = clamp(leakX - trechoPx / 2, 120, 700);
  const trechoFim = clamp(leakX + trechoPx / 2, 140, 760);
  const pecas = d.pecasTipos.filter(Boolean).slice(0, 8);

  // Posições (y) das redes existentes dentro da via (320–440)
  const offsets = [334, 352, 408, 426, 380];
  const cores = [AZUL, MAGENTA, AZUL, MAGENTA, AZUL];

  const lotesTopoX = [-60, 90, 240, 390, 540, 690];
  const lotesBaixoX = [-40, 120, 280, 440, 600];

  return (
    <svg
      viewBox="0 0 800 760"
      role="img"
      aria-label={`Croqui da intervenção em ${d.logradouro || "logradouro não informado"}, rede nova ${rotuloNova}`}
      className="block h-auto w-full bg-white"
      fontFamily="Arial, Helvetica, sans-serif"
    >
      <rect x="0" y="0" width="800" height="760" fill="#ffffff" />
      <g transform="rotate(-16 400 380)">
        {/* Lotes / quadras (amarelo claro) */}
        {lotesTopoX.map((x, i) => (
          <g key={`lt-${x}`} stroke={AMARELO} fill="none" strokeWidth="1.4">
            <rect x={x} y={i % 2 ? 60 : 30} width="148" height={i % 2 ? 258 : 288} />
            <rect x={x + 22} y={(i % 2 ? 60 : 30) + 34} width="104" height="120" strokeWidth="1.1" />
            <path d={`M${x + 22} ${(i % 2 ? 60 : 30) + 190} L${x + 126} ${(i % 2 ? 60 : 30) + 190} L${x + 126} ${(i % 2 ? 60 : 30) + 250}`} strokeWidth="1.1" />
          </g>
        ))}
        {lotesBaixoX.map((x, i) => (
          <g key={`lb-${x}`} stroke={AMARELO} fill="none" strokeWidth="1.4">
            <rect x={x} y="442" width="158" height={i % 2 ? 250 : 288} />
            <rect x={x + 26} y="486" width="106" height="116" strokeWidth="1.1" />
            <path d={`M${x + 26} 640 L${x + 132} 640 L${x + 132} 700`} strokeWidth="1.1" />
          </g>
        ))}
        {/* Divisas de lotes em preto fino, como no modelo */}
        {[-20, 160, 330, 500, 670].map((x) => (
          <line key={`dt-${x}`} x1={x} y1="20" x2={x - 40} y2="318" stroke={PRETO} strokeWidth="1" />
        ))}
        {[60, 240, 420, 600].map((x) => (
          <line key={`db-${x}`} x1={x} y1="442" x2={x + 46} y2="740" stroke={PRETO} strokeWidth="1" />
        ))}

        {/* Rua transversal */}
        <rect x="96" y="-40" width="74" height="840" fill="#ffffff" />
        <line x1="96" y1="-40" x2="96" y2="800" stroke={PRETO} strokeWidth="1.3" />
        <line x1="170" y1="-40" x2="170" y2="800" stroke={PRETO} strokeWidth="1.3" />
        {d.transversal ? (
          <text
            x="140"
            y="640"
            fontSize="17"
            letterSpacing="4"
            fill={PRETO}
            textAnchor="middle"
            transform="rotate(-90 140 640)"
          >
            {d.transversal.toUpperCase()}
          </text>
        ) : null}

        {/* Via principal: meios-fios */}
        <rect x="-120" y="320" width="1040" height="120" fill="#ffffff" />
        <line x1="-120" y1="320" x2="920" y2="320" stroke={PRETO} strokeWidth="1.4" />
        <line x1="-120" y1="440" x2="920" y2="440" stroke={PRETO} strokeWidth="1.4" />

        {/* Nome da rua ao longo da via */}
        <text x="560" y="392" fontSize="20" letterSpacing="7" fill={PRETO} textAnchor="middle">
          {(d.logradouro || "LOGRADOURO").toUpperCase()}
          {d.numeroRef ? `, ${d.numeroRef}` : ""}
        </text>

        {/* Redes existentes (azul/magenta) com rótulo DN+material */}
        {redes.map((rotulo, i) => {
          const y = offsets[i] ?? 380;
          const cor = cores[i] ?? AZUL;
          const labelX = i % 2 === 0 ? 300 : 640;
          return (
            <g key={`${rotulo}-${i}`}>
              <line x1="-100" y1={y} x2="900" y2={y} stroke={cor} strokeWidth="1.8" />
              <rect x={labelX - 62} y={y - 24} width="124" height="22" fill="#ffffff" opacity="0.85" />
              <text x={labelX} y={y - 7} fontSize="19" fill={AZUL} textAnchor="middle" letterSpacing="0.5">
                {rotulo}
              </text>
            </g>
          );
        })}

        {/* Rede nova: continuação em azul + trecho substituído em vermelho */}
        <line x1="-100" y1={redeY} x2={trechoIni} y2={redeY} stroke={AZUL} strokeWidth="2" />
        <line x1={trechoFim} y1={redeY} x2="900" y2={redeY} stroke={AZUL} strokeWidth="2" />
        <line x1={trechoIni} y1={redeY} x2={trechoFim} y2={redeY} stroke={VERMELHO} strokeWidth="4" />
        <line
          x1={trechoIni}
          y1={redeY}
          x2={trechoFim}
          y2={redeY}
          stroke="#ffffff"
          strokeWidth="1.1"
          strokeDasharray="7 6"
        />
        <rect x={leakX - 66} y={redeY - 30} width="132" height="22" fill="#ffffff" opacity="0.9" />
        <text x={leakX} y={redeY - 13} fontSize="19" fill={AZUL} textAnchor="middle" letterSpacing="0.5">
          {rotuloNova}
        </text>

        {/* Símbolos das peças sobre o trecho novo */}
        {pecas.map((tipo, i) => {
          const x =
            pecas.length === 1
              ? leakX
              : trechoIni + 18 + (i * (trechoFim - trechoIni - 36)) / (pecas.length - 1);
          return (
            <g key={`${tipo}-${i}`} transform={`translate(${x - 15} ${redeY - 10}) scale(0.85)`}>
              <rect x="-2" y="-2" width="40" height="28" fill="#ffffff" opacity="0.85" />
              <SimboloPeca tipo={tipo} />
            </g>
          );
        })}

        {/* Registro / ramal próximos */}
        {d.temRegistro ? (
          <g transform={`translate(${Math.max(190, trechoIni - 70)} ${redeY - 12})`}>
            <SimboloPeca tipo="REGISTRO" />
          </g>
        ) : null}
        {d.temRamal ? (
          <g stroke={AZUL} strokeWidth="1.8">
            <line x1={trechoFim + 46} y1={redeY} x2={trechoFim + 46} y2={redeY - 58} />
            <rect x={trechoFim + 34} y={redeY - 72} width="24" height="14" fill="#ffffff" />
          </g>
        ) : null}

        {/* Círculo preto de destaque da intervenção */}
        <circle cx={leakX} cy={redeY} r="148" fill="none" stroke="#c25e4e" strokeWidth="2.2" strokeDasharray="10 7" opacity="0.85" />
        <circle cx={leakX} cy={redeY} r="160" fill="none" stroke="#c25e4e" strokeWidth="0.8" opacity="0.4" />

        {/* Pontos A, B, A1, B1 */}
        {([
          [trechoIni, redeY, "A"],
          [trechoFim, redeY, "B"],
          [trechoIni, redeY - 64, "A1"],
          [trechoFim, redeY + 64, "B1"],
        ] as [number, number, string][]).map(([x, y, rotulo]) => (
          <g key={rotulo}>
            <circle cx={x} cy={y} r="13" fill="#ffffff" stroke="#5f7d95" strokeWidth="1.4" />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#43586c">
              {rotulo}
            </text>
          </g>
        ))}
        <line x1={trechoIni} y1={redeY - 14} x2={trechoIni} y2={redeY - 50} stroke="#a8bfd2" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={trechoFim} y1={redeY + 14} x2={trechoFim} y2={redeY + 50} stroke="#a8bfd2" strokeWidth="1" strokeDasharray="3 3" />

        {/* Cota do trecho substituído */}
        <g stroke="#c25e4e" strokeWidth="1">
          <line x1={trechoIni} y1={redeY + 22} x2={trechoIni} y2={redeY + 44} strokeDasharray="3 3" />
          <line x1={trechoFim} y1={redeY + 22} x2={trechoFim} y2={redeY + 44} strokeDasharray="3 3" />
          <line x1={trechoIni} y1={redeY + 40} x2={trechoFim} y2={redeY + 40} />
          <polygon points={`${trechoIni},${redeY + 40} ${trechoIni + 9},${redeY + 36} ${trechoIni + 9},${redeY + 44}`} fill="#c25e4e" stroke="none" />
          <polygon points={`${trechoFim},${redeY + 40} ${trechoFim - 9},${redeY + 36} ${trechoFim - 9},${redeY + 44}`} fill="#c25e4e" stroke="none" />
        </g>
        <rect x={leakX - 88} y={redeY + 28} width="176" height="24" fill="#ffffff" stroke="#e3c4bc" strokeWidth="0.9" />
        <text x={leakX} y={redeY + 44} textAnchor="middle" fontSize="13.5" fill="#9a4a3c">
          {`${fmt(d.trechoM)} m substituídos`}
        </text>
      </g>

      {/* Norte */}
      <g transform="translate(742 64)">
        <circle r="27" fill="#ffffff" stroke="#a8bfd2" strokeWidth="1" />
        <polygon points="0,-20 7,7 0,1 -7,7" fill="#5f7d95" />
        <polygon points="0,20 5,3 -5,3" fill="#d6e7f2" />
        <text y="-34" textAnchor="middle" fontSize="14" fontWeight="600" fill="#5f7d95">N</text>
      </g>
      <text x="788" y="744" textAnchor="end" fontSize="11" fill="#9aa3ad" letterSpacing="1.5">
        CROQUI ESQUEMÁTICO · SEM ESCALA
      </text>
    </svg>
  );
}

export function LegendaCroqui({ temRegistro, temRamal }: { temRegistro: boolean; temRamal: boolean }) {
  const item = "flex items-center gap-2 text-[11px] leading-tight text-[#555]";
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      <span className={item}>
        <svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke={AZUL} strokeWidth="2.4" /></svg>
        Rede existente
      </span>
      <span className={item}>
        <svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke={VERMELHO} strokeWidth="3.4" /></svg>
        Trecho novo / substituído
      </span>
      <span className={item}>
        <svg width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke={VERMELHO} strokeWidth="1.8" strokeDasharray="4 3" /></svg>
        Área da intervenção
      </span>
      {temRegistro ? (
        <span className={item}><SimboloPeca tipo="REGISTRO" tamanho={0.8} /> Registro</span>
      ) : null}
      {temRamal ? <span className={item}>Ramal / hidrômetro</span> : null}
    </div>
  );
}
