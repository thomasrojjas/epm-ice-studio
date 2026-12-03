import { useId } from "react";
import type { ReactNode } from "react";

import { bandForIce, bandLabel, formatNumber } from "@/lib/epm/data";
import type { Band, Household } from "@/lib/epm/data";

const archive = (points: number[][]) =>
  points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const angle = ((angleDeg - 180) * Math.PI) / 180;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
}

function arcPath(cx: number, cy: number, r: number, from: number, to: number) {
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  const sweep = to > from ? 1 : 0;
  return `M ${start[0]} ${start[1]} A ${r} ${r} 0 ${large} ${sweep} ${end[0]} ${end[1]}`;
}

export function Sparkline({
  values,
  width = 120,
  height = 36,
  className = "",
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const max = Math.max(...values);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 0.01);
  const points = values.map((value, index) => [
    (index / Math.max(values.length - 1, 1)) * width,
    height - ((value - min) / span) * (height - 4) - 2,
  ]);
  return (
    <svg
      aria-hidden="true"
      className={`epm-sparkline ${className}`}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <path d={archive(points)} fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function MiniCurve({
  laboral,
  finde,
  solar,
}: {
  laboral: number[];
  finde: number[];
  solar?: number[];
}) {
  const width = 260;
  const height = 64;
  const all = [...laboral, ...finde, ...(solar ?? [])];
  const max = Math.max(...all, 1);
  const make = (values: number[]) =>
    archive(
      values.map((value, index) => [
        6 + (index / 23) * (width - 12),
        height - 8 - (value / max) * (height - 18),
      ]),
    );
  return (
    <svg className="epm-mini-curve" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Curva horaria de 24 horas">
      {[0.25, 0.5, 0.75].map((fraction) => (
        <line
          key={fraction}
          x1="6"
          x2={width - 6}
          y1={8 + (height - 18) * fraction}
          y2={8 + (height - 18) * fraction}
          className="epm-chart-grid"
        />
      ))}
      <path d={make(solar ?? new Array(24).fill(0))} className="epm-chart-area epm-chart-area--solar" />
      <path d={make(finde)} className="epm-chart-line epm-chart-line--soft" fill="none" />
      <path d={make(laboral)} className="epm-chart-line epm-chart-line--strong" fill="none" />
      <circle cx={6 + (20 / 23) * (width - 12)} cy={height - 8 - (laboral[20] / max) * (height - 18)} r="3" className="epm-chart-dot" />
    </svg>
  );
}

export function Gauge({
  ice,
  size = 300,
  label = "Índice ICE",
}: {
  ice: number;
  size?: number;
  label?: string;
}) {
  const band = bandForIce(ice);
  const end = (ice / 100) * 180;
  return (
    <div className={`epm-gauge epm-gauge--${band}`} style={{ width: size, maxWidth: "100%" }}>
      <svg aria-hidden="true" viewBox="0 0 260 154">
        <path d={arcPath(130, 130, 98, 0, 180)} className="epm-gauge-track" />
        <path d={arcPath(130, 130, 98, 0, end)} className="epm-gauge-fill" />
        {[0, 25, 50, 75, 100].map((tick) => {
          const p = polar(130, 130, 84, (tick / 100) * 180);
          return (
            <g key={tick}>
              <circle cx={p[0]} cy={p[1]} r="1.4" className="epm-gauge-tick" />
              <text x={p[0]} y={p[1] + 13} textAnchor="middle" className="epm-gauge-tick-label">
                {tick}
              </text>
            </g>
          );
        })}
        <text x="130" y="106" textAnchor="middle" className="epm-gauge-value">
          {ice.toFixed(1)}
        </text>
        <text x="130" y="126" textAnchor="middle" className="epm-gauge-label">
          {label}
        </text>
      </svg>
      <span className={`epm-band epm-band--${band}`}>{bandLabel(band)}</span>
    </div>
  );
}

export function PcaScatter({
  points,
  onSelect,
}: {
  points: Array<{ id: string; x: number; y: number; archetype: string; band?: Band }>;
  onSelect?: (id: string) => void;
}) {
  const mapX = (value: number) => 24 + ((value + 4) / 8) * 472;
  const mapY = (value: number) => 232 - ((value + 4) / 8) * 190;
  return (
    <svg className="epm-scatter" viewBox="0 0 520 260" role="img" aria-label="Mapa PCA de los cuatro arquetipos">
      {[0, 1, 2, 3, 4].map((line) => (
        <g key={line}>
          <line x1="24" x2="496" y1={32 + line * 40} y2={32 + line * 40} className="epm-chart-grid" />
          <line x1={24 + line * 94} x2={24 + line * 94} y1="32" y2="232" className="epm-chart-grid" />
        </g>
      ))}
      <text x="260" y="252" textAnchor="middle" className="epm-chart-axis-label">
        Componente 1
      </text>
      <text x="8" y="132" textAnchor="middle" transform="rotate(-90 8 132)" className="epm-chart-axis-label">
        Componente 2
      </text>
      {points.map((point) => (
        <g
          key={point.id}
          className={`epm-scatter-point epm-scatter-point--${point.archetype}`}
          onClick={() => onSelect?.(point.id)}
          role={onSelect ? "button" : undefined}
          tabIndex={onSelect ? 0 : undefined}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") onSelect?.(point.id);
          }}
        >
          <circle cx={mapX(point.x)} cy={mapY(point.y)} r="7.5" />
          <text x={mapX(point.x)} y={mapY(point.y) - 12} textAnchor="middle">
            {point.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function IceBars({
  households,
  activeId,
  onSelect,
}: {
  households: Household[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  const sorted = [...households].sort((a, b) => b.ice - a.ice);
  return (
    <div className="epm-ice-bars" role="img" aria-label="22 hogares ordenados por ICE">
      {sorted.map((household) => {
        const band = household.band;
        return (
          <button
            key={household.id}
            type="button"
            className={`epm-ice-bar ${activeId === household.id ? "is-active" : ""}`}
            onClick={() => onSelect?.(household.id)}
            title={`${household.id} ${household.name}: ICE ${household.ice.toFixed(1)}`}
          >
            <span className={`epm-ice-bar__fill epm-bar--${band}`} style={{ height: `${household.ice}%` }} />
            <span className="epm-ice-bar__id">{household.id}</span>
          </button>
        );
      })}
    </div>
  );
}

export function HourlyChart({
  laboral,
  finde,
  solar,
  height = 240,
  showSolar = false,
}: {
  laboral: number[];
  finde: number[];
  solar?: number[];
  height?: number;
  showSolar?: boolean;
}) {
  const width = 760;
  const chartHeight = height - 34;
  const max = Math.max(...laboral, ...finde, ...(solar ?? []), 1);
  const map = (values: number[]) =>
    archive(
      values.map((value, index) => [
        34 + (index / 23) * (width - 52),
        chartHeight - (value / max) * (chartHeight - 26),
      ]),
    );
  const area = (values: number[]) => {
    const line = values.map((value, index) => [
      34 + (index / 23) * (width - 52),
      chartHeight - (value / max) * (chartHeight - 26),
    ]);
    return `${archive(line)} L ${width - 18},${chartHeight} L 34,${chartHeight} Z`;
  };
  return (
    <svg className="epm-hourly" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Curva horaria comparada de día laboral y fin de semana">
      {[0, 4, 8, 12, 16, 20].map((hour) => (
        <g key={hour}>
          <line
            x1={34 + (hour / 23) * (width - 52)}
            x2={34 + (hour / 23) * (width - 52)}
            y1="8"
            y2={chartHeight}
            className="epm-chart-grid"
          />
          <text x={34 + (hour / 23) * (width - 52)} y={height - 8} textAnchor="middle" className="epm-chart-axis-label">
            {String(hour).padStart(2, "0")}h
          </text>
        </g>
      ))}
      {showSolar ? <path d={area(solar ?? [])} className="epm-chart-area epm-chart-area--solar" /> : null}
      <path d={map(finde)} className="epm-chart-line epm-chart-line--soft" fill="none" />
      <path d={map(laboral)} className="epm-chart-line epm-chart-line--strong" fill="none" />
      <g className="epm-chart-marker">
        <line x1={34 + (4 / 23) * (width - 52)} x2={34 + (4 / 23) * (width - 52)} y1="14" y2={chartHeight} />
        <text x={34 + (4 / 23) * (width - 52) + 8} y="26">Valle 4:00</text>
      </g>
      <g className="epm-chart-marker epm-chart-marker--peak">
        <line x1={34 + (20 / 23) * (width - 52)} x2={34 + (20 / 23) * (width - 52)} y1="14" y2={chartHeight} />
        <text x={34 + (20 / 23) * (width - 52) - 8} y="26" textAnchor="end">Pico 20:00</text>
      </g>
    </svg>
  );
}

export function Radar({
  values,
  size = 260,
}: {
  values: { label: string; value: number }[];
  size?: number;
}) {
  const cx = 130;
  const cy = 132;
  const radius = 83;
  const points = values.map((item, index) => {
    const angle = (Math.PI * 2 * index) / values.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, item.value)) / 100) * radius;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  });
  return (
    <svg viewBox="0 0 260 270" width={size} height={size} role="img" aria-label="Radar de cuatro subíndices ICE">
      {[0.25, 0.5, 0.75, 1].map((scale) => (
        <polygon
          key={scale}
          points={values
            .map((_, index) => {
              const angle = (Math.PI * 2 * index) / values.length - Math.PI / 2;
              return `${cx + Math.cos(angle) * radius * scale},${cy + Math.sin(angle) * radius * scale}`;
            })
            .join(" ")}
          className="epm-radar-grid"
        />
      ))}
      {values.map((item, index) => {
        const angle = (Math.PI * 2 * index) / values.length - Math.PI / 2;
        return (
          <line
            key={item.label}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(angle) * radius}
            y2={cy + Math.sin(angle) * radius}
            className="epm-radar-spoke"
          />
        );
      })}
      <polygon points={points.map((point) => point.join(",")).join(" ")} className="epm-radar-shape" />
      {points.map((point, index) => (
        <circle key={values[index].label} cx={point[0]} cy={point[1]} r="3.6" className="epm-radar-dot" />
      ))}
      {values.map((item, index) => {
        const angle = (Math.PI * 2 * index) / values.length - Math.PI / 2;
        const x = cx + Math.cos(angle) * (radius + 30);
        const y = cy + Math.sin(angle) * (radius + 25);
        return (
          <g key={item.label}>
            <text x={x} y={y - 4} textAnchor="middle" className="epm-radar-label">
              {item.label}
            </text>
            <text x={x} y={y + 11} textAnchor="middle" className="epm-radar-value">
              {Math.round(item.value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function NilmBars({ household }: { household: Household }) {
  return (
    <div className="epm-nilm">
      {household.nilm.map((slice) => (
        <div className="epm-nilm__row" key={slice.label}>
          <div className="epm-nilm__label">
            <span>{slice.label}</span>
            <small>{slice.note}</small>
          </div>
          <div className="epm-nilm__track">
            <span style={{ width: `${slice.share}%` }} />
          </div>
          <div className="epm-nilm__value">
            <strong>{slice.share}%</strong>
            <small>{formatNumber(slice.kwh, 1)} kWh</small>
          </div>
        </div>
      ))}
    </div>
  );
}

export function HistoryChart({ household }: { household: Household }) {
  const width = 760;
  const height = 270;
  const chartHeight = 218;
  const maxKwh = Math.max(...household.history.map((item) => item.kwh));
  const maxBill = Math.max(...household.history.map((item) => item.billCop));
  const barWidth = 22;
  const gap = (width - 60) / household.history.length;
  return (
    <svg className="epm-history" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Consumo mensual y factura de ${household.id}`}>
      {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
        <line key={fraction} x1="48" x2={width - 18} y1={28 + fraction * (chartHeight - 38)} y2={28 + fraction * (chartHeight - 38)} className="epm-chart-grid" />
      ))}
      {household.history.map((item, index) => {
        const x = 54 + index * gap;
        const h = (item.kwh / maxKwh) * (chartHeight - 54);
        return (
          <g key={item.month}>
            <rect
              x={x}
              y={chartHeight - h}
              width={barWidth}
              height={h}
              rx="2"
              className={item.paidOnTime ? "epm-history-bar epm-history-bar--paid" : "epm-history-bar epm-history-bar--late"}
            >
              <title>{`${item.month}: ${item.kwh} kWh, ${item.paidOnTime ? "pagada a tiempo" : "mora"}`}</title>
            </rect>
            {index % 3 === 0 ? (
              <text x={x + barWidth / 2} y={height - 18} textAnchor="middle" className="epm-chart-axis-label">
                {item.month.replace(" 2025", "·25").replace(" 2026", "·26")}
              </text>
            ) : null}
          </g>
        );
      })}
      <polyline
        points={household.history
          .map((item, index) => {
            const x = 54 + index * gap + barWidth / 2;
            const y = 28 + (1 - item.billCop / maxBill) * (chartHeight - 52);
            return `${x},${y}`;
          })
          .join(" ")}
        className="epm-history-line"
      />
      <text x="10" y="48" className="epm-chart-axis-label">
        kWh
      </text>
      <text x={width - 18} y="20" textAnchor="end" className="epm-chart-axis-label">
        línea: factura COP
      </text>
    </svg>
  );
}

export function ScenarioBars({
  data,
}: {
  data: Array<{ label: string; gwh: number; water: number; active?: boolean }>;
}) {
  const max = Math.max(...data.map((item) => item.gwh), 1);
  return (
    <div className="epm-scenario-bars">
      {data.map((item) => (
        <div key={item.label} className={`epm-scenario-bar ${item.active ? "is-active" : ""}`}>
          <div className="epm-scenario-bar__track">
            <span style={{ height: `${(item.gwh / max) * 100}%` }} />
          </div>
          <strong>{item.gwh.toFixed(0)} GWh</strong>
          <span>{item.label} de adopción</span>
          <small>{(item.water / 1_000_000).toFixed(1)}M m³</small>
        </div>
      ))}
    </div>
  );
}

export function SilhouetteBars({
  data,
}: {
  data: Array<{ k: number; featureSet: string; score: number; selected: boolean }>;
}) {
  return (
    <div className="epm-silhouette">
      {data.map((row) => (
        <div key={`${row.k}-${row.featureSet}`} className={`epm-silhouette__row ${row.selected ? "is-selected" : ""}`}>
          <span className="epm-silhouette__name">
            k={row.k} · {row.featureSet}
            {row.selected ? <em>Seleccionada</em> : null}
          </span>
          <div className="epm-silhouette__track">
            <span style={{ width: `${(row.score / 0.3) * 100}%` }} />
          </div>
          <strong>{row.score.toFixed(3)}</strong>
        </div>
      ))}
    </div>
  );
}

export function ImportanceBars({
  data,
}: {
  data: Array<{ label: string; value: number; direction: "risk" | "protect"; detail: string }>;
}) {
  const max = Math.max(...data.map((item) => Math.abs(item.value)));
  return (
    <div className="epm-importance">
      <div className="epm-importance__legend">
        <span className="is-risk">Aumenta riesgo</span>
        <span className="is-protect">Protege</span>
      </div>
      {[...data]
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .map((item) => (
          <div className="epm-importance__row" key={item.label} title={item.detail}>
            <span className="epm-importance__label">{item.label}</span>
            <div className="epm-importance__track">
              <span className="epm-importance__center" />
              <span
                className={`epm-importance__fill epm-importance__fill--${item.direction}`}
                style={
                  item.direction === "risk"
                    ? { left: "50%", width: `${(Math.abs(item.value) / max) * 48}%` }
                    : { right: "50%", width: `${(Math.abs(item.value) / max) * 48}%` }
                }
              />
            </div>
            <strong className={item.direction === "risk" ? "epm-value-risk" : "epm-value-protect"}>
              {item.value > 0 ? "+" : ""}
              {item.value.toFixed(2)}
            </strong>
          </div>
        ))}
    </div>
  );
}

export function Donut({
  value,
  label,
  caption,
  color = "aqua",
}: {
  value: number;
  label: string;
  caption?: string;
  color?: "aqua" | "green" | "amber" | "red";
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={`epm-donut epm-donut--${color}`}>
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r={radius} className="epm-donut__track" />
        <circle
          cx="55"
          cy="55"
          r={radius}
          className="epm-donut__value"
          strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
        />
      </svg>
      <div className="epm-donut__label">
        <strong>{Math.round(value)}%</strong>
        <span>{label}</span>
        {caption ? <small>{caption}</small> : null}
      </div>
    </div>
  );
}

export function KpiPair({
  label,
  value,
  detail,
  icon,
  tone = "green",
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  icon?: ReactNode;
  tone?: "green" | "aqua" | "amber" | "red" | "ink";
}) {
  return (
    <div className={`epm-kpi epm-kpi--${tone}`}>
      <div className="epm-kpi__top">
        <span>{label}</span>
        {icon}
      </div>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

export function MeterCurve({
  laboral,
  width = 280,
  height = 58,
  accentId,
}: {
  laboral: number[];
  width?: number;
  height?: number;
  accentId?: string;
}) {
  const gradientId = useId();
  const max = Math.max(...laboral, 1);
  const points = laboral.map((value, index) => [
    8 + (index / 23) * (width - 16),
    height - 6 - (value / max) * (height - 16),
  ]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="epm-meter-curve" aria-hidden="true" data-accent={accentId}>
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" className="epm-meter-curve__stop-high" />
          <stop offset="100%" className="epm-meter-curve__stop-low" />
        </linearGradient>
      </defs>
      <path d={`${archive(points)} L ${width - 8},${height} L 8,${height} Z`} fill={`url(#${gradientId})`} />
      <path d={archive(points)} className="epm-meter-curve__line" fill="none" />
      <circle cx={points[20][0]} cy={points[20][1]} r="2.6" className="epm-meter-curve__dot" />
    </svg>
  );
}
