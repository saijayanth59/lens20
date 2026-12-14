import { useMemo, useState } from "react";
import { BarChartSvg } from "../Charts";
import type { Student } from "../../types/student";
import { BLOOD_TYPES, getCompatibleDonorTypes } from "../../utils/data";
import { findSharedPhoneGroups } from "../../utils/connections";

interface SchoolsBloodExtrasProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

export function SchoolsBloodExtras({ students, onSelectStudent }: SchoolsBloodExtrasProps) {
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [activeCaste, setActiveCaste] = useState<string | null>(null);
  const [recipientBlood, setRecipientBlood] = useState<string>("O+");
  const [bloodDistrict, setBloodDistrict] = useState<string>("ALL");

  const boardStats = useMemo(() => {
    const state = students.filter((s) => s.sscBoardClean === "State Board").length;
    const cbse = students.filter((s) => s.sscBoardClean === "CBSE").length;
    return { state, cbse, unrecorded: students.length - state - cbse };
  }, [students]);

  const schoolGroups = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      const g = s.schoolGroup ?? "Other Schools";
      const arr = map.get(g) ?? [];
      arr.push(s);
      map.set(g, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [students]);

  const topExactSchools = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.school) continue;
      const key = s.school.trim().toUpperCase();
      const arr = map.get(key) ?? [];
      arr.push(s);
      map.set(key, arr);
    }
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 10);
  }, [students]);

  const casteCounts = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.caste) continue;
      const arr = map.get(s.caste) ?? [];
      arr.push(s);
      map.set(s.caste, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [students]);

  const siblingGroups = useMemo(() => findSharedPhoneGroups(students), [students]);

  const districts = useMemo(
    () => [...new Set(students.map((s) => s.district).filter((d): d is string => Boolean(d)))].sort(),
    [students]
  );

  const compatibleTypes = useMemo(() => getCompatibleDonorTypes(recipientBlood), [recipientBlood]);

  const matchingDonors = useMemo(() => {
    return students.filter(
      (s) =>
        s.bloodGroupClean &&
        compatibleTypes.includes(s.bloodGroupClean) &&
        (bloodDistrict === "ALL" || s.district === bloodDistrict)
    );
  }, [students, compatibleTypes, bloodDistrict]);

  return (
    <div className="space-y-6">
      {/* Schools, SSC Boards, Categories, Siblings */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl">Schools, 10th boards &amp; categories</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Across 891 high schools · {boardStats.state} State Board · {boardStats.cbse} CBSE
            </p>
          </div>
          {siblingGroups.length > 0 ? (
            <div className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs">
              Shared family contact:{" "}
              {siblingGroups[0].students.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  {idx > 0 ? " & " : ""}
                  {s.name.split(" ")[0]} ({s.id})
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-4">
          <BarChartSvg
            data={schoolGroups.map(([label, list]) => ({ label, value: list.length }))}
            activeLabel={activeGroup}
            onSelectBar={(d) => setActiveGroup((p) => (p === d.label ? null : d.label))}
            ariaLabel="Students by school group"
          />
        </div>

        {activeGroup ? (
          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
            {(schoolGroups.find(([g]) => g === activeGroup)?.[1] ?? []).slice(0, 32).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
              >
                {s.name.split(" ").slice(0, 2).join(" ")} · {s.district ?? "—"}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 border-t border-[var(--border)] pt-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
              Largest single feeder schools
            </h3>
            <div className="space-y-1.5">
              {topExactSchools.map(([schoolName, list]) => (
                <div
                  key={schoolName}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium">{schoolName}</span>
                  <span className="shrink-0 font-mono-tech text-[var(--accent)]">{list.length}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
              By category
            </h3>
            <div className="flex flex-wrap gap-2">
              {casteCounts.map(([caste, list]) => (
                <button
                  key={caste}
                  type="button"
                  onClick={() => setActiveCaste((p) => (p === caste ? null : caste))}
                  className={`rounded-full px-3 py-1.5 font-mono-tech text-xs ${
                    activeCaste === caste
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "folio-pill hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {caste} · {list.length}
                </button>
              ))}
            </div>
            {activeCaste ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(casteCounts.find(([c]) => c === activeCaste)?.[1] ?? []).slice(0, 24).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectStudent(s)}
                    className="folio-pill rounded-full px-2.5 py-0.5 text-xs hover:bg-[var(--surface-hover)]"
                  >
                    {s.name.split(" ").slice(0, 2).join(" ")} ({s.branch})
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Blood Donor Compatibility Matcher */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">Blood donor finder</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Pick the blood group needed to see compatible donors ({matchingDonors.length} found).
            </p>
          </div>
          <select
            aria-label="Filter compatible donors by district"
            value={bloodDistrict}
            onChange={(e) => setBloodDistrict(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">Recipient needs:</span>
          {BLOOD_TYPES.map((bt) => (
            <button
              key={bt}
              type="button"
              onClick={() => setRecipientBlood(bt)}
              className={`rounded-full px-3 py-1 font-mono-tech text-xs ${
                recipientBlood === bt
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "folio-pill hover:bg-[var(--surface-hover)]"
              }`}
            >
              {bt}
            </button>
          ))}
        </div>

        <div className="mt-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
          Can receive from: {compatibleTypes.join(", ")}
        </div>

        <div className="panel-scroll mt-3 grid max-h-60 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matchingDonors.slice(0, 36).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            >
              <button type="button" onClick={() => onSelectStudent(s)} className="min-w-0 flex-1 text-left hover:underline">
                <div className="truncate font-medium">{s.name}</div>
                <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  {s.bloodGroupClean} · {s.mandal ?? s.district ?? "—"}
                </div>
              </button>
              {s.phone ? (
                <a
                  href={`tel:${s.phone}`}
                  className="folio-pill shrink-0 rounded-full px-2.5 py-0.5 font-mono-tech text-[10px]"
                >
                  Call
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
