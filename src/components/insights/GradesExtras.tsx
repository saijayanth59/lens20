import { useMemo, useState } from "react";
import { LineChartSvg } from "../Charts";
import { useMe } from "../../hooks/useProfile";
import type { Student } from "../../types/student";
import {
  computePhaseAverage,
  computeSemesterBands,
  ENG_KEYS,
  PUC_KEYS,
  SEM_KEYS,
  SEM_LABELS,
} from "../../utils/data";
import { StudentAvatar } from "../StudentAvatar";

interface GradesExtrasProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const STREAM_COLORS: Record<string, string> = {
  CSE: "#f45b84",
  ECE: "#7c6bf2",
  EEE: "#22b8cf",
  GONE: "#78809b",
  CIVIL: "#f59f00",
  MECH: "#20c997",
  CHEM: "#e64980",
  MME: "#5c7cfa",
};

export function GradesExtras({ students, onSelectStudent }: GradesExtrasProps) {
  const { me } = useMe();
  const [flowFilter, setFlowFilter] = useState<{ puc: string; branch: string } | null>(null);
  const [scatterBranch, setScatterBranch] = useState("ALL");
  const [hoveredDot, setHoveredDot] = useState<Student | null>(null);

  // 1. PUC -> Engineering Branch Alluvial Flow
  const flow = useMemo(() => {
    const pucs = ["M.P.C", "M.Bi.P.C"];
    const branchOrder = ["CSE", "ECE", "EEE", "GONE", "CIVIL", "MECH", "CHEM", "MME"];
    const links: { puc: string; branch: string; list: Student[] }[] = [];
    for (const p of pucs) {
      for (const b of branchOrder) {
        const list = students.filter((s) => s.pucBranch === p && s.branch === b);
        if (list.length > 0) links.push({ puc: p, branch: b, list });
      }
    }
    const pucCounts = new Map(pucs.map((p) => [p, students.filter((s) => s.pucBranch === p).length]));
    const brCounts = new Map(branchOrder.map((b) => [b, students.filter((s) => s.branch === b).length]));
    return { pucs, branchOrder, links, pucCounts, brCounts };
  }, [students]);

  // Precompute stacked coordinates for Alluvial SVG (width 640, height 310)
  const alluvialLayout = useMemo(() => {
    const H = 264;
    const topY = 20;
    const gapL = 14;
    const gapR = 6;
    const total = Math.max(1, students.length);
    const scaleL = (H - gapL) / total;
    const scaleR = (H - gapR * 7) / total;

    const leftRects = new Map<string, { y: number; h: number; curY: number; count: number }>();
    let yl = topY;
    for (const p of flow.pucs) {
      const c = flow.pucCounts.get(p) ?? 0;
      const h = c * scaleL;
      leftRects.set(p, { y: yl, h, curY: yl, count: c });
      yl += h + gapL;
    }

    const rightRects = new Map<string, { y: number; h: number; curY: number; count: number }>();
    let yr = topY;
    for (const b of flow.branchOrder) {
      const c = flow.brCounts.get(b) ?? 0;
      const h = Math.max(4, c * scaleR);
      rightRects.set(b, { y: yr, h, curY: yr, count: c });
      yr += h + gapR;
    }

    const ribbons = flow.links.map((lk) => {
      const l = leftRects.get(lk.puc)!;
      const r = rightRects.get(lk.branch)!;
      const lh = lk.list.length * scaleL;
      const rh = lk.list.length * scaleR;
      const y1a = l.curY;
      const y1b = y1a + lh;
      l.curY += lh;
      const y2a = r.curY;
      const y2b = y2a + rh;
      r.curY += rh;
      const x1 = 128;
      const x2 = 508;
      const cx1 = 270;
      const cx2 = 365;
      const d = [
        `M ${x1} ${y1a.toFixed(1)}`,
        `C ${cx1} ${y1a.toFixed(1)}, ${cx2} ${y2a.toFixed(1)}, ${x2} ${y2a.toFixed(1)}`,
        `L ${x2} ${y2b.toFixed(1)}`,
        `C ${cx2} ${y2b.toFixed(1)}, ${cx1} ${y1b.toFixed(1)}, ${x1} ${y1b.toFixed(1)}`,
        "Z",
      ].join(" ");
      return { ...lk, d };
    });

    return { leftRects, rightRects, ribbons };
  }, [flow, students.length]);

  const flowStudents = useMemo(() => {
    if (!flowFilter) return [];
    return students
      .filter((s) => s.pucBranch === flowFilter.puc && s.branch === flowFilter.branch)
      .sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0));
  }, [students, flowFilter]);

  // 2. PUC Avg vs Engineering CGPA Scatter
  const scatterData = useMemo(() => {
    const pts = students
      .map((s) => {
        const pucAvg = computePhaseAverage(s, PUC_KEYS);
        if (pucAvg === null || s.cgpa === null) return null;
        return { s, pucAvg, cgpa: s.cgpa };
      })
      .filter((x): x is { s: Student; pucAvg: number; cgpa: number } => x !== null);

    const visible =
      scatterBranch === "ALL"
        ? pts
        : scatterBranch === "M.Bi.P.C"
          ? pts.filter((p) => p.s.pucBranch === "M.Bi.P.C")
          : pts.filter((p) => p.s.branch === scatterBranch);

    const steadyHigh = visible.filter((p) => p.pucAvg >= 9 && p.cgpa >= 8.5).length;
    const dropped = visible.filter((p) => p.pucAvg >= 8.5 && p.cgpa < 7.5).length;
    const beatPuc = visible.filter((p) => p.cgpa > p.pucAvg).length;
    return { visible, steadyHigh, dropped, beatPuc };
  }, [students, scatterBranch]);

  // 3. Batch Curve (M.P.C vs M.Bi.P.C) + Gravity-Defiers
  const trackCurves = useMemo(() => {
    const mpc = computeSemesterBands(students.filter((s) => s.pucBranch === "M.P.C"));
    const mbipc = computeSemesterBands(students.filter((s) => s.pucBranch === "M.Bi.P.C"));
    const gravityDefiers = students
      .map((s) => {
        const puc = computePhaseAverage(s, PUC_KEYS);
        const eng = computePhaseAverage(s, ENG_KEYS);
        if (puc === null || eng === null) return null;
        return { s, puc, eng, delta: Math.round((eng - puc) * 100) / 100 };
      })
      .filter((x): x is { s: Student; puc: number; eng: number; delta: number } => x !== null && x.delta > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 8);
    return { mpc, mbipc, gravityDefiers };
  }, [students]);

  return (
    <div className="space-y-6">
      {/* PUC -> Engineering Alluvial Flow */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl">Where each PUC stream went</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Click any ribbon to list students who moved from that PUC stream into that branch.
            </p>
          </div>
          {flowFilter ? (
            <button
              type="button"
              onClick={() => setFlowFilter(null)}
              className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
            >
              Clear selection ×
            </button>
          ) : null}
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg viewBox="0 0 640 304" className="min-w-[520px] w-full select-none" role="img" aria-label="PUC stream to Engineering branch flow">
            {alluvialLayout.ribbons.map((rb) => {
              const active = flowFilter?.puc === rb.puc && flowFilter?.branch === rb.branch;
              const dimmed = flowFilter !== null && !active;
              const col = STREAM_COLORS[rb.branch] ?? "var(--accent)";
              return (
                <path
                  key={`${rb.puc}-${rb.branch}`}
                  d={rb.d}
                  fill={col}
                  opacity={active ? 0.85 : dimmed ? 0.12 : 0.42}
                  className="cursor-pointer transition-opacity duration-200 hover:opacity-80"
                  onClick={() =>
                    setFlowFilter((prev) =>
                      prev?.puc === rb.puc && prev?.branch === rb.branch
                        ? null
                        : { puc: rb.puc, branch: rb.branch }
                    )
                  }
                >
                  <title>{`${rb.puc} -> ${rb.branch}: ${rb.list.length} students`}</title>
                </path>
              );
            })}

            {flow.pucs.map((p) => {
              const rect = alluvialLayout.leftRects.get(p)!;
              return (
                <g key={p}>
                  <rect x={114} y={rect.y} width={14} height={rect.h} rx={3} fill="var(--ink)" />
                  <text x={106} y={rect.y + rect.h / 2 - 4} textAnchor="end" fontSize={12} fontWeight={700} fontFamily="var(--font-mono)" fill="var(--ink)">
                    {p}
                  </text>
                  <text x={106} y={rect.y + rect.h / 2 + 10} textAnchor="end" fontSize={10} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
                    {rect.count}
                  </text>
                </g>
              );
            })}

            {flow.branchOrder.map((b) => {
              const rect = alluvialLayout.rightRects.get(b)!;
              const col = STREAM_COLORS[b] ?? "var(--accent)";
              return (
                <g key={b}>
                  <rect x={508} y={rect.y} width={14} height={rect.h} rx={3} fill={col} />
                  <text x={528} y={rect.y + rect.h / 2 + 3} textAnchor="start" fontSize={10.5} fontWeight={600} fontFamily="var(--font-mono)" fill="var(--ink)">
                    {b} ({rect.count})
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {flowFilter ? (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <div className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">
              {flowFilter.puc} to {flowFilter.branch} ({flowStudents.length} students)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {flowStudents.slice(0, 36).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                >
                  {s.name.split(" ").slice(0, 2).join(" ")} ({s.cgpa ?? "—"})
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* PUC Avg vs Engineering CGPA Scatter */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">PUC average vs Engineering CGPA</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Dots above the dashed line scored higher in Engineering than in PUC. Click any dot to open their profile.
            </p>
          </div>
          <select
            aria-label="Filter scatter plot"
            value={scatterBranch}
            onChange={(e) => setScatterBranch(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Ranked</option>
            <option value="M.Bi.P.C">M.Bi.P.C Only</option>
            {flow.branchOrder
              .filter((b) => b !== "GONE")
              .map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
          </select>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5 text-center font-mono-tech text-xs">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
            <div className="text-[10px] text-[var(--ink-muted)]">9+ PUC, 8.5+ Eng</div>
            <div className="font-display text-2xl text-[var(--ink)]">{scatterData.steadyHigh}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
            <div className="text-[10px] text-[var(--ink-muted)]">Beat their PUC</div>
            <div className="font-display text-2xl text-[var(--accent)]">{scatterData.beatPuc}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5">
            <div className="text-[10px] text-[var(--ink-muted)]">8.5+ PUC, &lt;7.5 Eng</div>
            <div className="font-display text-2xl text-[var(--ink)]">{scatterData.dropped}</div>
          </div>
        </div>

        <div className="mt-4">
          <svg viewBox="0 0 640 310" className="w-full select-none" role="img" aria-label="PUC vs Engineering CGPA scatter">
            {/* Grid lines 5..10 */}
            {[5, 6, 7, 8, 9, 10].map((v) => {
              const x = 48 + ((v - 4.5) / 5.5) * 560;
              const y = 272 - ((v - 4.5) / 5.5) * 244;
              return (
                <g key={v}>
                  <line x1={x} x2={x} y1={24} y2={272} stroke="var(--border)" strokeDasharray="2 4" />
                  <line x1={48} x2={608} y1={y} y2={y} stroke="var(--border)" strokeDasharray="2 4" />
                  <text x={x} y={290} textAnchor="middle" fontSize={9.5} fontFamily="var(--font-mono)" fill="var(--ink-faint)">{v}</text>
                  <text x={38} y={y + 3} textAnchor="end" fontSize={9.5} fontFamily="var(--font-mono)" fill="var(--ink-faint)">{v}</text>
                </g>
              );
            })}
            {/* Diagonal x = y line */}
            <line x1={48} y1={272} x2={608} y2={28} stroke="var(--border-strong)" strokeDasharray="5 5" />
            <text x={330} y={304} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
              PUC Average (P1–P2)
            </text>

            {scatterData.visible.map(({ s, pucAvg, cgpa }) => {
              const cx = 48 + ((Math.max(4.5, pucAvg) - 4.5) / 5.5) * 560;
              const cy = 272 - ((Math.max(4.5, cgpa) - 4.5) / 5.5) * 244;
              const isMeDot = me?.id === s.id;
              const isHover = hoveredDot?.id === s.id;
              const col = STREAM_COLORS[s.branch ?? ""] ?? "var(--accent)";
              return (
                <circle
                  key={s.id}
                  cx={cx}
                  cy={cy}
                  r={isMeDot ? 6.5 : isHover ? 5.5 : 3.2}
                  fill={isMeDot ? "var(--ink)" : col}
                  stroke={isMeDot || isHover ? "var(--bg)" : "none"}
                  strokeWidth={isMeDot ? 2 : 1.5}
                  opacity={isMeDot || isHover ? 1 : 0.7}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredDot(s)}
                  onMouseLeave={() => setHoveredDot(null)}
                  onClick={() => onSelectStudent(s)}
                />
              );
            })}
          </svg>

          <div className="mt-1 flex min-h-[24px] items-center justify-between font-mono-tech text-xs text-[var(--ink-muted)]">
            <span>
              {hoveredDot
                ? `${hoveredDot.name} (${hoveredDot.id}) · PUC ${computePhaseAverage(hoveredDot, PUC_KEYS)} → CGPA ${hoveredDot.cgpa}`
                : "Hover any dot to inspect"}
            </span>
          </div>
        </div>
      </section>

      {/* Batch U-Curve + Gravity-Defiers */}
      <div className="scroll-reveal grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="folio-card rounded-3xl p-5">
          <h2 className="font-display text-2xl">From PUC to 4th year</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            The batch averaged 9.35 in P1S1, dipped to 7.58 in E1S2, and climbed back to 8.74 by E4S1.
          </p>
          <div className="mt-3">
            <LineChartSvg
              labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
              series={[
                {
                  id: "mpc",
                  label: "M.P.C Average",
                  values: trackCurves.mpc.map((b) => b.mean || null),
                },
                {
                  id: "mbipc",
                  label: "M.Bi.P.C Average",
                  values: trackCurves.mbipc.map((b) => b.mean || null),
                  dashed: true,
                },
              ]}
              height={220}
              ariaLabel="M.P.C versus M.Bi.P.C average across semesters"
            />
          </div>
        </section>

        <section className="folio-card rounded-3xl p-5">
          <h2 className="font-display text-2xl">Higher in Engineering than PUC</h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            Almost everyone dropped after PUC. These students raised their average in Engineering.
          </p>
          <ul className="space-y-2">
            {trackCurves.gravityDefiers.map(({ s, puc, eng, delta }) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left transition hover:bg-[var(--surface-hover)]"
                >
                  <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{s.name}</div>
                    <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      PUC {puc} → Eng {eng} · {s.branch}
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono-tech text-xs font-semibold text-[var(--accent)]">
                    +{delta.toFixed(2)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
