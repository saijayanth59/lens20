import { useMemo, useState } from "react";
import { StudentAvatar } from "../StudentAvatar";
import type { Student } from "../../types/student";
import { getAdmissionSlots } from "../../utils/connections";

interface AdmissionsTabProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

export function AdmissionsTab({ students, onSelectStudent }: AdmissionsTabProps) {
  const [branchFilter, setBranchFilter] = useState("ALL");
  const { slots, missingIds } = useMemo(() => getAdmissionSlots(students), [students]);

  const stats = useMemo(() => {
    const numId = (id: string) => Number(id.slice(1));
    const ranked = students.filter((s) => s.cgpa !== null);
    const quartiles = [
      { label: "R200001–0270", min: 200001, max: 200270 },
      { label: "R200271–0540", min: 200271, max: 200540 },
      { label: "R200541–0810", min: 200541, max: 200810 },
      { label: "R200811–1111", min: 200811, max: 201111 },
    ].map((q) => {
      const sub = ranked.filter((s) => {
        const n = numId(s.id);
        return n >= q.min && n <= q.max;
      });
      const avg = sub.length ? Math.round((sub.reduce((a, b) => a + (b.cgpa ?? 0), 0) / sub.length) * 100) / 100 : 0;
      return { ...q, count: sub.length, avg };
    });

    const overperformers = ranked
      .filter((s) => numId(s.id) >= 200700)
      .sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0))
      .slice(0, 8);

    const branchMedians = ["CSE", "ECE", "EEE", "GONE", "CIVIL", "MECH", "CHEM"].map((b) => {
      const nums = students
        .filter((s) => s.branch === b)
        .map((s) => Number(s.id.slice(3)))
        .sort((a, c) => a - c);
      return {
        branch: b,
        medianSlot: nums.length ? nums[Math.floor(nums.length / 2)] : 0,
        count: nums.length,
      };
    });

    return { quartiles, overperformers, branchMedians };
  }, [students]);

  const branches = ["CSE", "ECE", "EEE", "GONE", "CIVIL", "MECH", "CHEM", "MME"];

  return (
    <div className="space-y-6">
      {/* ID Quartile Summary */}
      <section className="folio-card rounded-3xl p-5">
        <h2 className="font-display text-2xl">Entry serial vs four-year grades</h2>
        <p className="text-xs text-[var(--ink-muted)]">
          R20 serial numbers followed PUC admission rank. Earlier IDs tended to choose CSE and keep higher averages, while plenty of late serials outperformed.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.quartiles.map((q) => (
            <div key={q.label} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
              <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{q.label}</div>
              <div className="mt-1 font-display text-3xl text-[var(--accent)]">{q.avg.toFixed(2)}</div>
              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{q.count} ranked</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
          {stats.branchMedians.map((b) => (
            <span key={b.branch} className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs">
              {b.branch}: median #{b.medianSlot}
            </span>
          ))}
        </div>
      </section>

      {/* 1,111 Slot Grid + Missing IDs */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">All 1,111 admission slots ({missingIds.length} missing)</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Filled squares are active students (click any square to open their card). Hollow outlines are the {missingIds.length} missing ID numbers.
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setBranchFilter("ALL")}
              className={`rounded-full px-2.5 py-1 font-mono-tech text-[11px] ${
                branchFilter === "ALL" ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "folio-pill"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setBranchFilter("MISSING")}
              className={`rounded-full px-2.5 py-1 font-mono-tech text-[11px] ${
                branchFilter === "MISSING" ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "folio-pill"
              }`}
            >
              Missing ({missingIds.length})
            </button>
            {branches.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBranchFilter(b)}
                className={`rounded-full px-2.5 py-1 font-mono-tech text-[11px] ${
                  branchFilter === b ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "folio-pill"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(11px,1fr))] gap-1">
          {slots.map((slot) => {
            const isMissing = slot.student === null;
            const highlighted =
              branchFilter === "ALL"
                ? !isMissing
                : branchFilter === "MISSING"
                  ? isMissing
                  : slot.student?.branch === branchFilter;

            return isMissing ? (
              <span
                key={slot.id}
                title={`${slot.id} · Not in sheet`}
                className={`h-2.5 w-2.5 rounded-[2px] border border-[var(--border-strong)] ${
                  branchFilter === "MISSING" ? "bg-[var(--accent)] border-[var(--accent)]" : "opacity-35"
                }`}
              />
            ) : (
              <button
                key={slot.id}
                type="button"
                title={`${slot.id} · ${slot.student!.name} (${slot.student!.branch})`}
                onClick={() => onSelectStudent(slot.student!)}
                className={`h-2.5 w-2.5 rounded-[2px] transition-transform hover:scale-150 ${
                  highlighted ? "bg-[var(--accent)]" : "bg-[var(--border)] opacity-30"
                }`}
              />
            );
          })}
        </div>

        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="mb-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
            29 missing IDs in the sequence:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {missingIds.map((id) => (
              <span key={id} className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                {id}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Top Late-Serial Performers */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <h2 className="font-display text-2xl">Beat their serial number (R200700+)</h2>
        <p className="mb-3 text-xs text-[var(--ink-muted)]">
          Highest college CGPAs among students who entered past slot #700.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.overperformers.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectStudent(s)}
              className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left transition hover:bg-[var(--surface-hover)]"
            >
              <StudentAvatar id={s.id} name={s.name} className="h-10 w-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold">{s.name}</div>
                <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  {s.id} · {s.branch}
                </div>
              </div>
              <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
                {s.cgpa?.toFixed(2)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
