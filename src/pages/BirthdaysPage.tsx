import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Cake, Calendar, Clock, MessageCircle, Sparkles, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { StudentAvatar } from "../components/StudentAvatar";
import { TiltCard } from "../components/TiltCard";
import { useMe } from "../hooks/useProfile";
import type { Student } from "../types/student";
import {
  calculateAge,
  daysUntilBirthday,
  formatDobDisplay,
  isBirthdayOn,
  parseDobParts,
} from "../utils/data";

interface BirthdaysPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function BirthdaysPage({ students, onSelectStudent }: BirthdaysPageProps) {
  const { me } = useMe();
  const [dayTab, setDayTab] = useState<"yesterday" | "today" | "tomorrow" | "upcoming" | "twins">("today");
  const [customWish, setCustomWish] = useState("Happy Birthday! ✨ Wishing you an epic year ahead!");
  const [nowTick, setNowTick] = useState(() => new Date());

  const initialMmDd = `${String(nowTick.getMonth() + 1).padStart(2, "0")}-${String(nowTick.getDate()).padStart(2, "0")}`;
  const [pinnedMmDd, setPinnedMmDd] = useState<string>(initialMmDd);
  const [hoveredMmDd, setHoveredMmDd] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const targetDate = useMemo(() => {
    const offset = dayTab === "yesterday" ? -1 : dayTab === "tomorrow" ? 1 : 0;
    return new Date(nowTick.getFullYear(), nowTick.getMonth(), nowTick.getDate() + offset);
  }, [dayTab, nowTick.getFullYear(), nowTick.getMonth(), nowTick.getDate()]);

  const dayList = useMemo(
    () => students.filter((s) => isBirthdayOn(s.dob, targetDate)),
    [students, targetDate]
  );

