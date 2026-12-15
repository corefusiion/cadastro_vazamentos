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
import { caixaSimbolo, caminhoSvgSimbolo, simboloDaPeca } from "./simbolos";
import {
  pontoBaseParaUtm,
  type BaseImportada,
  type EdicaoCroqui,
  type ElementoEditavel,
} from "./melhorias";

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
  /** Edição manual fina (editor do croqui); null = automático. */
  edicao?: EdicaoCroqui | null;
  /** Camada de referência importada do DXF da base da Embasa. */
  baseImportada?: BaseImportada | null;
  /** Editor ligado: elementos ganham alças arrastáveis. */
  editorAtivo?: boolean;
  /** Arrasto de elemento: dx = ao longo da via (m), dy = lateral (m). */
  onEditarElemento?: (elemento: ElementoEditavel, dxM: number, dyM: number, indicePeca?: number) => void;
  /** Arrasto do ponto no croqui esquemático (variação em % da posição). */
  onMoverPosicaoPct?: (deltaPct: number) => void;
}

const COR_BASE = "#9db3a8";

/** Camada da base importada no croqui georreferenciado (UTM). */
function CamadaBaseGeo({
  base,
  centro,
  px,
}: {
  base: BaseImportada;
  centro: [number, number];
  px: (p: [number, number]) => [number, number];
}) {
  const S = 3.3;
  return (
    <g aria-label="Rede existente importada da base da Embasa" opacity="0.9">
      {base.entidades.map((e, i) => {
        const pontos = e.pontos.map((pt) => px(pontoBaseParaUtm(base, pt, centro)));
        if (e.tipo === "circulo") {
          const [x, y] = pontos[0] as [number, number];
          return <circle key={i} cx={x} cy={y} r={Math.max(2, (e.raio ?? 1) * S)} fill="none" stroke={COR_BASE} strokeWidth="1.4" />;
        }
        if (e.tipo === "texto") {
          const [x, y] = pontos[0] as [number, number];
          const tamanho = Math.min(20, Math.max(9, (e.altura ?? 2.5) * S));
          return (
            <text key={i} x={x} y={y} fontSize={tamanho} fill="#7d9484" transform={`rotate(${-(e.rotacao ?? 0)} ${x} ${y})`}>
              {e.texto}
            </text>
          );
        }
        const pts = pontos.map((pt) => pt.join(",")).join(" ");
        return e.fechada ? (
          <polygon key={i} points={pts} fill="none" stroke={COR_BASE} strokeWidth="1.4" strokeDasharray="5 3" />
        ) : (
          <polyline key={i} points={pts} fill="none" stroke={COR_BASE} strokeWidth="1.6" strokeDasharray="5 3" />
        );
      })}
    </g>
  );
}

