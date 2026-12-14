import confetti from "canvas-confetti";
import { Cake, Calendar, MessageCircle, Sparkles, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { StudentAvatar } from "../components/StudentAvatar";
import type { Student } from "../types/student";
import { calculateAge, daysUntilBirthday, formatDobDisplay, isBirthdayOn, parseDobParts } from "../utils/data";

interface BirthdaysPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function BirthdaysPage({ students, onSelectStudent }: BirthdaysPageProps) {
  const [dayTab, setDayTab] = useState<"yesterday" | "today" | "tomorrow" | "upcoming" | "twins">("today");
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth() + 1);
  const [customWish, setCustomWish] = useState("Happy Birthday! ✨ Wishing you an epic year ahead!");

  const now = useMemo(() => new Date(), []);
  const targetDate = useMemo(() => {
    const offset = dayTab === "yesterday" ? -1 : dayTab === "tomorrow" ? 1 : 0;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  }, [dayTab, now]);

  const dayList = useMemo(
    () => students.filter((s) => isBirthdayOn(s.dob, targetDate)),
    [students, targetDate]
  );

  const upcomingList = useMemo(() => {
    return students
      .map((s) => ({ s, days: daysUntilBirthday(s.dob, now) }))
      .filter((x): x is { s: Student; days: number } => x.days !== null && x.days >= 0 && x.days <= 30)
      .sort((a, b) => a.days - b.days);
  }, [students, now]);

  const monthGroups = useMemo(() => {
    const byDay = new Map<number, Student[]>();
    for (const s of students) {
      const p = parseDobParts(s.dob);
      if (p && p.month === selectedMonth) {
        const arr = byDay.get(p.day) ?? [];
        arr.push(s);
        byDay.set(p.day, arr);
      }
    }
    return [...byDay.entries()].sort((a, b) => a[0] - b[0]);
  }, [students, selectedMonth]);

  const birthdayTwins = useMemo(() => {
    const byMmDd = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.dob) continue;
      const mmdd = s.dob.slice(5);
      const arr = byMmDd.get(mmdd) ?? [];
      arr.push(s);
      byMmDd.set(mmdd, arr);
    }
    return [...byMmDd.entries()]
      .filter(([, list]) => list.length >= 4)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 14);
  }, [students]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Birthday Chronicles</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Yesterday, today, tomorrow, upcoming 30-day timeline, 12-month archive, and shared birthday twins.
          </p>
        </div>

        <button
          type="button"
          onClick={() => confetti({ particleCount: 70, spread: 80, origin: { y: 0.65 } })}
          className="folio-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:bg-[var(--surface-hover)]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          Celebrate
        </button>
      </div>

      {/* Mode Switch Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["yesterday", "Yesterday"],
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["upcoming", "Next 30 Days"],
            ["twins", "Top Birthday Twins"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setDayTab(id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              dayTab === id
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom WhatsApp Wish Composer */}
      {dayTab === "today" ? (
        <div className="folio-card rounded-2xl p-4">
          <label htmlFor="wish-msg" className="mb-1.5 block font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
            WhatsApp Birthday Wish Template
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

      {/* Main Content */}
      {dayTab === "yesterday" || dayTab === "today" || dayTab === "tomorrow" ? (
        <section className="folio-card rounded-3xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">
              {targetDate.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </h2>
            <span className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs">
              {dayList.length} {dayList.length === 1 ? "student" : "students"}
            </span>
          </div>

          {dayList.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--ink-muted)]">
              No student birthdays on this date. Check &ldquo;Next 30 Days&rdquo; or browse the 12-month calendar below!
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dayList.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3"
                >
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
                        Wish on WhatsApp
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : dayTab === "upcoming" ? (
        <section className="folio-card rounded-3xl p-5">
          <h2 className="mb-4 font-display text-2xl">Upcoming 30 Days ({upcomingList.length})</h2>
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
                  {days === 0 ? "Today!" : `in ${days}d`}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="folio-card rounded-3xl p-5">
          <h2 className="mb-4 inline-flex items-center gap-2 font-display text-2xl">
            <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Most Crowded Birth Dates (MM-DD Twins)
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

      {/* 12-Month Calendar Explorer */}
      <section className="folio-card rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 font-display text-2xl">
            <Calendar className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            12-Month Archive
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {MONTH_NAMES.map((m, i) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMonth(i + 1)}
                className={`rounded-full px-2.5 py-1 font-mono-tech text-xs transition ${
                  selectedMonth === i + 1
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "folio-pill hover:bg-[var(--surface-hover)]"
                }`}
              >
                {m.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {monthGroups.map(([day, list]) => (
            <div key={day} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
              <div className="mb-2 flex items-center justify-between font-mono-tech text-xs">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Cake className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  {MONTH_NAMES[selectedMonth - 1]} {String(day).padStart(2, "0")}
                </span>
                <span className="text-[var(--ink-muted)]">{list.length}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {list.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectStudent(s)}
                    className="folio-pill rounded-full px-2.5 py-0.5 text-xs hover:bg-[var(--surface-hover)]"
                  >
                    {s.name.split(" ").slice(0, 2).join(" ")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
