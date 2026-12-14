import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Cake,
  Camera,
  Compass,
  Flame,
  MessageSquareHeart,
  Network,
  Palette,
  Pause,
  Play,
  Search,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { StudentAvatar } from "../components/StudentAvatar";
import { useFilmMode } from "../hooks/useFilmMode";
import type { RouteId, Student } from "../types/student";
import { calculateAge, formatDobDisplay, isBirthdayOn } from "../utils/data";

interface HomePulseProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
  onNavigate: (r: RouteId) => void;
  onOpenSpotlight: () => void;
}

export function HomePulse({
  students,
  onSelectStudent,
  onNavigate,
  onOpenSpotlight,
}: HomePulseProps) {
  const { mode, toggleMode } = useFilmMode();
  const [marqueePlaying, setMarqueePlaying] = useState(true);
  const [featuredSeed, setFeaturedSeed] = useState(() => Math.floor(Math.random() * 1000));

  const today = useMemo(() => new Date(), []);
  const todaysBirthdays = useMemo(
    () => students.filter((s) => isBirthdayOn(s.dob, today)),
    [students, today]
  );

  const stats = useMemo(() => {
    const districts = new Set(students.map((s) => s.district).filter(Boolean)).size;
    const schools = new Set(students.map((s) => s.school).filter(Boolean)).size;
    const cgpas = students.map((s) => s.cgpa).filter((x): x is number => x !== null);
    const avgCgpa = cgpas.length
      ? (cgpas.reduce((a, b) => a + b, 0) / cgpas.length).toFixed(2)
      : "—";
    const branches = new Set(students.map((s) => s.branch).filter((b) => b && b !== "GONE")).size;
    return { districts, schools, avgCgpa, branches };
  }, [students]);

  const reelStudents = useMemo(() => {
    const step = Math.max(1, Math.floor(students.length / 18));
    const list: Student[] = [];
    for (let i = 0; i < students.length && list.length < 16; i += step) {
      list.push(students[i]);
    }
    return list;
  }, [students]);

  const featuredStudent = students.length
    ? students[featuredSeed % students.length]
    : null;

  const topBranches = useMemo(() => {
    const map = new Map<string, number>();
    students.forEach((s) => {
      if (s.branch && s.branch !== "GONE") map.set(s.branch, (map.get(s.branch) ?? 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [students]);

  return (
    <div className="space-y-8">
      {/* Editorial Hero */}
      <section className="grid gap-6 lg:grid-cols-[1.35fr_0.95fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="folio-card relative overflow-hidden rounded-3xl p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[11px] uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              Batch Archive · 1,082 Profiles
            </span>
            <button
              type="button"
              onClick={(e) => toggleMode({ x: e.clientX, y: e.clientY })}
              className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[11px] transition hover:bg-[var(--surface-hover)]"
            >
              <Palette className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              {mode === "bw" ? "Develop in Color" : "Revert to B&W Film"}
            </button>
          </div>

          <h1 className="mt-5 font-display text-5xl leading-[0.98] tracking-tight sm:text-6xl">
            Every friend, rank, hometown &amp; memory in{" "}
            <span className="italic text-[var(--accent)]">living frame</span>.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
            Switch anytime between nostalgic 35mm silver-gelatin film and vivid campus prism.
            Every chart, map pin, FLAMES match, and face doppelgänger connects straight back to a
            student dossier.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenSpotlight}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] shadow-sm transition hover:scale-[1.02]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Spotlight Search (⌘K)
            </button>
            <button
              type="button"
              onClick={() => onNavigate("connect")}
              className="folio-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--surface-hover)]"
            >
              <Network className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Connect Two Bros
            </button>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="folio-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:bg-[var(--surface-hover)]"
            >
              <Compass className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Campus Geo Atlas
            </button>
          </div>

          {/* Live Metric Strip */}
          <div className="mt-8 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-5 sm:grid-cols-4">
            {[
              ["Students", String(students.length)],
              ["Districts", String(stats.districts)],
              ["Schools", String(stats.schools)],
              ["Avg CGPA", stats.avgCgpa],
            ].map(([label, val]) => (
              <div key={label}>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {label}
                </div>
                <div className="mt-0.5 font-display text-3xl">{val}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Featured Random Memory Polaroid */}
        {featuredStudent ? (
          <motion.div
            key={featuredStudent.id}
            initial={{ opacity: 0, rotate: -1.5, scale: 0.97 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            className="folio-card flex flex-col gap-3 rounded-3xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Random Reel Frame
              </span>
              <button
                type="button"
                onClick={() => setFeaturedSeed(Math.floor(Math.random() * students.length))}
                className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-xs transition hover:bg-[var(--surface-hover)]"
              >
                <Shuffle className="h-3 w-3" aria-hidden="true" />
                Next Frame
              </button>
            </div>

            <button
              type="button"
              onClick={() => onSelectStudent(featuredStudent)}
              className="group flex flex-1 flex-col text-left"
            >
              <div className="relative min-h-[220px] w-full flex-1 overflow-hidden rounded-2xl border border-[var(--border)]">
                <StudentAvatar
                  id={featuredStudent.id}
                  name={featuredStudent.name}
                  className="h-full w-full"
                  imgClassName="group-hover:scale-105"
                />
                <span className="absolute right-3 top-3 rounded-full bg-black/70 px-2.5 py-1 font-mono-tech text-[11px] text-white backdrop-blur">
                  {featuredStudent.branch ?? "R20"}
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl leading-tight">{featuredStudent.name}</h2>
                  <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    {featuredStudent.id} · {featuredStudent.mandal ?? "—"},{" "}
                    {featuredStudent.district ?? "—"}
                  </p>
                </div>
                <span className="folio-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                <span>DOB: {formatDobDisplay(featuredStudent.dob)}</span>
                {featuredStudent.cgpa !== null ? <span>· CGPA {featuredStudent.cgpa}</span> : null}
                {featuredStudent.rank !== null ? <span>· Rank #{featuredStudent.rank}</span> : null}
              </div>
            </button>
          </motion.div>
        ) : null}
      </section>

      {/* Scrolling 35mm Contact Sheet Film Strip with Explicit WCAG Pause Control */}
      <section className="folio-card overflow-hidden rounded-3xl py-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-5">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
              35mm Contact Strip · Hover to develop
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMarqueePlaying((p) => !p)}
            className="folio-pill inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-xs transition hover:bg-[var(--surface-hover)]"
          >
            {marqueePlaying ? (
              <>
                <Pause className="h-3 w-3" aria-hidden="true" />
                Pause Strip
              </>
            ) : (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                Play Strip
              </>
            )}
          </button>
        </div>

        <div className="film-sprockets mb-3 opacity-35" aria-hidden="true" />
        <div className="overflow-hidden">
          <div className="film-marquee-track gap-3 px-4" data-playing={marqueePlaying}>
            {[...reelStudents, ...reelStudents].map((s, idx) => (
              <button
                key={`${s.id}-${idx}`}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="group relative flex w-36 shrink-0 flex-col rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2 text-left transition hover:-translate-y-1"
              >
                <StudentAvatar id={s.id} name={s.name} className="aspect-square w-full rounded-lg" />
                <div className="mt-1.5 truncate text-xs font-semibold">{s.name.split(" ")[0]}</div>
                <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  {s.id} · {s.branch}
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className="film-sprockets mt-3 opacity-35" aria-hidden="true" />
      </section>

      {/* Today's Birthdays + Bento Navigation Grid */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="folio-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Cake className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              On This Day
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("birthdays")}
              className="font-mono-tech text-xs text-[var(--accent)] hover:underline"
            >
              Full Calendar →
            </button>
          </div>
          {todaysBirthdays.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--ink-muted)]">
              No R20 birthdays fall on{" "}
              {today.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}. Open Birthday
              Chronicles to browse upcoming celebrations and birthday twins!
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {todaysBirthdays.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStudent(b)}
                    className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left transition hover:bg-[var(--surface-hover)]"
                  >
                    <StudentAvatar id={b.id} name={b.name} className="h-11 w-11 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{b.name}</div>
                      <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                        {b.branch} · Turns {calculateAge(b.dob)}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <div className="mb-2 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Branch Headcounts
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topBranches.map(([branch, count]) => (
                <button
                  key={branch}
                  type="button"
                  onClick={() => onNavigate("directory")}
                  className="folio-pill rounded-full px-2.5 py-1 font-mono-tech text-[11px] transition hover:bg-[var(--surface-hover)]"
                >
                  {branch} <span className="text-[var(--ink-muted)]">{count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Module Launch Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {[
            {
              route: "flames" as RouteId,
              icon: Flame,
              title: "FLAMES Universe",
              desc: "Step-by-step animated 1v1 arena, opposite-gender 1vN chart drilldown & complete 6-category record holders.",
            },
            {
              route: "twins" as RouteId,
              icon: Camera,
              title: "Twin & Polaroid Studio",
              desc: "Explore 128-d celebrity doppelgängers across 303 stars, reverse-match celebs, or snap a B&W/Color Polaroid.",
            },
            {
              route: "insights" as RouteId,
              icon: Compass,
              title: "Insights & Geo Atlas",
              desc: "Interactive AP/TS coordinate map, multi-student SGPA curve overlays, surname frequency & blood bank.",
            },
            {
              route: "chat" as RouteId,
              icon: MessageSquareHeart,
              title: "Samantha Data Copilot",
              desc: "Zero-key offline telemetry assistant that answers cohort questions with instant inline charts & chips.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.route}
                type="button"
                onClick={() => onNavigate(card.route)}
                className="folio-card group flex flex-col justify-between rounded-3xl p-5 text-left transition hover:-translate-y-1 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-4 font-display text-2xl">{card.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
