import { useMemo, useState } from "react";
import { useMe } from "../../hooks/useProfile";
import type { Student } from "../../types/student";
import { daysUntilBirthday, formatDobDisplay, parseDobParts } from "../../utils/data";

interface DobExtrasProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function DobExtras({ students, onSelectStudent }: DobExtrasProps) {
  const { me } = useMe();
  const [peerId, setPeerId] = useState<string>(students[1]?.id ?? "");

  const calendarFacts = useMemo(() => {
    const byMmDd = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.dob) continue;
      const key = s.dob.slice(5);
      const arr = byMmDd.get(key) ?? [];
      arr.push(s);
      byMmDd.set(key, arr);
    }

    const spikes = [...byMmDd.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 6);

    const emptyDays: string[] = [];
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= DAYS_IN_MONTH[m]; d++) {
        const key = `${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        if (!byMmDd.has(key)) emptyDays.push(`${MONTH_ABBR[m]} ${d}`);
      }
    }

    // Half-birthdays coming in next 14 days
    const now = new Date();
    const halfUpcoming = students
      .map((s) => {
        const p = parseDobParts(s.dob);
        if (!p) return null;
        const halfM = ((p.month + 5) % 12) + 1;
        const halfD = Math.min(p.day, DAYS_IN_MONTH[halfM - 1]);
        const fakeDob = `${p.year}-${String(halfM).padStart(2, "0")}-${String(halfD).padStart(2, "0")}`;
        const days = daysUntilBirthday(fakeDob, now);
        return days !== null && days >= 0 && days <= 14 ? { s, days, halfLabel: `${MONTH_ABBR[halfM - 1]} ${halfD}` } : null;
      })
      .filter((x): x is { s: Student; days: number; halfLabel: string } => x !== null)
      .sort((a, b) => a.days - b.days)
      .slice(0, 10);

    return { covered: byMmDd.size, emptyDays, spikes, halfUpcoming };
  }, [students]);

  const compareBase = me ?? students[0];
  const compareTarget = useMemo(
    () => students.find((s) => s.id === peerId) ?? students[1] ?? students[0],
    [students, peerId]
  );

  const exactDiffDays = useMemo(() => {
    const a = parseDobParts(compareBase?.dob ?? null);
    const b = parseDobParts(compareTarget?.dob ?? null);
    if (!a || !b) return null;
    const da = Date.UTC(a.year, a.month - 1, a.day);
    const db = Date.UTC(b.year, b.month - 1, b.day);
    const days = Math.round((da - db) / 86400000);
    return days;
  }, [compareBase, compareTarget]);

  return (
    <div className="space-y-6">
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <h2 className="font-display text-2xl">The Jan 1 &amp; Jun 1 club</h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Birthdays cover {calendarFacts.covered} of 366 days, leaving {calendarFacts.emptyDays.length} empty dates. Popular certificate dates stand out sharply.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {calendarFacts.spikes.slice(0, 3).map(([mmdd, list]) => {
            const [m, d] = mmdd.split("-").map(Number);
            return (
              <div key={mmdd} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-2xl">{MONTH_ABBR[m - 1]} {d}</span>
                  <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">{list.length} students</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {list.slice(0, 5).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStudent(s)}
                      className="folio-pill rounded-full px-2 py-0.5 text-[11px] hover:bg-[var(--surface-hover)]"
                    >
                      {s.name.split(" ")[0]}
                    </button>
                  ))}
                  {list.length > 5 ? (
                    <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">+{list.length - 5}</span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="mb-1.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
            {calendarFacts.emptyDays.length} calendar days with zero R20 birthdays:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {calendarFacts.emptyDays.map((d) => (
              <span key={d} className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                {d}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Exact Days Apart Calculator */}
        <section className="folio-card scroll-reveal rounded-3xl p-5">
          <h2 className="font-display text-2xl">Exact days apart</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Compare {me ? "your" : `${compareBase?.name.split(" ")[0]}'s`} birth date against anyone in the batch.
          </p>
          <select
            aria-label="Pick classmate to compare exact age gap"
            value={compareTarget?.id ?? ""}
            onChange={(e) => setPeerId(e.target.value)}
            className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.id})
              </option>
            ))}
          </select>
          {compareBase && compareTarget && exactDiffDays !== null ? (
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <div className="font-display text-3xl text-[var(--accent)]">
                {Math.abs(exactDiffDays)} days apart
              </div>
              <p className="mt-1 font-mono-tech text-xs text-[var(--ink-muted)]">
                {exactDiffDays === 0
                  ? "Born on the exact same day!"
                  : exactDiffDays < 0
                    ? `${compareBase.name.split(" ")[0]} is ${Math.abs(exactDiffDays)} days older`
                    : `${compareTarget.name.split(" ")[0]} is ${Math.abs(exactDiffDays)} days older`}
              </p>
              <div className="mt-2 font-mono-tech text-[11px] text-[var(--ink-faint)]">
                {formatDobDisplay(compareBase.dob)} vs {formatDobDisplay(compareTarget.dob)}
              </div>
            </div>
          ) : null}
        </section>

        {/* Upcoming Half-Birthdays */}
        <section className="folio-card scroll-reveal rounded-3xl p-5">
          <h2 className="font-display text-2xl">Half-birthdays coming up</h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">Six months away from their birthday over the next 2 weeks.</p>
          <div className="flex flex-wrap gap-1.5">
            {calendarFacts.halfUpcoming.map(({ s, days, halfLabel }) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
              >
                {s.name.split(" ").slice(0, 2).join(" ")} · {halfLabel} ({days === 0 ? "today" : `${days}d`})
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
