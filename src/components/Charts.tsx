import { useMemo, useState } from "react";
import { useFilmMode } from "../hooks/useFilmMode";

export interface BarDatum {
  label: string;
  value: number;
  subLabel?: string;
  color?: string;
}

interface BarChartSvgProps {
  data: BarDatum[];
  height?: number;
  maxBars?: number;
  activeLabel?: string | null;
  onSelectBar?: (datum: BarDatum) => void;
  valueFormatter?: (v: number) => string;
  ariaLabel: string;
}

const COLOR_PALETTE = [
  "#ff4d8d",
  "#8b5cf6",
  "#06b6d4",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#6366f1",
  "#14b8a6",
];

const BW_PALETTE = [
  "#141412",
  "#2f2e2a",
  "#4c4943",
  "#6b675e",
  "#898479",
  "#3c3a35",
];

export function BarChartSvg({
  data,
  height = 240,
  activeLabel = null,
  onSelectBar,
  valueFormatter = (v) => String(v),
  ariaLabel,
}: BarChartSvgProps) {
  const { mode } = useFilmMode();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const palette = mode === "color" ? COLOR_PALETTE : BW_PALETTE;

  const maxVal = useMemo(() => {
    const m = Math.max(1, ...data.map((d) => d.value));
    return m;
  }, [data]);

  const width = Math.max(460, data.length * 46);
  const padTop = 28;
  const padBottom = 48;
  const padX = 20;
  const innerH = height - padTop - padBottom;
  const step = (width - padX * 2) / Math.max(1, data.length);
  const barW = Math.min(34, Math.max(12, step * 0.64));

  return (
    <div className="w-full overflow-x-auto pb-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[420px] select-none"
        role="img"
        aria-label={ariaLabel}
      >
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padTop + innerH * (1 - frac);
          return (
            <line
              key={frac}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray="3 4"
            />
          );
        })}

        {data.map((d, idx) => {
          const barH = Math.max(2, (d.value / maxVal) * innerH);
          const x = padX + idx * step + (step - barW) / 2;
          const y = padTop + innerH - barH;
          const isActive = activeLabel === d.label;
          const isHovered = hoveredIdx === idx;
          const fill =
            mode === "color"
              ? d.color ?? palette[idx % palette.length]
              : palette[idx % palette.length];

          return (
            <g
              key={d.label}
              className={onSelectBar ? "cursor-pointer" : undefined}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectBar?.(d)}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={fill}
                opacity={
                  activeLabel && !isActive ? 0.35 : isHovered || isActive ? 1 : 0.88
                }
                stroke={isActive ? "var(--ink)" : "none"}
                strokeWidth={isActive ? 2 : 0}
                style={{ transition: "height 0.35s ease, y 0.35s ease, opacity 0.2s ease" }}
              />
              <text
                x={x + barW / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill="var(--ink)"
                opacity={isHovered || isActive || data.length <= 14 ? 0.95 : 0.7}
              >
                {valueFormatter(d.value)}
              </text>
              <text
                x={x + barW / 2}
                y={padTop + innerH + 16}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill="var(--ink-muted)"
              >
                {d.label.length > 9 ? `${d.label.slice(0, 8)}…` : d.label}
              </text>
              {d.subLabel ? (
                <text
                  x={x + barW / 2}
                  y={padTop + innerH + 30}
                  textAnchor="middle"
                  fontSize={9}
                  fill="var(--ink-faint)"
                >
                  {d.subLabel}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface LineSeries {
  id: string;
  label: string;
  color?: string;
  dashed?: boolean;
  values: (number | null)[];
}

interface LineChartSvgProps {
  labels: string[];
  series: LineSeries[];
  height?: number;
  minY?: number;
  maxY?: number;
  ariaLabel: string;
}

export function LineChartSvg({
  labels,
  series,
  height = 240,
  minY = 4,
  maxY = 10,
  ariaLabel,
}: LineChartSvgProps) {
  const { mode } = useFilmMode();
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const palette = mode === "color" ? COLOR_PALETTE : BW_PALETTE;

  const width = 620;
  const padL = 38;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const xStep = innerW / Math.max(1, labels.length - 1);

  const yPos = (v: number) => {
    const clamped = Math.max(minY, Math.min(maxY, v));
    return padT + innerH * (1 - (clamped - minY) / (maxY - minY));
  };

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full select-none" role="img" aria-label={ariaLabel}>
        {[4, 6, 8, 10].map((tick) => {
          if (tick < minY || tick > maxY) return null;
          const y = yPos(tick);
          return (
            <g key={tick}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize={10} fontFamily="var(--font-mono)" fill="var(--ink-faint)">
                {tick}
              </text>
            </g>
          );
        })}

        {labels.map((lbl, idx) => {
          const x = padL + idx * xStep;
          return (
            <g key={lbl}>
              {hoverCol === idx ? (
                <line x1={x} x2={x} y1={padT} y2={padT + innerH} stroke="var(--border-strong)" strokeWidth={1.5} />
              ) : null}
              <text x={x} y={height - 10} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
                {lbl}
              </text>
              <rect
                x={x - xStep / 2}
                y={padT}
                width={xStep}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverCol(idx)}
                onMouseLeave={() => setHoverCol(null)}
              />
            </g>
          );
        })}

        {series.map((s, sIdx) => {
          const stroke = s.color ?? palette[sIdx % palette.length];
          const pts: { x: number; y: number; v: number; idx: number }[] = [];
          s.values.forEach((v, idx) => {
            if (v !== null && v !== undefined) {
              pts.push({ x: padL + idx * xStep, y: yPos(v), v, idx });
            }
          });
          if (pts.length === 0) return null;
          const pathD = pts
            .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(" ");

          return (
            <g key={s.id}>
              <path
                d={pathD}
                fill="none"
                stroke={stroke}
                strokeWidth={s.dashed ? 2 : 2.6}
                strokeDasharray={s.dashed ? "5 5" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {pts.map((p) => {
                const active = hoverCol === p.idx;
                return (
                  <g key={p.idx}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={active ? 5.5 : 3.5}
                      fill={active ? "var(--bg)" : stroke}
                      stroke={stroke}
                      strokeWidth={2}
                    />
                    {active ? (
                      <text
                        x={p.x}
                        y={p.y - 10}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="var(--font-mono)"
                        fill="var(--ink)"
                      >
                        {p.v.toFixed(2)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {series.map((s, idx) => {
          const c = s.color ?? palette[idx % palette.length];
          return (
            <span key={s.id} className="inline-flex items-center gap-1.5 font-mono-tech text-[var(--ink-muted)]">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: c }}
                aria-hidden="true"
              />
              <span>{s.label}</span>
              {hoverCol !== null && s.values[hoverCol] !== null && s.values[hoverCol] !== undefined ? (
                <strong className="text-[var(--ink)]">{(s.values[hoverCol] as number).toFixed(2)}</strong>
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

interface DonutDatum {
  label: string;
  value: number;
}

export function DonutChartSvg({
  data,
  activeLabel = null,
  onSelect,
  centerTitle,
  centerValue,
  ariaLabel,
}: {
  data: DonutDatum[];
  activeLabel?: string | null;
  onSelect?: (datum: DonutDatum) => void;
  centerTitle: string;
  centerValue: string;
  ariaLabel: string;
}) {
  const { mode } = useFilmMode();
  const palette = mode === "color" ? COLOR_PALETTE : BW_PALETTE;
  const total = Math.max(1, data.reduce((a, b) => a + b.value, 0));
  const r = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 180 180" className="h-44 w-44 shrink-0" role="img" aria-label={ariaLabel}>
        <g transform="rotate(-90 90 90)">
          {data.map((d, idx) => {
            const frac = d.value / total;
            const len = frac * circ;
            const segOffset = offset;
            offset += len;
            const isActive = activeLabel === d.label;
            return (
              <circle
                key={d.label}
                cx={90}
                cy={90}
                r={r}
                fill="none"
                stroke={palette[idx % palette.length]}
                strokeWidth={isActive ? 28 : 22}
                strokeDasharray={`${Math.max(0, len - 2)} ${circ}`}
                strokeDashoffset={-segOffset}
                className={onSelect ? "cursor-pointer transition-all duration-300" : undefined}
                opacity={activeLabel && !isActive ? 0.35 : 1}
                onClick={() => onSelect?.(d)}
              />
            );
          })}
        </g>
        <text x={90} y={84} textAnchor="middle" fontSize={11} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
          {centerTitle}
        </text>
        <text x={90} y={104} textAnchor="middle" fontSize={20} fontWeight={700} fontFamily="var(--font-mono)" fill="var(--ink)">
          {centerValue}
        </text>
      </svg>
      <div className="flex flex-wrap gap-2">
        {data.map((d, idx) => (
          <button
            key={d.label}
            type="button"
            onClick={() => onSelect?.(d)}
            className={`folio-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-mono-tech transition ${
              activeLabel === d.label ? "ring-2 ring-[var(--accent)]" : ""
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: palette[idx % palette.length] }}
              aria-hidden="true"
            />
            <span>{d.label}</span>
            <span className="text-[var(--ink-muted)]">{d.value}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
