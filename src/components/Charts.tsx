import { useId, useMemo, useState } from "react";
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
  activeLabel?: string | null;
  onSelectBar?: (datum: BarDatum) => void;
  valueFormatter?: (v: number) => string;
  ariaLabel: string;
}

const COLOR_PALETTE = [
  "#f45b84",
  "#7c6bf2",
  "#22b8cf",
  "#f59f00",
  "#20c997",
  "#e64980",
  "#5c7cfa",
  "#12b886",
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
  const uid = useId().replace(/:/g, "");
  const palette = mode === "color" ? COLOR_PALETTE : BW_PALETTE;

  const maxVal = useMemo(() => Math.max(1, ...data.map((d) => d.value)), [data]);

  const width = Math.max(460, data.length * 46);
  const padTop = 28;
  const padBottom = 48;
  const padX = 20;
  const innerH = height - padTop - padBottom;
  const step = (width - padX * 2) / Math.max(1, data.length);
  const barW = Math.min(36, Math.max(12, step * 0.64));

  return (
    <div className="w-full overflow-x-auto pb-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[420px] select-none"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          {palette.map((c, idx) => (
            <linearGradient key={idx} id={`bar-${uid}-${idx}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c} stopOpacity={1} />
              <stop offset="100%" stopColor={c} stopOpacity={mode === "color" ? 0.55 : 0.72} />
            </linearGradient>
          ))}
        </defs>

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
          const gradId = `bar-${uid}-${idx % palette.length}`;
          const fill = d.color && mode === "color" ? d.color : `url(#${gradId})`;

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
                rx={5}
                fill={fill}
                opacity={activeLabel && !isActive ? 0.32 : isHovered || isActive ? 1 : 0.9}
                stroke={isActive ? "var(--ink)" : "none"}
                strokeWidth={isActive ? 2 : 0}
                style={{ transition: "height 0.35s ease, y 0.35s ease, opacity 0.2s ease" }}
              />
              <text
                x={x + barW / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize={10}
                fontWeight={isHovered || isActive ? 700 : 500}
                fontFamily="var(--font-mono)"
                fill="var(--ink)"
                opacity={isHovered || isActive || data.length <= 14 ? 0.95 : 0.68}
              >
                {valueFormatter(d.value)}
              </text>
              <text
                x={x + barW / 2}
                y={padTop + innerH + 16}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill={isHovered || isActive ? "var(--ink)" : "var(--ink-muted)"}
              >
                {d.label.length > 9 ? `${d.label.slice(0, 8)}…` : d.label}
              </text>
              {d.subLabel ? (
                <text x={x + barW / 2} y={padTop + innerH + 30} textAnchor="middle" fontSize={9} fill="var(--ink-faint)">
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
  band?: { low: (number | null)[]; high: (number | null)[]; label?: string };
  height?: number;
  minY?: number;
  maxY?: number;
  ariaLabel: string;
}

export function LineChartSvg({
  labels,
  series,
  band,
  height = 240,
  minY = 4,
  maxY = 10,
  ariaLabel,
}: LineChartSvgProps) {
  const { mode } = useFilmMode();
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const palette = mode === "color" ? COLOR_PALETTE : BW_PALETTE;

  const width = 620;
  const padL = 38;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const xStep = innerW / Math.max(1, labels.length - 1);

  const effectiveMinY = useMemo(() => {
    let lowest = minY;
    for (const s of series) {
      for (const v of s.values) {
        if (v !== null && v !== undefined && v > 0 && v < lowest) {
          lowest = Math.max(0, Math.floor(v));
        }
      }
    }
    return lowest;
  }, [series, minY]);

  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let t = effectiveMinY % 2 === 0 ? effectiveMinY : effectiveMinY + 1; t <= maxY; t += 2) {
      ticks.push(t);
    }
    return ticks.length ? ticks : [4, 6, 8, 10];
  }, [effectiveMinY, maxY]);

  const yPos = (v: number) => {
    const clamped = Math.max(effectiveMinY, Math.min(maxY, v));
    return padT + innerH * (1 - (clamped - effectiveMinY) / Math.max(0.5, maxY - effectiveMinY));
  };

  const bandPolygon = useMemo(() => {
    if (!band) return "";
    const topPts: string[] = [];
    const botPts: string[] = [];
    labels.forEach((_, idx) => {
      const hi = band.high[idx];
      const lo = band.low[idx];
      if (hi !== null && hi !== undefined && lo !== null && lo !== undefined) {
        const x = padL + idx * xStep;
        topPts.push(`${x.toFixed(1)},${yPos(hi).toFixed(1)}`);
        botPts.unshift(`${x.toFixed(1)},${yPos(lo).toFixed(1)}`);
      }
    });
    return topPts.length > 1 ? [...topPts, ...botPts].join(" ") : "";
  }, [band, labels, xStep]);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full select-none" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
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

        {bandPolygon ? (
          <polygon points={bandPolygon} fill="var(--accent-soft)" opacity={0.75} />
        ) : null}

        {labels.map((lbl, idx) => {
          const x = padL + idx * xStep;
          return (
            <g key={lbl}>
              {hoverCol === idx ? (
                <line x1={x} x2={x} y1={padT} y2={padT + innerH} stroke="var(--border-strong)" strokeWidth={1.5} />
              ) : null}
              <text
                x={x}
                y={height - 10}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono)"
                fill={hoverCol === idx ? "var(--ink)" : "var(--ink-muted)"}
              >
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
            if (v !== null && v !== undefined && v > 0) {
              pts.push({ x: padL + idx * xStep, y: yPos(v), v, idx });
            }
          });
          if (pts.length === 0) return null;
          const pathD = pts
            .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(" ");
          const areaD =
            sIdx === 0 && !s.dashed && pts.length > 1
              ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
              : null;

          return (
            <g key={s.id}>
              {areaD ? <path d={areaD} fill={`url(#area-${uid})`} /> : null}
              <path
                d={pathD}
                fill="none"
                stroke={stroke}
                strokeWidth={s.dashed ? 1.8 : 2.6}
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
                      r={active ? 5.5 : 3.2}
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
                        fontWeight={700}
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
        {band?.label ? (
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[var(--ink-muted)]">
            <span className="inline-block h-2.5 w-4 rounded bg-[var(--accent-soft)]" aria-hidden="true" />
            <span>{band.label}</span>
          </span>
        ) : null}
        {series.map((s, idx) => {
          const c = s.color ?? palette[idx % palette.length];
          return (
            <span key={s.id} className="inline-flex items-center gap-1.5 font-mono-tech text-[var(--ink-muted)]">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} aria-hidden="true" />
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

export function MiniSparkline({ values }: { values: (number | null)[] }) {
  const valid = values.filter((v): v is number => v !== null && v > 0);
  if (valid.length < 2) return <span className="font-mono-tech text-[10px] text-[var(--ink-faint)]">—</span>;
  const minVal = Math.min(4, Math.floor(Math.min(...valid)));
  const span = Math.max(1, 10 - minVal);
  const pts: { x: number; y: number }[] = [];
  const w = 78;
  const h = 22;
  values.forEach((v, i) => {
    if (v === null || v <= 0) return;
    const x = (i / Math.max(1, values.length - 1)) * (w - 6) + 3;
    const clamped = Math.max(minVal, Math.min(10, v));
    const y = h - 3 - ((clamped - minVal) / span) * (h - 6);
    pts.push({ x, y });
  });
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-5 w-20" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={2} fill="var(--accent)" />
    </svg>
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