  // Map every MM-DD to its students
  const byMmDd = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.dob) continue;
      const mmdd = s.dob.slice(5);
      const arr = map.get(mmdd) ?? [];
      arr.push(s);
      map.set(mmdd, arr);
    }
    return map;
  }, [students]);

  const maxDayCount = useMemo(
    () => Math.max(1, ...[...byMmDd.values()].map((l) => l.length)),
    [byMmDd]
  );

  // Flatten all 366 calendar days for the Orbital Dial
  const orbitalDays = useMemo(() => {
    const out: { mmdd: string; month: number; day: number; count: number; angle: number }[] = [];
    let dayOfYear = 0;
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= DAYS_IN_MONTH[m]; d++) {
        const mmdd = `${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        out.push({
          mmdd,
          month: m + 1,
          day: d,
          count: byMmDd.get(mmdd)?.length ?? 0,
          angle: (dayOfYear / 366) * Math.PI * 2 - Math.PI / 2,
        });
        dayOfYear++;
      }
    }
    return out;
  }, [byMmDd]);

  const upcomingList = useMemo(() => {
    return students
      .map((s) => ({ s, days: daysUntilBirthday(s.dob, nowTick) }))
      .filter((x): x is { s: Student; days: number } => x.days !== null && x.days >= 0 && x.days <= 30)
      .sort((a, b) => a.days - b.days);
  }, [students, nowTick.getDate(), nowTick.getMonth()]);

  const birthdayTwins = useMemo(() => {
    return [...byMmDd.entries()]
      .filter(([, list]) => list.length >= 4)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 12);
  }, [byMmDd]);

  const activeMmDd = hoveredMmDd ?? pinnedMmDd;
  const activeDayStudents = byMmDd.get(activeMmDd) ?? [];
  const [actM, actD] = activeMmDd.split("-").map(Number);

  // Personal Live Age / Next Birthday Clock
  const clockTarget = me ?? upcomingList[0]?.s ?? null;
  const liveClock = useMemo(() => {
    if (!clockTarget?.dob) return null;
    const p = parseDobParts(clockTarget.dob);
    if (!p) return null;
    const born = new Date(p.year, p.month - 1, p.day);
    const diffSec = Math.max(0, Math.floor((nowTick.getTime() - born.getTime()) / 1000));
    const daysLived = Math.floor(diffSec / 86400);
    const secsToday = diffSec % 86400;
    const hrs = Math.floor(secsToday / 3600);
    const mins = Math.floor((secsToday % 3600) / 60);
    const secs = secsToday % 60;
    const until = daysUntilBirthday(clockTarget.dob, nowTick) ?? 0;
    return { daysLived, hrs, mins, secs, until };
  }, [clockTarget, nowTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Birthdays</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            366-day orbital radar, density matrix, and live countdown
          </p>
        </div>

        <button
          type="button"
          onClick={() => confetti({ particleCount: 70, spread: 80, origin: { y: 0.65 } })}
          className="folio-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:bg-[var(--surface-hover)]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          Confetti
        </button>
      </div>

      {/* Live Age & Countdown Telemetry Strip */}
      {clockTarget && liveClock ? (
        <section className="folio-card grid gap-4 rounded-3xl p-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <div>
              <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                {me ? "Your live odometer" : `Next up: ${clockTarget.name}`}
              </div>
              <div className="font-display text-2xl">
                {liveClock.daysLived.toLocaleString()} days ·{" "}
                <span className="font-mono-tech text-lg text-[var(--accent)]">
                  {String(liveClock.hrs).padStart(2, "0")}:
                  {String(liveClock.mins).padStart(2, "0")}:
                  {String(liveClock.secs).padStart(2, "0")}
                </span>
              </div>
            </div>
          </div>
          <div className="folio-pill rounded-2xl px-4 py-2 font-mono-tech text-xs">
            Next birthday in <strong className="text-[var(--accent)]">{liveClock.until}d</strong>
          </div>
        </section>
      ) : null}

      {/* Yesterday / Today / Tomorrow / Upcoming / Twins */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["yesterday", "Yesterday"],
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["upcoming", "Next 30 Days"],
            ["twins", "Birthday Twins"],
          ] as const
        ).map(([id, label]) => {
          const active = dayTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setDayTab(id)}
              className={`relative isolate rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                active ? "text-[var(--accent-contrast)]" : "folio-pill hover:bg-[var(--surface-hover)]"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="bday-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                />
              ) : null}
              {label}
            </button>
          );
        })}
      </div>

      {dayTab === "today" ? (
        <div className="folio-card rounded-2xl p-4">
          <label htmlFor="wish-msg" className="mb-1 block font-mono-tech text-[11px] text-[var(--ink-muted)]">
            WhatsApp wish message
          </label>
          <input
            id="wish-msg"
            type="text"
            value={customWish}
            onChange={(e) => setCustomWish(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          />
        </div>
      ) : null}

      {dayTab === "yesterday" || dayTab === "today" || dayTab === "tomorrow" ? (
        <section className="folio-card rounded-3xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">
              {targetDate.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
            </h2>
            <span className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs">
              {dayList.length} {dayList.length === 1 ? "person" : "people"}
            </span>
          </div>

          {dayList.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--ink-muted)]">
              No birthdays on this date — scrub the 366-day dial below to explore any day of the year.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dayList.map((s) => (
                <TiltCard key={s.id} className="rounded-2xl">
                  <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                    <button type="button" onClick={() => onSelectStudent(s)} className="shrink-0">
                      <StudentAvatar id={s.id} name={s.name} className="h-16 w-16 rounded-xl" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="block truncate text-left font-display text-xl hover:underline"
                      >
                        {s.name}
                      </button>
                      <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                        {s.branch} · {calculateAge(s.dob, targetDate)} yrs
                      </div>
                      {dayTab === "today" && s.phone ? (
                        <a
                          href={`https://wa.me/91${s.phone}?text=${encodeURIComponent(customWish)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-contrast)]"
                        >
                          <MessageCircle className="h-3 w-3" aria-hidden="true" />
                          Wish Them!
                        </a>
                      ) : null}
                    </div>
                  </div>
                </TiltCard>
              ))}
            </div>
          )}
        </section>
      ) : dayTab === "upcoming" ? (
        <section className="folio-card rounded-3xl p-5">
          <h2 className="mb-4 font-display text-2xl">Next 30 Days ({upcomingList.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingList.map(({ s, days }) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-left transition hover:bg-[var(--surface-hover)]"
              >
                <StudentAvatar id={s.id} name={s.name} className="h-12 w-12 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    {formatDobDisplay(s.dob)} · {s.branch}
                  </div>
                </div>
                <span className="folio-pill shrink-0 rounded-full px-2.5 py-1 font-mono-tech text-[11px]">
                  {days === 0 ? "Today" : `${days}d`}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="folio-card rounded-3xl p-5">
          <h2 className="mb-4 inline-flex items-center gap-2 font-display text-2xl">
            <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Most Shared Dates
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {birthdayTwins.map(([mmdd, list]) => {
              const [m, d] = mmdd.split("-").map(Number);
              return (
                <div key={mmdd} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-display text-2xl">
                      {MONTH_NAMES[m - 1]} {d}
                    </span>
                    <span className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-xs">
                      {list.length} twins
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {s.name.split(" ").slice(0, 2).join(" ")} ({s.branch})
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Over-Engineered 366-Day Orbital Polar Dial + 12x31 Density Heatmap */}
      <section className="scroll-reveal grid gap-6 lg:grid-cols-[0.95fr_1.25fr]">
        {/* Orbital 366-Day Ring */}
        <div className="folio-card flex flex-col items-center justify-between rounded-3xl p-5">
          <div className="flex w-full items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Cake className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              366-Day Orbital Dial
            </h2>
            <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">Hover or click spike</span>
          </div>

          <svg viewBox="0 0 320 320" className="my-2 h-72 w-72 select-none" role="img" aria-label="Orbital 366 day birthday radar">
            <circle cx={160} cy={160} r={92} fill="none" stroke="var(--border)" strokeWidth={1} />
            <circle cx={160} cy={160} r={134} fill="none" stroke="var(--border)" strokeDasharray="2 4" />

            {/* Month Labels around ring */}
            {MONTH_NAMES.map((m, idx) => {
              const ang = (idx / 12) * Math.PI * 2 - Math.PI / 2;
              const lx = 160 + Math.cos(ang) * 147;
              const ly = 160 + Math.sin(ang) * 147;
              return (
                <text
                  key={m}
                  x={lx}
                  y={ly + 3}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontFamily="var(--font-mono)"
                  fill="var(--ink-muted)"
                >
                  {m}
                </text>
              );
            })}

            {/* Radial Spikes for all 366 days */}
            {orbitalDays.map((d) => {
              const len = d.count === 0 ? 4 : 8 + (d.count / maxDayCount) * 34;
              const x1 = 160 + Math.cos(d.angle) * 92;
              const y1 = 160 + Math.sin(d.angle) * 92;
              const x2 = 160 + Math.cos(d.angle) * (92 + len);
              const y2 = 160 + Math.sin(d.angle) * (92 + len);
              const isSelected = activeMmDd === d.mmdd;
              return (
                <line
                  key={d.mmdd}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isSelected ? "var(--ink)" : d.count > 0 ? "var(--accent)" : "var(--border)"}
                  strokeWidth={isSelected ? 3 : d.count >= 4 ? 2 : 1.1}
                  strokeLinecap="round"
                  opacity={d.count === 0 && !isSelected ? 0.35 : 0.95}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredMmDd(d.mmdd)}
                  onMouseLeave={() => setHoveredMmDd(null)}
                  onClick={() => setPinnedMmDd(d.mmdd)}
                />
              );
            })}

            {/* Center Readout */}
            <text x={160} y={148} textAnchor="middle" fontSize={12} fontFamily="var(--font-mono)" fill="var(--ink-muted)">
              {MONTH_NAMES[(actM || 1) - 1]} {String(actD || 1).padStart(2, "0")}
            </text>
            <text x={160} y={176} textAnchor="middle" fontSize={32} fontFamily="var(--font-display)" fill="var(--ink)">
              {activeDayStudents.length}
            </text>
            <text x={160} y={194} textAnchor="middle" fontSize={10} fontFamily="var(--font-mono)" fill="var(--accent)">
              {activeDayStudents.length === 1 ? "birthday" : "birthdays"}
            </text>
          </svg>

          <div className="w-full border-t border-[var(--border)] pt-3">
            {activeDayStudents.length === 0 ? (
              <p className="text-center font-mono-tech text-xs text-[var(--ink-muted)]">
                No R20 birthdays on {MONTH_NAMES[(actM || 1) - 1]} {actD}
              </p>
            ) : (
              <div className="flex flex-wrap justify-center gap-1.5">
                {activeDayStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectStudent(s)}
                    className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                  >
                    {s.name.split(" ").slice(0, 2).join(" ")} ({s.branch})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 12x31 Density Heatmap Matrix */}
        <div className="folio-card rounded-3xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Calendar className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Year Density Matrix (12 × 31)
            </h2>
            <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
              Peak: {maxDayCount} on one day
            </span>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[540px] space-y-1">
              {MONTH_NAMES.map((mName, mIdx) => (
                <div key={mName} className="grid grid-cols-[36px_repeat(31,minmax(0,1fr))] items-center gap-1">
                  <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{mName}</span>
                  {Array.from({ length: 31 }, (_, dIdx) => {
                    const day = dIdx + 1;
                    if (day > DAYS_IN_MONTH[mIdx]) {
                      return <span key={day} className="h-3.5" />;
                    }
                    const mmdd = `${String(mIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const cnt = byMmDd.get(mmdd)?.length ?? 0;
                    const intensity = cnt === 0 ? 0 : 0.22 + (cnt / maxDayCount) * 0.78;
                    const isPinned = pinnedMmDd === mmdd;
                    return (
                      <button
                        key={day}
                        type="button"
                        onMouseEnter={() => setHoveredMmDd(mmdd)}
                        onMouseLeave={() => setHoveredMmDd(null)}
                        onClick={() => setPinnedMmDd(mmdd)}
                        title={`${mName} ${day}: ${cnt}`}
                        aria-label={`${mName} ${day}: ${cnt} birthdays`}
                        className={`h-3.5 w-full rounded-[3px] transition-transform hover:scale-125 ${
                          isPinned ? "ring-2 ring-[var(--ink)]" : ""
                        }`}
                        style={{
                          backgroundColor: cnt > 0 ? "var(--accent)" : "var(--surface-2)",
                          opacity: cnt > 0 ? intensity : 0.65,
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Selected Date Roster */}
          <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
            <div className="mb-2 flex items-center justify-between font-mono-tech text-xs">
              <span>
                Selected: <strong>{MONTH_NAMES[(actM || 1) - 1]} {String(actD || 1).padStart(2, "0")}</strong>
              </span>
              <span className="text-[var(--accent)]">{activeDayStudents.length} students</span>
            </div>
            {activeDayStudents.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">Click any bright tile above to inspect students born that day.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {activeDayStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectStudent(s)}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-left hover:bg-[var(--surface-hover)]"
                  >
                    <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{s.name}</div>
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                        {s.id} · {s.branch} · {s.dob?.slice(0, 4)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
