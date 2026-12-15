// Shim standalone de "@hatch/space-sdk/map" (MapViewer da plataforma).
// Fora do Space não há o mapa base da plataforma; este substituto desenha
// os pontos/trechos em coordenadas proporcionais (lat/lon) sobre uma grade
// discreta, com clique para selecionar — e cada ponto linka para o
// OpenStreetMap. Para um mapa com ruas no standalone, troque este shim por
// Leaflet/MapLibre mantendo a mesma interface de props.
import type { ReactNode } from "react";

interface Lugar {
  label: string;
  lat: number;
  lng: number;
}

export function MapViewer(props: {
  className?: string;
  center?: { lat: number; lng: number };
  zoom?: number;
  places?: Lugar[];
  overlays?: unknown;
  selectedIndex?: number | null;
  onSelectPlace?: (indice: number | null) => void;
  marker?: (place: Lugar, indice: number, selecionado: boolean) => string;
  onUnavailable?: () => void;
  baseStyle?: string;
}): ReactNode {
  const lugares = props.places ?? [];
  const lats = lugares.map((l) => l.lat);
  const lngs = lugares.map((l) => l.lng);
  const minLat = Math.min(...lats, props.center?.lat ?? -12.93) - 0.02;
  const maxLat = Math.max(...lats, props.center?.lat ?? -12.93) + 0.02;
  const minLng = Math.min(...lngs, props.center?.lng ?? -38.43) - 0.02;
  const maxLng = Math.max(...lngs, props.center?.lng ?? -38.43) + 0.02;
  const x = (lng: number) => ((lng - minLng) / (maxLng - minLng)) * 100;
  const y = (lat: number) => (1 - (lat - minLat) / (maxLat - minLat)) * 100;

  return (
    <div
      className={props.className}
      style={{
        position: "relative",
        background:
          "repeating-linear-gradient(0deg, transparent, transparent 39px, var(--border) 40px), repeating-linear-gradient(90deg, transparent, transparent 39px, var(--border) 40px), var(--surface2)",
        overflow: "hidden",
      }}
      role="img"
      aria-label={`Mapa esquemático com ${lugares.length} intervenção(ões) georreferenciada(s)`}
    >
      <span
        style={{
          position: "absolute",
          left: 8,
          top: 8,
          fontSize: 11,
          color: "var(--dim)",
          background: "var(--surface)",
          padding: "2px 6px",
          border: "1px solid var(--border)",
        }}
      >
        Salvador · Lauro de Freitas/BA (esquemático no standalone)
      </span>
      {lugares.map((lugar, i) => {
        const selecionado = props.selectedIndex === i;
        return (
          <button
            key={`${lugar.label}-${i}`}
            type="button"
            title={`${lugar.label} — abrir no OpenStreetMap`}
            aria-label={`Selecionar ${lugar.label}`}
            onClick={() => props.onSelectPlace?.(selecionado ? null : i)}
            onDoubleClick={() =>
              window.open(
                `https://www.openstreetmap.org/?mlat=${lugar.lat}&mlon=${lugar.lng}#map=16/${lugar.lat}/${lugar.lng}`,
                "_blank",
              )
            }
            style={{
              position: "absolute",
              left: `${x(lugar.lng)}%`,
              top: `${y(lugar.lat)}%`,
              transform: "translate(-50%, -50%)",
              width: selecionado ? 16 : 12,
              height: selecionado ? 16 : 12,
              minHeight: 0,
              padding: 0,
              background: selecionado ? "#c25e4e" : "#5f7d95",
              border: "2px solid #fff",
              boxShadow: "0 0 0 1px rgba(95,125,149,.55)",
              cursor: "pointer",
            }}
          />
        );
      })}
      {lugares.length === 0 ? (
        <span
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--dim)",
            fontSize: 13,
          }}
        >
          Nenhuma intervenção georreferenciada nos filtros atuais.
        </span>
      ) : null}
    </div>
  );
}
