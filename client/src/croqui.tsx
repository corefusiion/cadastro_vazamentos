// Croqui no padrão da folha oficial Embasa (Geoprocessamento – UMBO):
// lotes/quadras em amarelo claro, redes existentes em linhas azuis/magenta
// rotuladas ao longo do traçado (DN50PVC, DN100PVC...), trecho novo/
// substituído em vermelho, símbolos de peças sobre a rede e grande círculo
// preto destacando a área da intervenção. Sem escala.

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

export function Croqui({ d }: { d: CroquiData }) {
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
