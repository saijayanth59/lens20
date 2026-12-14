import { useMemo, useState } from "react";
import type { Student } from "../../types/student";
import { buildCetCenterLookup } from "../../utils/data";

interface PlacesExtrasProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

export function PlacesExtras({ students, onSelectStudent }: PlacesExtrasProps) {
  const [pinQuery, setPinQuery] = useState("");
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [selectedCet, setSelectedCet] = useState<string | null>(null);

  const pinGroups = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.pinCode) continue;
      const arr = map.get(s.pinCode) ?? [];
      arr.push(s);
      map.set(s.pinCode, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [students]);

  const filteredPins = useMemo(() => {
    const q = pinQuery.trim();
    if (!q) return pinGroups.slice(0, 32);
    return pinGroups.filter(([pin]) => pin.includes(q));
  }, [pinGroups, pinQuery]);

  const cetCenterMap = useMemo(() => buildCetCenterLookup(students), [students]);

  const cetStats = useMemo(() => {
    const map = new Map<string, { code: string; homeDist: string; total: number; travelers: Student[] }>();
    for (const s of students) {
      if (!s.cetHtNo) continue;
      const code = s.cetHtNo.slice(0, 4);
      const homeDist = cetCenterMap.get(code) ?? "Other";
      const cur = map.get(code) ?? { code, homeDist, total: 0, travelers: [] };
      cur.total++;
      if (s.district && s.district !== homeDist) {
        cur.travelers.push(s);
      }
      map.set(code, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [students, cetCenterMap]);

  return (
    <div className="space-y-6">
      {/* Postal PIN Finder */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">PIN code clusters ({pinGroups.length} postal codes)</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              186 addresses include exact PIN codes. Pick one to find batchmates from the same town or delivery route.
            </p>
          </div>
          <input
            type="search"
            value={pinQuery}
            onChange={(e) => setPinQuery(e.target.value)}
            placeholder="Filter PIN (e.g. 516360)..."
            aria-label="Filter PIN code"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono-tech text-xs"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {filteredPins.map(([pin, list]) => (
            <button
              key={pin}
              type="button"
              onClick={() => setSelectedPin((p) => (p === pin ? null : pin))}
              className={`rounded-full px-3 py-1 font-mono-tech text-xs transition ${
                selectedPin === pin
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "folio-pill hover:bg-[var(--surface-hover)]"
              }`}
            >
              {pin} · {list.length}
            </button>
          ))}
        </div>

        {selectedPin ? (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <div className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">Students at PIN {selectedPin}</div>
            <div className="flex flex-wrap gap-2">
              {(pinGroups.find(([p]) => p === selectedPin)?.[1] ?? []).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                >
                  {s.name} · {s.mandal ?? s.district ?? "—"}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* CET Exam Center vs Home District */}
      <section className="folio-card scroll-reveal rounded-3xl p-5">
        <h2 className="font-display text-2xl">Where students wrote the entrance test</h2>
        <p className="text-xs text-[var(--ink-muted)]">
          The first four digits of CET hall tickets reflect exam centers. Click a center to see students whose home district was different.
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {cetStats.slice(0, 8).map((c) => {
            const active = selectedCet === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCet((p) => (p === c.code ? null : c.code))}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border)] bg-[var(--bg-elevated)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-mono-tech text-xs text-[var(--accent)]">Code {c.code}</span>
                  <span className="font-display text-2xl">{c.total}</span>
                </div>
                <div className="mt-0.5 text-sm font-medium">{c.homeDist} center</div>
                <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  {c.travelers.length} from other districts
                </div>
              </button>
            );
          })}
        </div>

        {selectedCet ? (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            {(() => {
              const info = cetStats.find((c) => c.code === selectedCet);
              if (!info) return null;
              if (info.travelers.length === 0) {
                return (
                  <p className="text-xs text-[var(--ink-muted)]">
                    All students with code {info.code} came from {info.homeDist}.
                  </p>
                );
              }
              return (
                <>
                  <div className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                    Wrote CET at {info.homeDist} ({info.code}), home elsewhere ({info.travelers.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {info.travelers.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {s.name.split(" ").slice(0, 2).join(" ")} ({s.district})
                      </button>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        ) : null}
      </section>
    </div>
  );
}
