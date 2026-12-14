import { motion } from "framer-motion";
import { Cake, Flame, MapPin, MessageCircle, Search, Sparkles, UserCheck, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { LineChartSvg } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
import { useMe } from "../hooks/useProfile";
import type { RouteId, Student, TwinsData } from "../types/student";
import {
  calculateAge,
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

  useEffect(() => {
    if (me) {
      loadTwins().then(setTwins).catch(() => {});
    }
  }, [me]);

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

  const myCircle = useMemo(() => {
    if (!me) return { classmates: [], hometown: [] };
    const classmates = students.filter(
      (s) => s.id !== me.id && me.classP2 && s.classP2 === me.classP2
    );
    const hometown = students.filter(
      (s) =>
        s.id !== me.id &&
        ((me.mandal && s.mandal === me.mandal) || (me.school && s.school === me.school))
    );
    return { classmates: classmates.slice(0, 10), hometown: hometown.slice(0, 10) };
  }, [me, students]);

  const myBranchAvg = useMemo(() => {
    if (!me?.branch) return [];
    const pool = students.filter((s) => s.branch === me.branch);
    return SEM_KEYS.map((k) => {
      const vals = pool.map((s) => s.gpas[k]).filter((v): v is number => v !== undefined);
      return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
    });
  }, [me, students]);

  const myTopCeleb = useMemo(() => {
    if (!me || !twins) return null;
    const hit = twins.matches[me.id]?.celebs[0];
    if (!hit) return null;
    return { name: twins.celebrities[hit[0]], pct: distToConfidence(hit[1]) };
  }, [me, twins]);

  return (
    <div className="space-y-6">
      {/* Simple, Personal Top Section */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="folio-card rounded-3xl p-5 sm:p-7"
      >
        {me ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => onSelectStudent(me)} className="shrink-0">
                <StudentAvatar id={me.id} name={me.name} className="h-16 w-16 rounded-2xl border border-[var(--border)]" />
              </button>
              <div>
                <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  {me.id} · {me.branch ?? "R20"}
                  {me.rank ? ` · Rank #${me.rank}` : ""}
                  {me.cgpa ? ` · CGPA ${me.cgpa}` : ""}
                </div>
                <h1 className="mt-0.5 font-display text-3xl sm:text-4xl">
                  Hey, {me.name.split(" ")[0].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenPickMe}
                className="folio-pill rounded-full px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
              >
                Switch person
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
                {students.length} R20 students — search anyone, check birthdays, or pick yourself to tailor everything to you.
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
              placeholder="Find a friend by name, R20 ID, mandal, or phone..."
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
      </motion.section>

      {/* Personalized Sections when `me` is chosen */}
      {me ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Your Circle */}
          <section className="folio-card rounded-3xl p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Your Circle
            </h2>
            {myCircle.classmates.length > 0 ? (
              <div className="mt-3">
                <div className="mb-1.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  {me.classP2} classmates
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {myCircle.classmates.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStudent(s)}
                      className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      {s.name.split(" ").slice(0, 2).join(" ")}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {myCircle.hometown.length > 0 ? (
              <div className="mt-4">
                <div className="mb-1.5 inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  From {me.mandal} / {me.school}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {myCircle.hometown.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStudent(s)}
                      className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      {s.name.split(" ").slice(0, 2).join(" ")} ({s.branch})
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={() => onJumpToPlay("flames", me)}
                className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
              >
                <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                Your FLAMES
              </button>
              <button
                type="button"
                onClick={() => onJumpToPlay("twins", me)}
                className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {myTopCeleb ? `Twin: ${myTopCeleb.name} (${myTopCeleb.pct}%)` : "Your Lookalikes"}
              </button>
            </div>
          </section>

          {/* Your SGPA vs Branch */}
          <section className="folio-card rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">Your SGPAs vs {me.branch}</h2>
              <button
                type="button"
                onClick={() => onNavigate("insights")}
                className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
              >
                All insights →
              </button>
            </div>
            <div className="mt-3">
              <LineChartSvg
                labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
                series={[
                  {
                    id: me.id,
                    label: me.name.split(" ")[0],
                    values: SEM_KEYS.map((k) => (me.gpas[k] !== undefined ? (me.gpas[k] as number) : null)),
                  },
                  {
                    id: "branch-avg",
                    label: `${me.branch ?? "Branch"} avg`,
                    values: myBranchAvg,
                    dashed: true,
                  },
                ]}
                height={185}
                ariaLabel={`SGPA comparison for ${me.name}`}
              />
            </div>
          </section>
        </div>
      ) : null}

      {/* Birthdays + Simple Shortcut Row */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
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
              Calendar →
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

        {/* Simple Direct Jumps */}
        <section className="folio-card flex flex-col justify-between rounded-3xl p-5">
          <h2 className="font-display text-2xl">Explore</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(
              [
                ["directory", "Directory", `${students.length} students`],
                ["insights", "Insights", "GPA, map & names"],
                ["play", "Play", "Flames, twins & compare"],
                ["chat", "Samantha", "Ask about R20"],
              ] as const
            ).map(([route, title, sub]) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-left transition hover:bg-[var(--surface-hover)]"
              >
                <div className="font-medium text-sm">{title}</div>
                <div className="mt-0.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">{sub}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
