import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { BarChartSvg } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
import { useMe } from "../hooks/useProfile";
import type { FlameKey, Student } from "../types/student";
import { computeFlames, computeFlames1vN, FLAME_META } from "../utils/data";

interface FlamesPageProps {
  students: Student[];
  initialStudent: Student | null;
  onSelectStudent: (s: Student) => void;
  onComparePair: (a: Student, b: Student) => void;
}

export function FlamesPage({
  students,
  initialStudent,
  onSelectStudent,
  onComparePair,
}: FlamesPageProps) {
  const { me } = useMe();
  const [tab, setTab] = useState<"1v1" | "1vn" | "records">("1v1");
  const [bro1Id, setBro1Id] = useState<string>(initialStudent?.id ?? me?.id ?? students[0]?.id ?? "");
  const [bro2Id, setBro2Id] = useState<string>("");
  const [nBroId, setNBroId] = useState<string>(initialStudent?.id ?? me?.id ?? students[0]?.id ?? "");
  const [selectedFlameBar, setSelectedFlameBar] = useState<string | null>(null);
  const [query1, setQuery1] = useState("");
  const [query2, setQuery2] = useState("");
  const [oracleStep, setOracleStep] = useState<number>(5);
  const replayTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (initialStudent) {
      setBro1Id(initialStudent.id);
      setNBroId(initialStudent.id);
      setTab("1vn");
    } else if (me) {
      setBro1Id(me.id);
      setNBroId(me.id);
    }
  }, [initialStudent, me]);

  useEffect(() => {
    replayTimersRef.current.forEach(clearTimeout);
    replayTimersRef.current = [];
    setOracleStep(0);
    for (let k = 1; k <= 5; k++) {
      replayTimersRef.current.push(setTimeout(() => setOracleStep(k), k * 280));
    }
    return () => {
      replayTimersRef.current.forEach(clearTimeout);
      replayTimersRef.current = [];
    };
  }, [bro1Id, bro2Id]);

  const bro1 = useMemo(() => students.find((s) => s.id === bro1Id) ?? students[0], [students, bro1Id]);
  const oppPool = useMemo(() => {
    if (!bro1) return [];
    const target = bro1.gender === "MALE" ? "FEMALE" : "MALE";
    return students.filter((s) => s.gender === target);
  }, [bro1, students]);

  useEffect(() => {
    if (oppPool.length > 0 && !oppPool.some((s) => s.id === bro2Id)) {
      setBro2Id(oppPool[0].id);
    }
  }, [oppPool, bro2Id]);

  const bro2 = useMemo(() => oppPool.find((s) => s.id === bro2Id) ?? oppPool[0], [oppPool, bro2Id]);

  const result1v1 = useMemo(() => {
    if (!bro1 || !bro2) return null;
    return computeFlames(bro1.name, bro2.name);
  }, [bro1, bro2]);

  useEffect(() => {
    if (tab === "1v1" && result1v1 && (result1v1.key === "l" || result1v1.key === "m")) {
      try {
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      } catch {
        // ignore in headless
      }
    }
  }, [tab, result1v1]);

  const nBro = useMemo(() => students.find((s) => s.id === nBroId) ?? students[0], [students, nBroId]);
  const groups1vN = useMemo(() => (nBro ? computeFlames1vN(nBro, students) : null), [nBro, students]);

  const filteredPool1 = useMemo(() => {
    const q = query1.trim().toLowerCase();
    return q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) : students;
  }, [students, query1]);

  const filteredPool2 = useMemo(() => {
    const q = query2.trim().toLowerCase();
    return q ? oppPool.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) : oppPool;
  }, [oppPool, query2]);

  // Tab 3: Complete 6-category Record Holders (fixing missing f & a bug from Streamlit app!)
  const genderTotals = useMemo(() => {
    const mc = students.filter((s) => s.gender === "MALE").length;
    const fc = students.filter((s) => s.gender === "FEMALE").length;
    return { mc, fc };
  }, [students]);

  const recordCards = useMemo(() => {
    return FLAME_META.map((meta) => {
      const k = meta.key as FlameKey;
      const withPerc = students.map((s) => {
        const denom = s.gender === "MALE" ? genderTotals.fc : genderTotals.mc;
        const count = s.flames[k];
        return { s, count, pct: denom > 0 ? Math.round((count / denom) * 10000) / 100 : 0 };
      });
      const maxCount = Math.max(...withPerc.map((x) => x.count));
      const minCount = Math.min(...withPerc.map((x) => x.count));
      const maxPct = Math.max(...withPerc.map((x) => x.pct));
      const minPct = Math.min(...withPerc.map((x) => x.pct));
      return {
        meta,
        maxByCount: withPerc.filter((x) => x.count === maxCount),
        minByCount: withPerc.filter((x) => x.count === minCount),
        maxByPct: withPerc.filter((x) => x.pct === maxPct),
        minByPct: withPerc.filter((x) => x.pct === minPct),
        zeroCount: withPerc.filter((x) => x.count === 0).length,
      };
    });
  }, [students, genderTotals]);

  const resultMeta = result1v1 ? FLAME_META[result1v1.index] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["1v1", "1 vs 1"],
            ["1vn", "1 vs N"],
            ["records", "Record Holders"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === id
                ? "bg-[var(--ink)] text-[var(--bg)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "1v1" ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Picker 1 */}
            <div className="folio-card rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <label htmlFor="flames-p1" className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
                  Player One
                </label>
                <button
                  type="button"
                  onClick={() => setBro1Id(students[Math.floor(Math.random() * students.length)].id)}
                  className="folio-pill rounded-full px-2.5 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
                >
                  Random
                </button>
              </div>
              <input
                type="search"
                value={query1}
                onChange={(e) => setQuery1(e.target.value)}
                placeholder="Filter player 1..."
                aria-label="Filter player 1 list"
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
              />
              <select
                id="flames-p1"
                value={bro1?.id ?? ""}
                onChange={(e) => setBro1Id(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {filteredPool1.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id} · {s.branch})
                  </option>
                ))}
              </select>
              {bro1 ? (
                <button
                  type="button"
                  onClick={() => onSelectStudent(bro1)}
                  className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left hover:bg-[var(--surface-hover)]"
                >
                  <StudentAvatar id={bro1.id} name={bro1.name} className="h-12 w-12 rounded-xl" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{bro1.name}</div>
                    <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                      {bro1.gender} · {bro1.branch}
                    </div>
                  </div>
                </button>
              ) : null}
            </div>

            {/* Picker 2 */}
            <div className="folio-card rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <label htmlFor="flames-p2" className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
                  {bro1?.gender === "FEMALE" ? "Player Two (Male)" : "Player Two (Female)"}
                </label>
                <button
                  type="button"
                  onClick={() => setBro2Id(oppPool[Math.floor(Math.random() * oppPool.length)]?.id ?? "")}
                  className="folio-pill rounded-full px-2.5 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
                >
                  Random
                </button>
              </div>
              <input
                type="search"
                value={query2}
                onChange={(e) => setQuery2(e.target.value)}
                placeholder="Filter player 2..."
                aria-label="Filter player 2 list"
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
              />
              <select
                id="flames-p2"
                value={bro2?.id ?? ""}
                onChange={(e) => setBro2Id(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {filteredPool2.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id} · {s.branch})
                  </option>
                ))}
              </select>
              {bro2 ? (
                <button
                  type="button"
                  onClick={() => onSelectStudent(bro2)}
                  className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left hover:bg-[var(--surface-hover)]"
                >
                  <StudentAvatar id={bro2.id} name={bro2.name} className="h-12 w-12 rounded-xl" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{bro2.name}</div>
                    <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                      {bro2.gender} · {bro2.branch}
                    </div>
                  </div>
                </button>
              ) : null}
            </div>
          </div>

          {result1v1 && resultMeta && bro1 && bro2 ? (
            <motion.section
              key={`${bro1.id}-${bro2.id}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className="folio-card rounded-3xl p-6 text-center"
            >
              {/* Kinetic Letter Cancellation Strip */}
              {(() => {
                const countCommon = new Map<string, number>();
                result1v1.sharedLetters.forEach((l) => countCommon.set(l.char, l.count));
                const renderTiles = (name: string) => {
                  const used = new Map<string, number>();
                  return name
                    .toUpperCase()
                    .split("")
                    .map((ch, idx) => {
                      if (!/[A-Z]/.test(ch)) {
                        return <span key={idx} className="w-2" />;
                      }
                      const limit = countCommon.get(ch) ?? 0;
                      const soFar = used.get(ch) ?? 0;
                      const cancelled = soFar < limit;
                      if (cancelled) used.set(ch, soFar + 1);
                      return (
                        <span
                          key={idx}
                          className={`inline-flex h-7 w-6 items-center justify-center rounded-md font-mono-tech text-xs transition-all duration-300 ${
                            cancelled
                              ? "bg-[var(--surface-2)] text-[var(--ink-faint)] line-through opacity-45"
                              : "border border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--ink)]"
                          }`}
                        >
                          {ch}
                        </span>
                      );
                    });
                };

                const eliminatedSet = new Set(
                  result1v1.steps.slice(0, oracleStep).map((s) => s.eliminated)
                );
                const settled = oracleStep >= 5;

                return (
                  <div className="space-y-6">
                    <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-left md:grid-cols-2">
                      <div>
                        <div className="mb-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                          {bro1.name.split(" ")[0]} · leftover letters
                        </div>
                        <div className="flex flex-wrap gap-1">{renderTiles(bro1.name)}</div>
                      </div>
                      <div>
                        <div className="mb-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                          {bro2.name.split(" ")[0]} · leftover letters
                        </div>
                        <div className="flex flex-wrap gap-1">{renderTiles(bro2.name)}</div>
                      </div>
                    </div>

                    {/* 6-Node Orbital FLAMES Elimination Wheel */}
                    <div className="grid items-center gap-6 md:grid-cols-[260px_1fr]">
                      <svg viewBox="0 0 240 240" className="mx-auto h-56 w-56 select-none" role="img" aria-label="Orbital FLAMES elimination wheel">
                        <circle cx={120} cy={120} r={78} fill="none" stroke="var(--border)" strokeDasharray="3 4" />
                        {FLAME_META.map((m, idx) => {
                          const ang = (idx / 6) * Math.PI * 2 - Math.PI / 2;
                          const nx = 120 + Math.cos(ang) * 78;
                          const ny = 120 + Math.sin(ang) * 78;
                          const isOut = eliminatedSet.has(m.short);
                          const isWinner = settled && m.key === result1v1.key;
                          return (
                            <g key={m.key}>
                              <line
                                x1={120}
                                y1={120}
                                x2={nx}
                                y2={ny}
                                stroke={isWinner ? "var(--accent)" : "var(--border)"}
                                strokeWidth={isWinner ? 2.5 : 1}
                                opacity={isOut ? 0.2 : 0.9}
                              />
                              <circle
                                cx={nx}
                                cy={ny}
                                r={isWinner ? 24 : 19}
                                fill={isWinner ? "var(--accent)" : isOut ? "var(--surface-2)" : "var(--surface)"}
                                stroke={isWinner ? "var(--ink)" : "var(--border-strong)"}
                                strokeWidth={isWinner ? 2 : 1.2}
                                opacity={isOut ? 0.35 : 1}
                              />
                              <text
                                x={nx}
                                y={ny + 5}
                                textAnchor="middle"
                                fontSize={isWinner ? 18 : 14}
                                fontFamily="var(--font-display)"
                                fill={isWinner ? "var(--accent-contrast)" : "var(--ink)"}
                                opacity={isOut ? 0.35 : 1}
                                textDecoration={isOut ? "line-through" : undefined}
                              >
                                {m.short}
                              </text>
                            </g>
                          );
                        })}
                        <text x={120} y={115} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
                          DIFF
                        </text>
                        <text x={120} y={136} textAnchor="middle" fontSize={22} fontFamily="var(--font-display)" fill="var(--ink)">
                          {result1v1.remainingCount}
                        </text>
                      </svg>

                      <div className="text-left">
                        <div className="inline-flex items-center gap-3 font-display text-5xl sm:text-6xl">
                          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] font-mono-tech text-xl text-[var(--accent)]">
                            {resultMeta.short}
                          </span>
                          <span>{settled ? result1v1.label : "Counting..."}</span>
                        </div>
                        <p className="mt-1 text-sm text-[var(--ink-muted)]">{resultMeta.tagline}</p>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              replayTimersRef.current.forEach(clearTimeout);
                              replayTimersRef.current = [];
                              setOracleStep(0);
                              for (let k = 1; k <= 5; k++) {
                                replayTimersRef.current.push(setTimeout(() => setOracleStep(k), k * 260));
                              }
                            }}
                            className="folio-pill rounded-full px-3.5 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                          >
                            Replay Wheel
                          </button>
                          <button
                            type="button"
                            onClick={() => onComparePair(bro1, bro2)}
                            className="folio-pill rounded-full px-4 py-1.5 text-xs font-semibold hover:bg-[var(--surface-hover)]"
                          >
                            Compare Full Profiles →
                          </button>
                        </div>

                        <div className="mt-4 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                          Crossed out: {result1v1.steps.slice(0, oracleStep).map((s) => s.eliminated).join(" → ") || "…"}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </motion.section>
          ) : null}
        </div>
      ) : tab === "1vn" && nBro && groups1vN ? (
        <div className="space-y-6">
          <section className="folio-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">One person against everyone</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  See how {nBro.name} lands with every opposite-gender classmate. Click a bar to open the list.
                </p>
              </div>
              <select
                aria-label="Select student for 1 vs N flames"
                value={nBro.id}
                onChange={(e) => {
                  setNBroId(e.target.value);
                  setSelectedFlameBar(null);
                }}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm sm:w-80"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id} · {s.branch})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <BarChartSvg
                data={FLAME_META.map((m) => ({
                  label: m.label,
                  value: groups1vN[m.key].length,
                  color: m.color,
                }))}
                activeLabel={selectedFlameBar}
                onSelectBar={(d) => setSelectedFlameBar((p) => (p === d.label ? null : d.label))}
                ariaLabel={`1 vs N FLAMES distribution for ${nBro.name}`}
              />
            </div>

            {selectedFlameBar ? (
              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <h3 className="mb-3 font-display text-2xl">
                  {selectedFlameBar} ({groups1vN[FLAME_META.find((m) => m.label === selectedFlameBar)!.key].length})
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {groups1vN[FLAME_META.find((m) => m.label === selectedFlameBar)!.key].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStudent(s)}
                      className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left hover:bg-[var(--surface-hover)]"
                    >
                      <StudentAvatar id={s.id} name={s.name} className="h-10 w-10 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{s.name}</div>
                        <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                          {s.id} · {s.branch}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="folio-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 font-mono-tech text-xs">
            <span>Boys: <strong>{genderTotals.mc}</strong> · Girls: <strong>{genderTotals.fc}</strong></span>
            <span className="text-[var(--ink-muted)]">All 6 outcomes across the live batch</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {recordCards.map(({ meta, maxByCount, minByCount, maxByPct, minByPct, zeroCount }) => (
              <section key={meta.key} className="folio-card rounded-3xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 font-display text-2xl">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)] font-mono-tech text-xs text-[var(--accent)]">
                      {meta.short}
                    </span>
                    {meta.label}
                  </h2>
                  {meta.key === "s" ? (
                    <span className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[11px]">
                      Zero siblings: {zeroCount}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Max by Count</div>
                    {maxByCount.map(({ s, count }) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="mt-1 block text-left text-xs font-medium hover:underline"
                      >
                        {s.name} <span className="font-mono-tech text-[var(--accent)]">({count})</span>
                      </button>
                    ))}
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Max by %</div>
                    {maxByPct.map(({ s, pct }) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="mt-1 block text-left text-xs font-medium hover:underline"
                      >
                        {s.name} <span className="font-mono-tech text-[var(--accent)]">({pct}%)</span>
                      </button>
                    ))}
                  </div>
                  {meta.key !== "s" ? (
                    <>
                      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                        <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Min by Count</div>
                        {minByCount.slice(0, 3).map(({ s, count }) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onSelectStudent(s)}
                            className="mt-1 block text-left text-xs hover:underline"
                          >
                            {s.name} <span className="font-mono-tech text-[var(--ink-muted)]">({count})</span>
                          </button>
                        ))}
                      </div>
                      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                        <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Min by %</div>
                        {minByPct.slice(0, 3).map(({ s, pct }) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onSelectStudent(s)}
                            className="mt-1 block text-left text-xs hover:underline"
                          >
                            {s.name} <span className="font-mono-tech text-[var(--ink-muted)]">({pct}%)</span>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