/** Camada da base no croqui esquemático: normalizada para a folha. */
function CamadaBaseEsquematica({ base }: { base: BaseImportada }) {
  const { minX, minY, maxX, maxY } = base.extensao;
  const largura = Math.max(1, maxX - minX);
  const altura = Math.max(1, maxY - minY);
  const escala = Math.min(720 / largura, 640 / altura);
  const px = (pt: [number, number]): [number, number] => [
    400 + (pt[0] - (minX + maxX) / 2) * escala,
    380 - (pt[1] - (minY + maxY) / 2) * escala,
  ];
  return (
    <g aria-label="Rede existente importada da base da Embasa (referência)" opacity="0.55">
      {base.entidades.map((e, i) => {
        const pontos = e.pontos.map(px);
        if (e.tipo === "circulo") {
          const [x, y] = pontos[0] as [number, number];
          return <circle key={i} cx={x} cy={y} r={Math.max(2, (e.raio ?? 1) * escala)} fill="none" stroke={COR_BASE} strokeWidth="1.3" />;
        }
        if (e.tipo === "texto") {
          const [x, y] = pontos[0] as [number, number];
          return (
            <text key={i} x={x} y={y} fontSize="12" fill="#7d9484" transform={`rotate(${-(e.rotacao ?? 0)} ${x} ${y})`}>
              {e.texto}
            </text>
          );
        }
        const pts = pontos.map((pt) => pt.join(",")).join(" ");
        return e.fechada ? (
          <polygon key={i} points={pts} fill="none" stroke={COR_BASE} strokeWidth="1.3" strokeDasharray="5 3" />
        ) : (
          <polyline key={i} points={pts} fill="none" stroke={COR_BASE} strokeWidth="1.5" strokeDasharray="5 3" />
        );
      })}
    </g>
  );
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

/**
 * Símbolo técnico padrão CAD da peça, desenhado com a geometria real do
 * bloco do DWG da Embasa (ver simbolos.ts) — o mesmo desenho da legenda
 * do modelo oficial, em linhas finas e cor discreta. Caixa 44×30.
 */
export function SimboloPeca({ tipo, tamanho = 1 }: { tipo: string; tamanho?: number }) {
  const def = simboloDaPeca(tipo);
  const caixa = caixaSimbolo(def);
  const largura = caixa.maxX - caixa.minX;
  const altura = caixa.maxY - caixa.minY;
  const escala = Math.min(40 / largura, 26 / altura);
  const cx = 22 - ((caixa.minX + caixa.maxX) / 2) * escala;
  const cy = 15 + ((caixa.minY + caixa.maxY) / 2) * escala;
  return (
    <svg
      width={44 * tamanho}
      height={30 * tamanho}
      viewBox="0 0 44 30"
      aria-hidden="true"
      className="inline-block shrink-0"
      role="img"
    >
      <title>{`${def.nome} — ${def.descricao}`}</title>
      <path
        d={caminhoSvgSimbolo(def, cx, cy, escala)}
        fill="none"
        stroke={AZUL}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CroquiGeo({ d }: { d: CroquiData }) {
  const entorno = d.entorno as Entorno;
  const centro = d.centroUtm as [number, number];
  const redes = parseRedesExistentes(d.redesExistentes);
  const rotuloNova = rotuloRede(`DN${fmt(d.diametroMm, 0)} ${d.material}`);
  const trecho = trechoRede(entorno, centro, d.trechoM, d.ladoRua, d.edicao);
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
  const rotuloAoLongo = (
    pos: [number, number],
    textoRotulo: string,
    cor: string,
    tamanho = 17,
    arrastavel = false,
  ) => {
    const [x, y] = px(pos);
    return (
      <g
        key={`${textoRotulo}-${x}-${y}`}
        transform={`rotate(${angSvg} ${x} ${y})`}
        {...(arrastavel ? propsArrasto("rotulo") : {})}
      >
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

  const arrastoEditor = useRef<{ elemento: ElementoEditavel; indice: number; x: number; y: number } | null>(null);
  const propsArrasto = (elemento: ElementoEditavel, indice = -1) =>
    d.editorAtivo && d.onEditarElemento
      ? {
          style: { cursor: "grab", touchAction: "none" } as const,
          role: "button" as const,
          "aria-label": `Arrastar ${elemento === "peca" ? `peça ${indice + 1}` : elemento} no croqui`,
          onPointerDown: (e: ReactPointerEvent) => {
            arrastoEditor.current = { elemento, indice, x: e.clientX, y: e.clientY };
            (e.target as Element).setPointerCapture(e.pointerId);
            e.stopPropagation();
          },
          onPointerMove: (e: ReactPointerEvent) => {
            const atual = arrastoEditor.current;
            if (!atual || !svgRef.current || !d.onEditarElemento) return;
            const rect = svgRef.current.getBoundingClientRect();
            const escalaTela = 800 / rect.width;
            const dxMundo = ((e.clientX - atual.x) * escalaTela) / S;
            const dyMundo = (-(e.clientY - atual.y) * escalaTela) / S;
            arrastoEditor.current = { ...atual, x: e.clientX, y: e.clientY };
            const dxM = dxMundo * geo.dir[0] + dyMundo * geo.dir[1];
            const dyM = dxMundo * geo.perp[0] + dyMundo * geo.perp[1];
            d.onEditarElemento(atual.elemento, dxM, dyM, atual.indice);
          },
          onPointerUp: () => {
            arrastoEditor.current = null;
          },
        }
      : {};

  const [centroPx, centroPy] = px(centro);
  const destaqueCentro = aoLongo(
    trecho.centro,
    d.edicao?.destaqueAoLongoM ?? 0,
    d.edicao?.destaqueLateralM ?? 0,
  );
  const [trechoCx, trechoCy] = px(destaqueCentro);
  const raioDestaque =
    Math.max(6, Math.max(14, d.trechoM / 2 + 8) + (d.edicao?.destaqueRaioExtraM ?? 0)) * S;
  const metadeGeo = Math.max(d.trechoM, 4) / 2;
  const deMGeo = -metadeGeo + (d.edicao?.trechoInicioM ?? 0);
  const ateMGeo = metadeGeo + (d.edicao?.trechoFimM ?? 0);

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

      {/* Rede existente importada da base da Embasa (referência) */}
      {d.baseImportada ? <CamadaBaseGeo base={d.baseImportada} centro={centro} px={px} /> : null}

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
      <g fill="none">
        <polyline points={caminho(caminhoAoLongoVia(geo, -105, deMGeo, trecho.lateral))} stroke={AZUL} strokeWidth="2" />
        <polyline points={caminho(caminhoAoLongoVia(geo, ateMGeo, 105, trecho.lateral))} stroke={AZUL} strokeWidth="2" />
        <polyline points={caminho(trecho.caminho)} stroke={VERMELHO} strokeWidth="4" />
        <polyline points={caminho(trecho.caminho)} stroke="#ffffff" strokeWidth="1.1" strokeDasharray="7 6" />
        {d.editorAtivo ? (
          <polyline
            points={caminho(trecho.caminho)}
            stroke="transparent"
            strokeWidth="18"
            {...propsArrasto("trecho")}
          />
        ) : null}
      </g>
      {rotuloAoLongo(
        aoLongo(trecho.centro, d.edicao?.rotuloAoLongoM ?? 0, 2.4 + (d.edicao?.rotuloLateralM ?? 0)),
        rotuloNova,
        AZUL,
        18,
        true,
      )}

      {/* Símbolos das peças sobre o trecho */}
      {pecas.map((tipo, i) => {
        const t = pecas.length === 1 ? 0.5 : i / (pecas.length - 1);
        const m = deMGeo + t * (ateMGeo - deMGeo) + (d.edicao?.pecasM[i] ?? 0);
        const pos = caminhoAoLongoVia(geo, m, m, trecho.lateral)[0] as [number, number];
        const [x, y] = px(pos);
        return (
          <g
            key={`${tipo}-${i}`}
            transform={`translate(${x} ${y}) rotate(${angSvg}) translate(-19 -13) scale(0.85)`}
            {...propsArrasto("peca", i)}
          >
            <rect x="-2" y="-2" width="48" height="34" fill="#ffffff" opacity="0.85" />
            <SimboloPeca tipo={tipo} />
          </g>
        );
      })}

      {d.temRegistro
        ? (() => {
            const [x, y] = px(aoLongo(trecho.a, -7, 0));
            return (
              <g transform={`translate(${x - 22} ${y - 15})`}>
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
      {d.editorAtivo ? (
        <g transform={`translate(${trechoCx} ${trechoCy - raioDestaque})`} {...propsArrasto("destaque")}>
          <rect x="-9" y="-9" width="18" height="18" fill="#ffffff" stroke={VERMELHO} strokeWidth="1.6" />
          <path d="M-4 0h8M0 -4v8" stroke={VERMELHO} strokeWidth="1.4" />
        </g>
      ) : null}
      {(
        [
          [trecho.a, "A"],
          [trecho.b, "B"],
          [trecho.a1, "A1"],
          [trecho.b1, "B1"],
        ] as [[number, number], string][]
      ).map(([pos, rotulo]) => {
        const [x, y] = px(pos);
        const elemento: ElementoEditavel | null =
          rotulo === "A" ? "trecho-inicio" : rotulo === "B" ? "trecho-fim" : null;
        return (
          <g key={rotulo} {...(elemento ? propsArrasto(elemento) : {})}>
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
  const trechoPx = clamp(d.trechoM * 13, 110, 430);
  const pxPorM = clamp(trechoPx / Math.max(d.trechoM, 1), 4, 16);
  const redeY =
    (d.ladoRua === "norte" ? 348 : d.ladoRua === "sul" ? 412 : 380) -
    (d.edicao?.trechoLateralM ?? 0) * 8;
  const trechoIni = clamp(leakX - trechoPx / 2 + (d.edicao?.trechoInicioM ?? 0) * pxPorM, 60, 740);
  const trechoFim = clamp(leakX + trechoPx / 2 + (d.edicao?.trechoFimM ?? 0) * pxPorM, 80, 780);
  const rotuloX = leakX + (d.edicao?.rotuloAoLongoM ?? 0) * pxPorM;
  const rotuloY = redeY - 30 - (d.edicao?.rotuloLateralM ?? 0) * 8;
  const destaqueX = leakX + (d.edicao?.destaqueAoLongoM ?? 0) * pxPorM;
  const destaqueY = redeY - (d.edicao?.destaqueLateralM ?? 0) * 8;
  const destaqueR = Math.max(60, 148 + (d.edicao?.destaqueRaioExtraM ?? 0) * pxPorM);

  const svgEsqRef = useRef<SVGSVGElement>(null);
  const arrastoEsq = useRef<{ elemento: ElementoEditavel; indice: number; x: number; y: number } | null>(null);
  const propsArrastoEsq = (elemento: ElementoEditavel, indice = -1) =>
    d.editorAtivo && (d.onEditarElemento || d.onMoverPosicaoPct)
      ? {
          style: { cursor: "grab", touchAction: "none" } as const,
          role: "button" as const,
          "aria-label": `Arrastar ${elemento === "peca" ? `peça ${indice + 1}` : elemento} no croqui`,
          onPointerDown: (e: ReactPointerEvent) => {
            arrastoEsq.current = { elemento, indice, x: e.clientX, y: e.clientY };
            (e.target as Element).setPointerCapture(e.pointerId);
            e.stopPropagation();
          },
          onPointerMove: (e: ReactPointerEvent) => {
            const atual = arrastoEsq.current;
            if (!atual || !svgEsqRef.current) return;
            const rect = svgEsqRef.current.getBoundingClientRect();
            const escalaTela = 800 / rect.width;
            const sx = (e.clientX - atual.x) * escalaTela;
            const sy = (e.clientY - atual.y) * escalaTela;
            arrastoEsq.current = { ...atual, x: e.clientX, y: e.clientY };
            // Inverte a rotação de -16° do desenho esquemático.
            const rad = (16 * Math.PI) / 180;
            const lx = Math.cos(rad) * sx - Math.sin(rad) * sy;
            const ly = Math.sin(rad) * sx + Math.cos(rad) * sy;
            if (atual.elemento === "ponto") {
              d.onMoverPosicaoPct?.((lx / 320) * 100);
            } else {
              d.onEditarElemento?.(atual.elemento, lx / pxPorM, -ly / 8, atual.indice);
            }
          },
          onPointerUp: () => {
            arrastoEsq.current = null;
          },
        }
      : {};
  const pecas = d.pecasTipos.filter(Boolean).slice(0, 8);

  // Posições (y) das redes existentes dentro da via (320–440)
  const offsets = [334, 352, 408, 426, 380];
  const cores = [AZUL, MAGENTA, AZUL, MAGENTA, AZUL];

  const lotesTopoX = [-60, 90, 240, 390, 540, 690];
  const lotesBaixoX = [-40, 120, 280, 440, 600];

  return (
    <svg
      ref={svgEsqRef}
      viewBox="0 0 800 760"
      role="img"
      aria-label={`Croqui da intervenção em ${d.logradouro || "logradouro não informado"}, rede nova ${rotuloNova}`}
      className="block h-auto w-full bg-white"
      fontFamily="Arial, Helvetica, sans-serif"
    >
      <rect x="0" y="0" width="800" height="760" fill="#ffffff" />
      {d.baseImportada ? <CamadaBaseEsquematica base={d.baseImportada} /> : null}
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
        {d.editorAtivo ? (
          <line x1={trechoIni} y1={redeY} x2={trechoFim} y2={redeY} stroke="transparent" strokeWidth="20" {...propsArrastoEsq("trecho")} />
        ) : null}
        <g {...propsArrastoEsq("rotulo")}>
          <rect x={rotuloX - 66} y={rotuloY} width="132" height="22" fill="#ffffff" opacity="0.9" />
          <text x={rotuloX} y={rotuloY + 17} fontSize="19" fill={AZUL} textAnchor="middle" letterSpacing="0.5">
            {rotuloNova}
          </text>
        </g>

        {/* Símbolos das peças sobre o trecho novo */}
        {pecas.map((tipo, i) => {
          const x =
            (pecas.length === 1
              ? leakX
              : trechoIni + 18 + (i * (trechoFim - trechoIni - 36)) / (pecas.length - 1)) +
            (d.edicao?.pecasM[i] ?? 0) * pxPorM;
          return (
            <g key={`${tipo}-${i}`} transform={`translate(${x - 19} ${redeY - 13}) scale(0.85)`} {...propsArrastoEsq("peca", i)}>
              <rect x="-2" y="-2" width="48" height="34" fill="#ffffff" opacity="0.85" />
              <SimboloPeca tipo={tipo} />
            </g>
          );
        })}

        {/* Registro / ramal próximos */}
        {d.temRegistro ? (
          <g transform={`translate(${Math.max(190, trechoIni - 74)} ${redeY - 15})`}>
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
        <circle cx={destaqueX} cy={destaqueY} r={destaqueR} fill="none" stroke="#c25e4e" strokeWidth="2.2" strokeDasharray="10 7" opacity="0.85" />
        <circle cx={destaqueX} cy={destaqueY} r={destaqueR + 12} fill="none" stroke="#c25e4e" strokeWidth="0.8" opacity="0.4" />
        {d.editorAtivo ? (
          <g transform={`translate(${destaqueX} ${destaqueY - destaqueR})`} {...propsArrastoEsq("destaque")}>
            <rect x="-9" y="-9" width="18" height="18" fill="#ffffff" stroke="#c25e4e" strokeWidth="1.6" />
            <path d="M-4 0h8M0 -4v8" stroke="#c25e4e" strokeWidth="1.4" />
          </g>
        ) : null}

        {/* Pontos A, B, A1, B1 */}
        {([
          [trechoIni, redeY, "A"],
          [trechoFim, redeY, "B"],
          [trechoIni, redeY - 64, "A1"],
          [trechoFim, redeY + 64, "B1"],
        ] as [number, number, string][]).map(([x, y, rotulo]) => {
          const elemento: ElementoEditavel | null =
            rotulo === "A" ? "trecho-inicio" : rotulo === "B" ? "trecho-fim" : null;
          return (
          <g key={rotulo} {...(elemento ? propsArrastoEsq(elemento) : {})}>
            <circle cx={x} cy={y} r="13" fill="#ffffff" stroke="#5f7d95" strokeWidth="1.4" />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#43586c">
              {rotulo}
            </text>
          </g>
          );
        })}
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
        {d.editorAtivo ? (
          <g transform={`translate(${leakX} ${redeY})`} {...propsArrastoEsq("ponto")}>
            <circle r="16" fill="transparent" />
            <circle r="7" fill="#ffffff" stroke="#c25e4e" strokeWidth="2.2" />
            <circle r="2.4" fill="#c25e4e" />
          </g>
        ) : null}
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

export function LegendaCroqui({
  temRegistro,
  temRamal,
  temBaseImportada = false,
}: {
  temRegistro: boolean;
  temRamal: boolean;
  temBaseImportada?: boolean;
}) {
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
      {temBaseImportada ? (
        <span className={item}>
          <svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke={COR_BASE} strokeWidth="2" strokeDasharray="5 3" /></svg>
          Rede existente importada da base (DXF)
        </span>
      ) : null}
    </div>
  );
}
