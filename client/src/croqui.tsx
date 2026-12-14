// Croqui técnico esquemático (sem escala) desenhado em SVG a partir dos
// dados da ficha: rua, calçadas, lotes, rede de água com diâmetro, trecho
// substituído, escavação hachurada, ponto do vazamento, registro, ramal e
// cotas. Atualiza ao vivo conforme o formulário muda.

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
}

export function fmt(n: number, casas = 2): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const NORTE_DEG: Record<string, number> = {
  N: 0, NE: 45, L: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315,
};

// Paleta clean: azul bebê fraquinho, bege e linhas finas com pouca opacidade.
const AZUL = "#8fb8d4";
const AZUL_ESC = "#6e8ca3";
const BEGE = "#c49a78";
const CINZA = "#a3abb4";

export function Croqui({ d }: { d: CroquiData }) {
  const redeY = d.ladoRua === "norte" ? 232 : d.ladoRua === "sul" ? 328 : 280;
  const meioFioY = d.ladoRua === "sul" ? 356 : 204;
  const leakX = 230 + (clamp(d.posicaoPct, 0, 100) / 100) * 500;
  const escW = clamp(d.escCompM * 52, 70, 250);
  const escH = clamp(d.escLargM * 52, 52, 145);
  const trechoPx = clamp(d.trechoM * 52, 34, 330);
  const cotaTrechoY = d.ladoRua === "sul" ? redeY + 62 : redeY - 62;
  const registroX = Math.max(196, leakX - escW / 2 - 74);
  const ramalX = leakX + 44;
  const ramalDir = d.ladoRua === "sul" ? 1 : -1;
  const ramalFimY = redeY + ramalDir * (d.ladoRua === "centro" ? 112 : 64);
  const rotuloRedeX = leakX > 470 ? 292 : 648;
  const cotaAfastX = clamp(leakX + escW / 2 + 40, 240, 772);
  const norteDeg = NORTE_DEG[d.norte] ?? 0;

  const lotesTopo = [196, 308, 420, 532, 644];
  const loteRefIdx = clamp(Math.round((leakX - 244) / 112), 0, 4);

  return (
    <svg
      viewBox="0 0 800 540"
      role="img"
      aria-label={`Croqui esquemático da correção de vazamento em ${d.logradouro || "logradouro não informado"}, rede ${d.material} de ${d.diametroMm} milímetros`}
      className="block h-auto w-full"
      fontFamily="'Archivo', system-ui, sans-serif"
    >
      <defs>
        <pattern id="hachura" width="9" height="9" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#faf5ec" />
          <line x1="0" y1="0" x2="0" y2="9" stroke={BEGE} strokeWidth="1" opacity="0.45" />
        </pattern>
        <pattern id="grade" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M25 0H0V25" fill="none" stroke="#e9e2d2" strokeWidth="0.6" opacity="0.6" />
        </pattern>
        <marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill={AZUL_ESC} />
        </marker>
        <marker id="setaLaranja" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill={BEGE} />
        </marker>
      </defs>

      <rect x="0" y="0" width="800" height="540" fill="#fffefa" />
      <rect x="0" y="0" width="800" height="540" fill="url(#grade)" />

      {/* Lotes / edificações */}
      {lotesTopo.map((x, i) => {
        const ref = d.ladoRua !== "sul" && i === loteRefIdx;
        return (
          <g key={`topo-${x}`}>
            <rect x={x} y="44" width="100" height="112" fill={ref ? "#e8f1f8" : "#f7f2e7"} stroke={ref ? AZUL : "#ddd4c0"} strokeWidth={ref ? 1.2 : 0.8} />
            <rect x={x + 16} y="62" width="68" height="62" fill="none" stroke="#cfc5ad" strokeWidth="0.8" />
            <path d={`M${x + 16} 62 L${x + 50} 40 L${x + 84} 62`} fill="none" stroke="#cfc5ad" strokeWidth="0.8" transform="translate(0 22)" />
            <text x={x + 50} y="146" textAnchor="middle" fontSize="11" fill={CINZA} letterSpacing="2">
              {ref && d.numeroRef ? `Nº ${d.numeroRef}` : "LOTE"}
            </text>
          </g>
        );
      })}
      {lotesTopo.map((x, i) => {
        const ref = d.ladoRua === "sul" && i === loteRefIdx;
        return (
          <g key={`baixo-${x}`}>
            <rect x={x} y="404" width="100" height="104" fill={ref ? "#e8f1f8" : "#f7f2e7"} stroke={ref ? AZUL : "#ddd4c0"} strokeWidth={ref ? 1.2 : 0.8} />
            <rect x={x + 16} y="424" width="68" height="56" fill="none" stroke="#cfc5ad" strokeWidth="0.8" />
            <text x={x + 50} y="498" textAnchor="middle" fontSize="11" fill={CINZA} letterSpacing="2">
              {ref && d.numeroRef ? `Nº ${d.numeroRef}` : "LOTE"}
            </text>
          </g>
        );
      })}

      {/* Rua transversal */}
      <rect x="84" y="0" width="80" height="540" fill="#ede6d7" />
      <line x1="124" y1="0" x2="124" y2="540" stroke="#fffefa" strokeWidth="1" strokeDasharray="16 12" opacity="0.8" />
      <line x1="84" y1="0" x2="84" y2="540" stroke="#d3c9b2" strokeWidth="1" />
      <line x1="164" y1="0" x2="164" y2="540" stroke="#d3c9b2" strokeWidth="1" />
      {d.transversal ? (
        <text x="116" y="486" fontSize="13" fontWeight="500" fill="#9a9181" letterSpacing="1.5" transform="rotate(-90 116 486)" textAnchor="middle">
          {d.transversal.toUpperCase()}
        </text>
      ) : null}

      {/* Calçadas e leito da rua principal */}
      <rect x="164" y="168" width="636" height="36" fill="#f3eee2" />
      <rect x="164" y="356" width="636" height="36" fill="#f3eee2" />
      <rect x="164" y="204" width="636" height="152" fill="#eae3d3" />
      <rect x="0" y="204" width="84" height="152" fill="#eae3d3" />
      <line x1="164" y1="204" x2="800" y2="204" stroke="#c9bda0" strokeWidth="0.9" />
      <line x1="164" y1="356" x2="800" y2="356" stroke="#c9bda0" strokeWidth="0.9" />
      <line x1="164" y1="168" x2="800" y2="168" stroke="#ddd4c0" strokeWidth="0.8" />
      <line x1="164" y1="392" x2="800" y2="392" stroke="#ddd4c0" strokeWidth="0.8" />
      {/* juntas da calçada */}
      {[280, 392, 504, 616, 728].map((x) => (
        <g key={x} stroke="#e2dac8" strokeWidth="0.8">
          <line x1={x} y1="168" x2={x} y2="204" />
          <line x1={x} y1="356" x2={x} y2="392" />
        </g>
      ))}
      {/* eixo da rua */}
      <line x1="164" y1="280" x2="800" y2="280" stroke="#fffefa" strokeWidth="2" strokeDasharray="22 16" opacity={d.ladoRua === "centro" ? 0.35 : 0.9} />
      <text x="492" y={d.ladoRua === "sul" ? 246 : 340} textAnchor="middle" fontSize="16" fontWeight="500" fill="#a29883" letterSpacing="3">
        {(d.logradouro || "LOGRADOURO").toUpperCase()}
      </text>

      {/* Rede de água existente */}
      <line x1="176" y1={redeY} x2="788" y2={redeY} stroke={AZUL} strokeWidth="3.2" strokeLinecap="round" />
      <line x1="176" y1={redeY} x2="788" y2={redeY} stroke="#d6e7f2" strokeWidth="0.9" strokeDasharray="2 10" strokeLinecap="round" />
      {/* nós da rede */}
      {[196, 776].map((x) => (
        <g key={x}>
          <circle cx={x} cy={redeY} r="8" fill="#ffffff" stroke={AZUL} strokeWidth="0.9" />
          <circle cx={x} cy={redeY} r="2.6" fill={AZUL} />
        </g>
      ))}

      {/* Ramal predial */}
      {d.temRamal ? (
        <g>
          <line x1={ramalX} y1={redeY} x2={ramalX} y2={ramalFimY} stroke={AZUL} strokeWidth="2" />
          <circle cx={ramalX} cy={redeY} r="6" fill="#ffffff" stroke={AZUL} strokeWidth="1.3" />
          <rect x={ramalX - 11} y={ramalFimY + (ramalDir < 0 ? -12 : 2)} width="22" height="12" fill="#ffffff" stroke={AZUL} strokeWidth="1.1" />
          <text
            x={ramalX + 14}
            y={(redeY + ramalFimY) / 2}
            fontSize="11"
            fontWeight="500"
            fill={AZUL_ESC}
            textAnchor="middle"
            transform={`rotate(-90 ${ramalX + 14} ${(redeY + ramalFimY) / 2})`}
          >
            ramal / hidrômetro
          </text>
        </g>
      ) : null}

      {/* Registro / válvula */}
      {d.temRegistro ? (
        <g>
          <circle cx={registroX} cy={redeY} r="15" fill="#ffffff" stroke={AZUL_ESC} strokeWidth="0.9" />
          <path
            d={`M${registroX - 10} ${redeY - 8} L${registroX + 10} ${redeY + 8} L${registroX + 10} ${redeY - 8} L${registroX - 10} ${redeY + 8} Z`}
            fill="none" stroke={AZUL_ESC} strokeWidth="1.1"
          />
          <text x={registroX} y={redeY + (d.ladoRua === "sul" ? -24 : 34)} textAnchor="middle" fontSize="11" fontWeight="500" fill={AZUL_ESC}>
            registro
          </text>
        </g>
      ) : null}

      {/* Escavação */}
      <rect
        x={leakX - escW / 2} y={redeY - escH / 2} width={escW} height={escH}
        fill="url(#hachura)" stroke={BEGE} strokeWidth="0.9" strokeDasharray="8 5"
      />
      {/* Trecho substituído */}
      <line
        x1={leakX - trechoPx / 2} y1={redeY} x2={leakX + trechoPx / 2} y2={redeY}
        stroke={BEGE} strokeWidth="6.5" strokeLinecap="round" opacity="0.85"
      />
      <line
        x1={leakX - trechoPx / 2} y1={redeY} x2={leakX + trechoPx / 2} y2={redeY}
        stroke="#fffefa" strokeWidth="0.9" strokeDasharray="8 6"
      />
      {/* luvas nas extremidades do trecho */}
      {[leakX - trechoPx / 2, leakX + trechoPx / 2].map((x) => (
        <rect key={x} x={x - 5} y={redeY - 11} width="10" height="22" fill="#ffffff" stroke={BEGE} strokeWidth="1.3" />
      ))}

      {/* Ponto do vazamento */}
      <g>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <line
              key={deg}
              x1={leakX + Math.cos(rad) * 17} y1={redeY + Math.sin(rad) * 17}
              x2={leakX + Math.cos(rad) * 26} y2={redeY + Math.sin(rad) * 26}
              stroke={BEGE} strokeWidth="1" strokeLinecap="round"
            />
          );
        })}
        <circle cx={leakX} cy={redeY} r="15" fill="#ffffff" stroke={BEGE} strokeWidth="1.8" />
        <path d={`M${leakX - 7} ${redeY - 7} L${leakX + 7} ${redeY + 7} M${leakX + 7} ${redeY - 7} L${leakX - 7} ${redeY + 7}`} stroke={BEGE} strokeWidth="1.8" strokeLinecap="round" />
      </g>

      {/* Rótulo da rede */}
      <g>
        <rect x={rotuloRedeX - 86} y={redeY - 42} width="172" height="26" fill="#fffefa" stroke="#bcd4e8" strokeWidth="1" />
        <text x={rotuloRedeX} y={redeY - 24} textAnchor="middle" fontSize="14" fontWeight="500" fill="#5f7d95" fontFamily="'IBM Plex Mono', monospace">
          {`Ø ${fmt(d.diametroMm, 0)} mm · ${d.material || "—"}`}
        </text>
        <line x1={rotuloRedeX} y1={redeY - 16} x2={rotuloRedeX} y2={redeY - 6} stroke={AZUL} strokeWidth="1" />
      </g>

      {/* Cota do trecho substituído */}
      <g stroke={BEGE} strokeWidth="1">
        <line x1={leakX - trechoPx / 2} y1={redeY + (d.ladoRua === "sul" ? 16 : -16)} x2={leakX - trechoPx / 2} y2={cotaTrechoY + (d.ladoRua === "sul" ? 8 : -8)} strokeDasharray="3 3" />
        <line x1={leakX + trechoPx / 2} y1={redeY + (d.ladoRua === "sul" ? 16 : -16)} x2={leakX + trechoPx / 2} y2={cotaTrechoY + (d.ladoRua === "sul" ? 8 : -8)} strokeDasharray="3 3" />
        <line x1={leakX - trechoPx / 2} y1={cotaTrechoY} x2={leakX + trechoPx / 2} y2={cotaTrechoY} markerStart="url(#setaLaranja)" markerEnd="url(#setaLaranja)" />
      </g>
      <rect x={leakX - 92} y={cotaTrechoY - 13} width="184" height="26" fill="#ffffff" stroke={BEGE} strokeWidth="0.9" />
      <text x={leakX} y={cotaTrechoY + 5} textAnchor="middle" fontSize="13.5" fontWeight="500" fill="#8a6d4f" fontFamily="'IBM Plex Mono', monospace">
        {`${fmt(d.trechoM)} m substituídos`}
      </text>

      {/* Cota de afastamento do meio-fio */}
      {d.afastamentoMeioFioM > 0 && d.ladoRua !== "centro" ? (
        <g>
          <line x1={cotaAfastX} y1={meioFioY} x2={cotaAfastX} y2={redeY} stroke={AZUL_ESC} strokeWidth="1" markerStart="url(#seta)" markerEnd="url(#seta)" />
          <rect x={cotaAfastX + 8} y={(meioFioY + redeY) / 2 - 12} width="76" height="24" fill="#ffffff" stroke={AZUL_ESC} strokeWidth="0.9" />
          <text x={cotaAfastX + 46} y={(meioFioY + redeY) / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="500" fill={AZUL_ESC} fontFamily="'IBM Plex Mono', monospace">
            {`${fmt(d.afastamentoMeioFioM)} m`}
          </text>
          <text x={cotaAfastX + 46} y={meioFioY + (d.ladoRua === "sul" ? 34 : -24)} textAnchor="middle" fontSize="10.5" fill={CINZA}>
            meio-fio
          </text>
        </g>
      ) : null}

      {/* Rótulos escavação e vazamento */}
      <g fontSize="12" fontWeight="500">
        <line x1={leakX - escW / 2 + 8} y1={redeY - escH / 2} x2={clamp(leakX - escW / 2 - 120, 300, 640)} y2={redeY - escH / 2 - 44} stroke={BEGE} strokeWidth="0.9" />
        <rect x={clamp(leakX - escW / 2 - 316, 176, 440)} y={redeY - escH / 2 - 72} width="196" height="26" fill="#ffffff" stroke={BEGE} strokeWidth="0.9" />
        <text x={clamp(leakX - escW / 2 - 316, 176, 440) + 98} y={redeY - escH / 2 - 54} textAnchor="middle" fill="#8a6d4f" fontFamily="'IBM Plex Mono', monospace" fontSize="12.5">
          {`ESCAVAÇÃO ${fmt(d.escCompM)} × ${fmt(d.escLargM)} m`}
        </text>
      </g>

      {/* Norte */}
      <g transform={`translate(748 72)`}>
        <circle r="30" fill="#ffffff" stroke={AZUL_ESC} strokeWidth="1.1" />
        <g transform={`rotate(${norteDeg})`}>
          <polygon points="0,-24 8,8 0,2 -8,8" fill={AZUL_ESC} />
          <polygon points="0,24 6,4 -6,4" fill="#d6e7f2" />
        </g>
        <text y="-38" textAnchor="middle" fontSize="15" fontWeight="500" fill={AZUL_ESC}>N</text>
      </g>

      <text x="788" y="528" textAnchor="end" fontSize="11" fill={CINZA} fontFamily="'IBM Plex Mono', monospace" letterSpacing="1">
        CROQUI ESQUEMÁTICO · SEM ESCALA
      </text>
      <text x="176" y="528" fontSize="11" fill={CINZA} fontFamily="'IBM Plex Mono', monospace" letterSpacing="1">
        {d.ladoRua === "norte" ? "REDE NO LADO NORTE DA VIA" : d.ladoRua === "sul" ? "REDE NO LADO SUL DA VIA" : "REDE NO EIXO DA VIA"}
      </text>
    </svg>
  );
}

