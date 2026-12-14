import { motion } from "framer-motion";
import { Cake, Flame, MapPin, MessageCircle, Search, Shuffle, Sparkles, UserCheck, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { LineChartSvg } from "../components/Charts";
import { ConstellationGraph, type GraphRelation } from "../components/ConstellationGraph";
import { StudentAvatar } from "../components/StudentAvatar";
import { TiltCard } from "../components/TiltCard";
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
  SEM_KEYS,
  SEM_LABELS,
} from "../utils/data";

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
  const { me, setMeId } = useMe();
  const [quickQuery, setQuickQuery] = useState("");
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [graphRel, setGraphRel] = useState<GraphRelation>("circle");
  const [guestIdx, setGuestIdx] = useState(0);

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
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          (s.mandal?.toLowerCase().includes(q) ?? false) ||
          (s.phone?.includes(q) ?? false)
      )
      .slice(0, 8);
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

  return (
    <div className="space-y-6">
      {/* 3D Personal Credential / Guest Bar + Quick Search */}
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
                    {me.rank ? <span className="text-[var(--accent)]">· Rank #{me.rank}</span> : null}
                    {me.cgpa ? <span>· CGPA {me.cgpa}</span> : null}
                  </div>
                  <h1 className="mt-0.5 font-display text-3xl sm:text-4xl">
                    Hey, {me.name.split(" ")[0].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onJumpToPlay("flames", me)}
                  className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  Your FLAMES
                </button>
                {myTopCeleb ? (
                  <button
                    type="button"
                    onClick={() => onJumpToPlay("twins", me)}
                    className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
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
                  {students.length} R20 students · pick yourself to center the network and charts on you.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPickMe}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Who are you?
              </button>
            </div>
          )}

          {/* Direct Quick Search */}
          <div className="mt-5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="home-quick-search" className="sr-only">
                Quick search students
              </label>
              <input
                id="home-quick-search"
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Find anyone by name, R20 ID, mandal, or phone..."
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)]"
              />
            </div>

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

      {/* Interactive Physics Constellation + Percentile River SGPA */}
      <div className="grid gap-6 lg:grid-cols-2">
        {graphCenter ? (
          <section className="folio-card rounded-3xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-display text-2xl">
                  {me ? "Your Physics Network" : `${graphCenter.name.split(" ")[0]}'s Network`}
                </h2>
              </div>
              {!me ? (
                <button
                  type="button"
                  onClick={() => setGuestIdx((i) => i + 37)}
                  className="folio-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
                >
                  <Shuffle className="h-3 w-3" aria-hidden="true" />
                  Shuffle center
                </button>
              ) : null}
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  ["circle", "PUC Class"],
                  ["hometown", "School & Mandal"],
                  ["flames", "FLAMES Sparks"],
                  ["twins", "Face Twins"],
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

        {/* Percentile River SGPA Chart */}
        <section className="folio-card flex flex-col justify-between rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">
                {me ? `Your SGPAs vs ${me.branch} P25–P75` : "Cohort SGPA Percentile River"}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("insights")}
                className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
              >
                Full analytics →
              </button>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Shaded interquartile river (25th–75th percentile) across all 11 semesters.
            </p>
          </div>

          <div className="mt-3">
            <LineChartSvg
              labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
              band={{
                low: branchBands.map((b) => b.p25 || null),
                high: branchBands.map((b) => b.p75 || null),
                label: `${me?.branch ?? "Cohort"} IQR (P25–P75)`,
              }}
              series={
                me
                  ? [
                      {
                        id: me.id,
                        label: me.name.split(" ")[0],
                        values: SEM_KEYS.map((k) => (me.gpas[k] !== undefined ? (me.gpas[k] as number) : null)),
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
                        label: "Cohort median",
                        values: branchBands.map((b) => b.median || null),
                      },
                    ]
              }
              height={225}
              ariaLabel="SGPA percentile river chart"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 font-mono-tech text-xs">
            <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {me ? `${me.mandal ?? "—"}, ${me.district ?? "—"}` : "17 districts · 230 mandals"}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="folio-pill rounded-full px-3 py-1 hover:bg-[var(--surface-hover)]"
            >
              Open Geo Map
            </button>
          </div>
        </section>
      </div>

      {/* Birthdays + Quick Shortcuts */}
      <div className="scroll-reveal grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="folio-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Cake className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Birthdays
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("birthdays")}
              className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
            >
              366-day radar →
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
                      href={`https://wa.me/91${b.phone}?text=${encodeURIComponent("Happy Birthday! ✨")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-contrast)]"
                    >
                      <MessageCircle className="h-3 w-3" aria-hidden="true" />
                      Wish
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--ink-muted)]">No birthdays today. Coming up next:</p>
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
                ["directory", "Directory", `${students.length} profiles`],
                ["insights", "Insights", "River, map & names"],
                ["play", "Play", "Flames, 128-d & booth"],
                ["chat", "Samantha", "Instant R20 Q&A"],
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
