import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Flame, Network, Shuffle, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BarChartSvg } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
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
  const [tab, setTab] = useState<"1v1" | "1vn" | "records">("1v1");
  const [bro1Id, setBro1Id] = useState<string>(initialStudent?.id ?? students[0]?.id ?? "");
  const [bro2Id, setBro2Id] = useState<string>("");
  const [nBroId, setNBroId] = useState<string>(initialStudent?.id ?? students[0]?.id ?? "");
  const [selectedFlameBar, setSelectedFlameBar] = useState<string | null>(null);
  const [query1, setQuery1] = useState("");
  const [query2, setQuery2] = useState("");

  useEffect(() => {
    if (initialStudent) {
      setBro1Id(initialStudent.id);
      setNBroId(initialStudent.id);
      setTab("1vn");
    }
  }, [initialStudent]);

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">FLAMES Universe</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Interactive 1v1 elimination visualizer, 1vN opposite-gender constellation, and complete 6-category records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["1v1", "1 vs 1 Arena"],
              ["1vn", "1 vs N Constellation"],
              ["records", "Record Holders"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === id
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "folio-pill hover:bg-[var(--surface-hover)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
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
                  className="folio-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[11px]"
                >
                  <Shuffle className="h-3 w-3" aria-hidden="true" />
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
                {filteredPool1.slice(0, 120).map((s) => (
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
                  className="folio-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[11px]"
                >
                  <Shuffle className="h-3 w-3" aria-hidden="true" />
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
                {filteredPool2.slice(0, 120).map((s) => (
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
              <div className="flex justify-center gap-2 sm:gap-3">
                {FLAME_META.map((m) => {
                  const active = m.key === result1v1.key;
                  return (
                    <div
                      key={m.key}
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border font-display text-2xl transition-all ${
                        active
                          ? "scale-110 border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] shadow-lg"
                          : "border-[var(--border)] bg-[var(--bg-elevated)] opacity-35 line-through"
                      }`}
                    >
                      {m.short}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 inline-flex items-center gap-2 font-display text-5xl sm:text-6xl">
                <span aria-hidden="true">{resultMeta.emoji}</span>
                <span>{result1v1.label}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{resultMeta.tagline}</p>

              <div className="mx-auto mt-5 max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-left">
                <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  Unmatched letter difference: <strong className="text-[var(--ink)]">{result1v1.remainingCount}</strong> ·
                  Elimination order:{" "}
                  <strong className="text-[var(--ink)]">
                    {result1v1.steps.map((s) => s.eliminated).join(" → ")}
                  </strong>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result1v1.sharedLetters.map((l) => (
                    <span key={l.char} className="folio-pill rounded-md px-2 py-0.5 font-mono-tech text-[11px]">
                      {l.char} ×{l.count}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => onComparePair(bro1, bro2)}
                  className="folio-pill inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold hover:bg-[var(--surface-hover)]"
                >
                  <Network className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  Inspect Full Connection Between Them →
                </button>
              </div>
            </motion.section>
          ) : null}
        </div>
      ) : tab === "1vn" && nBro && groups1vN ? (
        <div className="space-y-6">
          <section className="folio-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-2xl">
                  <Flame className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                  1 vs N Constellation
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Flames {nBro.name} against every opposite-gender student. Click any bar to reveal the list!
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
            <span className="text-[var(--ink-muted)]">All 6 FLAMES categories (fixed from original app)</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {recordCards.map(({ meta, maxByCount, minByCount, maxByPct, minByPct, zeroCount }) => (
              <section key={meta.key} className="folio-card rounded-3xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 font-display text-2xl">
                    <Trophy className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                    {meta.emoji} {meta.label}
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