export function LegendaCroqui({ temRegistro, temRamal }: { temRegistro: boolean; temRamal: boolean }) {
  const item = "flex items-center gap-2 text-[11px] leading-tight text-[#7c8590]";
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      <span className={item}>
        <svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke={AZUL} strokeWidth="3" strokeLinecap="round" /></svg>
        Rede de água existente
      </span>
      <span className={item}>
        <svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke={BEGE} strokeWidth="5" strokeLinecap="round" /></svg>
        Trecho substituído
      </span>
      <span className={item}>
        <svg width="20" height="20" aria-hidden="true">
          <circle cx="10" cy="10" r="7" fill="#fff" stroke={BEGE} strokeWidth="1.6" />
          <path d="M6 6 L14 14 M14 6 L6 14" stroke={BEGE} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        Ponto do vazamento
      </span>
      <span className={item}>
        <svg width="26" height="16" aria-hidden="true">
          <rect x="1" y="1" width="24" height="14" fill="#faf5ec" stroke={BEGE} strokeWidth="1.8" strokeDasharray="4 3" />
        </svg>
        Área escavada
      </span>
      {temRegistro ? (
        <span className={item}>
          <svg width="20" height="20" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="#fff" stroke={AZUL_ESC} strokeWidth="1.1" />
            <path d="M5 6 L15 14 L15 6 L5 14 Z" fill="none" stroke={AZUL_ESC} strokeWidth="0.9" />
          </svg>
          Registro / válvula
        </span>
      ) : null}
      {temRamal ? (
        <span className={item}>
          <svg width="20" height="20" aria-hidden="true">
            <line x1="10" y1="19" x2="10" y2="6" stroke={AZUL} strokeWidth="2" />
            <rect x="3" y="1" width="14" height="7" fill="#fff" stroke={AZUL} strokeWidth="1" />
          </svg>
          Ramal / hidrômetro
        </span>
      ) : null}
      <span className={item}>
        <svg width="20" height="20" aria-hidden="true">
          <circle cx="10" cy="10" r="7" fill="#fff" stroke={AZUL} strokeWidth="1.3" />
          <circle cx="10" cy="10" r="2.4" fill={AZUL} />
        </svg>
        Nó da rede
      </span>
    </div>
  );
}
