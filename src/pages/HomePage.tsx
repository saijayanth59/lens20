import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { LineChartSvg } from "../components/Charts";
import { ConstellationGraph, type GraphRelation } from "../components/ConstellationGraph";
import { StudentAvatar } from "../components/StudentAvatar";
import { TiltCard } from "../components/TiltCard";
import { useFilmMode } from "../hooks/useFilmMode";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { useMe } from "../hooks/useProfile";
import type { RouteId, Student, TwinsData } from "../types/student";
import {
  calculateAge,
  computeSemesterBands,
  daysUntilBirthday,
  distToConfidence,
  formatDobDisplay,
  isBirthdayOn,
  loadTwins,
  matchStudentQuery,
  SEM_KEYS,
  SEM_LABELS,
} from "../utils/data";
import { generateYearbookCardPng } from "../utils/yearbookCard";

interface HomePageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
  onNavigate: (r: RouteId) => void;
  onOpenPickMe: () => void;
  onJumpToPlay: (tab: "flames" | "twins" | "compare", student: Student) => void;
}

export function HomePage({
  students,
  onSelectStudent,
  onNavigate,
  onOpenPickMe,
  onJumpToPlay,
}: HomePageProps) {
  const { mode } = useFilmMode();
  const { resolvePhotoUrl } = usePhotoSource();
  const { me, setMeId } = useMe();
  const [quickQuery, setQuickQuery] = useState("");
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [graphRel, setGraphRel] = useState<GraphRelation>("circle");
  const [guestIdx, setGuestIdx] = useState(0);
  const [savingCard, setSavingCard] = useState(false);

  useEffect(() => {
    loadTwins().then(setTwins).catch(() => {});
  }, []);

  const today = useMemo(() => new Date(), []);
  const todaysBirthdays = useMemo(
    () => students.filter((s) => isBirthdayOn(s.dob, today)),
    [students, today]
  );

  const upcomingBirthdays = useMemo(() => {
    return students
      .map((s) => ({ s, days: daysUntilBirthday(s.dob, today) }))
      .filter((x): x is { s: Student; days: number } => x.days !== null && x.days > 0 && x.days <= 14)
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);
  }, [students, today]);

  const quickHits = useMemo(() => {
    const q = quickQuery.trim();
    if (!q) return [];
    return students.filter((s) => matchStudentQuery(s, q)).slice(0, 8);
  }, [quickQuery, students]);

  const graphCenter = me ?? students[guestIdx % Math.max(1, students.length)];

  const branchBands = useMemo(() => {
    const pool = me?.branch ? students.filter((s) => s.branch === me.branch) : students;
    return computeSemesterBands(pool);
  }, [me, students]);

  const myTopCeleb = useMemo(() => {
    if (!me || !twins) return null;
    const hit = twins.matches[me.id]?.celebs[0];
    if (!hit) return null;
    return { name: twins.celebrities[hit[0]], pct: distToConfidence(hit[1]) };
  }, [me, twins]);

  const downloadMyCard = async () => {
    if (!me || savingCard) return;
    setSavingCard(true);
    try {
      const url = await generateYearbookCardPng(me, resolvePhotoUrl(me.id, 0), twins, mode);
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `${me.id}-yearbook.png`;
        a.click();
      }
    } finally {
      setSavingCard(false);
    }
  };

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <TiltCard intensity={5} className="folio-card rounded-3xl p-5 sm:p-7">
          {me ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => onSelectStudent(me)} className="shrink-0">
                  <StudentAvatar id={me.id} name={me.name} className="h-16 w-16 rounded-2xl border border-[var(--border)]" />
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                    <span>{me.id}</span>
                    <span>·</span>
                    <span>{me.branch ?? "R20"}</span>
                    {me.overallRank ? <span className="text-[var(--accent)]">· #{me.overallRank} Overall</span> : null}
                    {me.cgpa ? <span>· CGPA {me.cgpa}</span> : null}
                  </div>
                  <h1 className="mt-0.5 font-display text-3xl sm:text-4xl">
                    Hi, {me.name.split(" ")[0].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadMyCard}
                  disabled={savingCard}
                  className="folio-pill rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  {savingCard ? "Saving..." : "Save card ↓"}
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToPlay("flames", me)}
                  className="folio-pill rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  Your FLAMES
                </button>
                {myTopCeleb ? (
                  <button
                    type="button"
                    onClick={() => onJumpToPlay("twins", me)}
                    className="folio-pill rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
                  >
                    Twin: {myTopCeleb.name} ({myTopCeleb.pct}%)
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onOpenPickMe}
                  className="folio-pill rounded-full px-3 py-1.5 text-xs hover:bg-[var(--surface-hover)]"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => setMeId(null)}
                  className="folio-pill rounded-full px-3 py-1.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-hover)]"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-4xl sm:text-5xl">bros</h1>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  {students.length} R20 classmates · pick yourself to center graphs and comparisons around you.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPickMe}
                className="min-h-[40px] rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                Who are you?
              </button>
            </div>
          )}

          <div className="mt-5">
            <label htmlFor="home-quick-search" className="sr-only">
              Quick search students
            </label>
            <input
              id="home-quick-search"
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Find anyone by name, R20 ID, mandal, PIN, or phone..."
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)]"
            />

            {quickHits.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {quickHits.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectStudent(s)}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2 text-left hover:bg-[var(--surface-hover)]"
                  >
                    <StudentAvatar id={s.id} name={s.name} className="h-10 w-10 shrink-0 rounded-lg" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{s.name}</div>
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                        {s.id} · {s.branch}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </TiltCard>
      </motion.section>

      <div className="grid gap-6 lg:grid-cols-2">
        {graphCenter ? (
          <section className="folio-card rounded-3xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl">
                {me ? "People around you" : `People around ${graphCenter.name.split(" ")[0]}`}
              </h2>
              {!me ? (
                <button
                  type="button"
                  onClick={() => setGuestIdx((i) => i + 37)}
                  className="folio-pill rounded-full px-3 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
                >
                  Another person
                </button>
              ) : null}
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  ["circle", "PUC Class"],
                  ["hometown", "School & Mandal"],
                  ["flames", "FLAMES Sparks"],
                  ["twins", "Lookalikes"],
                ] as const
              ).map(([rel, label]) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => setGraphRel(rel)}
                  className={`rounded-full px-3 py-1 font-mono-tech text-[11px] transition ${
                    graphRel === rel
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "folio-pill hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <ConstellationGraph
              center={graphCenter}
              allStudents={students}
              twins={twins}
              relation={graphRel}
              onSelectStudent={onSelectStudent}
            />
          </section>
        ) : null}

        <section className="folio-card flex flex-col justify-between rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">
                {me ? `Your grades vs ${me.branch}` : "Grades across 11 semesters"}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("insights")}
                className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
              >
                More charts →
              </button>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Shaded band shows the middle half (25%–75%) from P1S1 to E4S1.
            </p>
          </div>

          <div className="mt-3">
            <LineChartSvg
              labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
              band={{
                low: branchBands.map((b) => b.p25 || null),
                high: branchBands.map((b) => b.p75 || null),
                label: `${me?.branch ?? "Batch"} middle half`,
              }}
              series={
                me
                  ? [
                      {
                        id: me.id,
                        label: me.name.split(" ")[0],
                        values: SEM_KEYS.map((k) => (me.gpas[k] && me.gpas[k]! > 0 ? me.gpas[k]! : null)),
                      },
                      {
                        id: "branch-med",
                        label: `${me.branch ?? "Branch"} median`,
                        values: branchBands.map((b) => b.median || null),
                        dashed: true,
                      },
                    ]
                  : [
                      {
                        id: "cohort-med",
                        label: "Batch median",
                        values: branchBands.map((b) => b.median || null),
                      },
                    ]
              }
              height={225}
              ariaLabel="Semester grades across 11 terms"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 font-mono-tech text-xs">
            <span className="text-[var(--ink-muted)]">
              {me ? `${me.mandal ?? "—"}, ${me.district ?? "—"}` : "17 districts · 230 mandals · 891 schools"}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="folio-pill rounded-full px-3 py-1 hover:bg-[var(--surface-hover)]"
            >
              Open Map
            </button>
          </div>
        </section>
      </div>

      <div className="scroll-reveal grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="folio-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">Birthdays</h2>
            <button
              type="button"
              onClick={() => onNavigate("birthdays")}
              className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
            >
              Full calendar →
            </button>
          </div>

          {todaysBirthdays.length > 0 ? (
            <div className="mt-3 space-y-2">
              {todaysBirthdays.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStudent(b)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <StudentAvatar id={b.id} name={b.name} className="h-10 w-10 shrink-0 rounded-lg" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{b.name}</div>
                      <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                        Today · {b.branch} · turns {calculateAge(b.dob)}
                      </div>
                    </div>
                  </button>
                  {b.phone ? (
                    <a
                      href={`https://wa.me/91${b.phone}?text=${encodeURIComponent("Happy Birthday!")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-contrast)]"
                    >
                      Wish
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--ink-muted)]">No birthdays today. Next up:</p>
          )}

          {upcomingBirthdays.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {upcomingBirthdays.map(({ s, days }) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                >
                  {s.name.split(" ").slice(0, 2).join(" ")} · {formatDobDisplay(s.dob).slice(0, 6)} ({days}d)
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <section className="folio-card flex flex-col justify-between rounded-3xl p-5">
          <h2 className="font-display text-2xl">Explore</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(
              [
                ["directory", "Search", `${students.length} profiles`],
                ["insights", "Insights", "Grades, admissions & map"],
                ["play", "Play", "Flames, lookalikes & quiz"],
                ["chat", "Samantha", "Ask questions in plain text"],
              ] as const
            ).map(([route, title, sub]) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-left transition hover:bg-[var(--surface-hover)]"
              >
                <div className="text-sm font-medium">{title}</div>
                <div className="mt-0.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">{sub}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
