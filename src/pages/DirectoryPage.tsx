import { Download, Filter, LayoutGrid, RotateCcw, Search, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { MiniSparkline } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
import { TiltCard } from "../components/TiltCard";
import type { Student } from "../types/student";
import { calculateAge, formatDobDisplay, parseDobParts, SEM_KEYS } from "../utils/data";

interface DirectoryPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function DirectoryPage({ students, onSelectStudent }: DirectoryPageProps) {
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [district, setDistrict] = useState("ALL");
  const [mandal, setMandal] = useState("ALL");
  const [caste, setCaste] = useState("ALL");
  const [bloodGroup, setBloodGroup] = useState("ALL");
  const [classP2, setClassP2] = useState("ALL");
  const [birthMonth, setBirthMonth] = useState("ALL");
  const [minCgpa, setMinCgpa] = useState(0);
  const [sortBy, setSortBy] = useState<"id" | "name" | "cgpa" | "rank" | "dob">("id");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [limit, setLimit] = useState(48);

  const facets = useMemo(() => {
    const uniq = (arr: (string | null)[]) =>
      [...new Set(arr.filter((v): v is string => Boolean(v)))].sort();
    return {
      branches: uniq(students.map((s) => s.branch)),
      districts: uniq(students.map((s) => s.district)),
      mandals: uniq(
        students
          .filter((s) => district === "ALL" || s.district === district)
          .map((s) => s.mandal)
      ),
      castes: uniq(students.map((s) => s.caste)),
      bloodGroups: uniq(students.map((s) => s.bloodGroupClean)),
      classesP2: uniq(students.map((s) => s.classP2)),
    };
  }, [students, district]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (branch !== "ALL" && s.branch !== branch) return false;
      if (gender !== "ALL" && s.gender !== gender) return false;
      if (district !== "ALL" && s.district !== district) return false;
      if (mandal !== "ALL" && s.mandal !== mandal) return false;
      if (caste !== "ALL" && s.caste !== caste) return false;
      if (bloodGroup !== "ALL" && s.bloodGroupClean !== bloodGroup) return false;
      if (classP2 !== "ALL" && s.classP2 !== classP2) return false;
      if (minCgpa > 0 && (s.cgpa === null || s.cgpa < minCgpa)) return false;
      if (birthMonth !== "ALL") {
        const m = parseDobParts(s.dob)?.month;
        if (m !== Number(birthMonth)) return false;
      }
      if (q) {
        const hit =
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          (s.phone?.includes(q) ?? false) ||
          (s.mandal?.toLowerCase().includes(q) ?? false) ||
          (s.district?.toLowerCase().includes(q) ?? false) ||
          (s.school?.toLowerCase().includes(q) ?? false) ||
          (s.father?.toLowerCase().includes(q) ?? false) ||
          (s.mother?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "cgpa") return (b.cgpa ?? -1) - (a.cgpa ?? -1);
      if (sortBy === "rank") return (a.rank ?? 9999) - (b.rank ?? 9999);
      if (sortBy === "dob") return (a.dob ?? "").localeCompare(b.dob ?? "");
      return a.id.localeCompare(b.id);
    });
  }, [students, search, branch, gender, district, mandal, caste, bloodGroup, classP2, birthMonth, minCgpa, sortBy]);

  const resetFilters = () => {
    setSearch("");
    setBranch("ALL");
    setGender("ALL");
    setDistrict("ALL");
    setMandal("ALL");
    setCaste("ALL");
    setBloodGroup("ALL");
    setClassP2("ALL");
    setBirthMonth("ALL");
    setMinCgpa(0);
    setLimit(48);
  };

  const visible = filtered.slice(0, limit);

  const downloadCsv = () => {
    const header = ["ID", "NAME", "GENDER", "BRANCH", "CGPA", "RANK", "DOB", "PHONE", "MANDAL", "DISTRICT"];
    const rows = filtered.map((s) => [
      s.id,
      s.name,
      s.gender,
      s.branch ?? "",
      s.cgpa ?? "",
      s.rank ?? "",
      s.dob ?? "",
      s.phone ?? "",
      s.mandal ?? "",
      s.district ?? "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "r20-bros.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Search</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {filtered.length} of {students.length} students
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={downloadCsv}
            className="folio-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className="folio-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-hover)]"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            {filtersOpen ? "Hide Filters" : "Filters"}
          </button>
          <div className="folio-pill inline-flex rounded-full p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Polaroid grid view"
              className={`rounded-full px-2.5 py-1 text-xs ${
                viewMode === "grid" ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : ""
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`rounded-full px-2.5 py-1 text-xs ${
                viewMode === "table" ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : ""
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Matrix */}
      <section className="folio-card rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="dir-search" className="sr-only">
              Filter by name, ID, phone, school, mandal, or parent name
            </label>
            <input
              id="dir-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(48);
              }}
              placeholder="Fuzzy search name, R20 ID, phone, school, mandal, father/mother..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="dir-sort" className="font-mono-tech text-xs text-[var(--ink-muted)]">
              Sort
            </label>
            <select
              id="dir-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium"
            >
              <option value="id">ID (R200001…)</option>
              <option value="name">Name (A–Z)</option>
              <option value="cgpa">CGPA (High → Low)</option>
              <option value="rank">Branch Rank</option>
              <option value="dob">Age (Oldest → Youngest)</option>
            </select>
            <button
              type="button"
              onClick={resetFilters}
              className="folio-pill inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs hover:bg-[var(--surface-hover)]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {filtersOpen ? (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { id: "f-branch", label: "Branch", val: branch, set: setBranch, opts: facets.branches },
              { id: "f-gender", label: "Gender", val: gender, set: setGender, opts: ["MALE", "FEMALE"] },
              {
                id: "f-dist",
                label: "District",
                val: district,
                set: (v: string) => {
                  setDistrict(v);
                  setMandal("ALL");
                },
                opts: facets.districts,
              },
              { id: "f-mandal", label: "Mandal", val: mandal, set: setMandal, opts: facets.mandals },
              { id: "f-caste", label: "Category", val: caste, set: setCaste, opts: facets.castes },
              { id: "f-bg", label: "Blood Group", val: bloodGroup, set: setBloodGroup, opts: facets.bloodGroups },
              { id: "f-p2", label: "PUC-2 Section", val: classP2, set: setClassP2, opts: facets.classesP2 },
            ].map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className="mb-1 block font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                  {f.label}
                </label>
                <select
                  id={f.id}
                  value={f.val}
                  onChange={(e) => {
                    f.set(e.target.value);
                    setLimit(48);
                  }}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                >
                  <option value="ALL">All ({f.opts.length})</option>
                  {f.opts.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <div>
              <label htmlFor="f-month" className="mb-1 block font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                Birth Month
              </label>
              <select
                id="f-month"
                value={birthMonth}
                onChange={(e) => {
                  setBirthMonth(e.target.value);
                  setLimit(48);
                }}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
              >
                <option value="ALL">All Months</option>
                {MONTHS.map((m, idx) => (
                  <option key={m} value={String(idx + 1)}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="f-cgpa" className="mb-1 flex justify-between font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                <span>Min CGPA</span>
                <span>{minCgpa > 0 ? minCgpa.toFixed(1) : "Any"}</span>
              </label>
              <input
                id="f-cgpa"
                type="range"
                min={0}
                max={9.5}
                step={0.5}
                value={minCgpa}
                onChange={(e) => {
                  setMinCgpa(Number(e.target.value));
                  setLimit(48);
                }}
                className="mt-2 w-full accent-[var(--accent)]"
              />
            </div>
          </div>
        ) : null}

        <div className="mt-3 flex items-center justify-between font-mono-tech text-xs text-[var(--ink-muted)]">
          <span>
            Showing <strong className="text-[var(--ink)]">{visible.length}</strong> of{" "}
            <strong className="text-[var(--ink)]">{filtered.length}</strong> matching students
          </span>
        </div>
      </section>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="folio-card rounded-3xl p-12 text-center">
          <p className="font-display text-2xl">No frames matched your filters</p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">Try clearing one of the filters or broadening your search.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
          >
            Clear All Filters
          </button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((s) => (
            <TiltCard key={s.id} className="card-render-opt rounded-2xl">
              <button
                type="button"
                onClick={() => onSelectStudent(s)}
                className="folio-card group flex w-full flex-col overflow-hidden rounded-2xl p-3 text-left"
              >
                <div className="relative aspect-[4/4.3] w-full overflow-hidden rounded-xl">
                  <StudentAvatar id={s.id} name={s.name} className="h-full w-full" imgClassName="group-hover:scale-105" />
                  <div className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-mono-tech text-[10px] text-white backdrop-blur">
                    {s.id}
                  </div>
                  {s.cgpa !== null ? (
                    <div className="absolute right-2 top-2 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--accent-contrast)]">
                      {s.cgpa.toFixed(2)}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3">
                  <h2 className="truncate font-display text-xl leading-tight">{s.name}</h2>
                  <div className="mt-1 flex items-center justify-between font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    <span>{s.branch ?? "—"}</span>
                    <span className="truncate">{s.district ?? "—"}</span>
                  </div>
                </div>
              </button>
            </TiltCard>
          ))}
        </div>
      ) : (
        <div className="folio-card overflow-x-auto rounded-3xl">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Filtered R20 Student Directory</caption>
            <thead className="border-b border-[var(--border)] bg-[var(--surface-2)] font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
              <tr>
                <th scope="col" className="px-4 py-3">Student</th>
                <th scope="col" className="px-4 py-3">ID</th>
                <th scope="col" className="px-4 py-3">Branch</th>
                <th scope="col" className="px-4 py-3">CGPA</th>
                <th scope="col" className="px-4 py-3">SGPA Trend</th>
                <th scope="col" className="px-4 py-3">DOB / Age</th>
                <th scope="col" className="px-4 py-3">Mandal, District</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {visible.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => onSelectStudent(s)}
                  className="cursor-pointer transition hover:bg-[var(--surface-hover)]"
                >
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                      <span className="font-medium">{s.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs text-[var(--ink-muted)]">{s.id}</td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs">{s.branch ?? "—"}</td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs">{s.cgpa ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <MiniSparkline values={SEM_KEYS.map((k) => s.gpas[k] ?? null)} />
                  </td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs text-[var(--ink-muted)]">
                    {formatDobDisplay(s.dob)} ({calculateAge(s.dob) ?? "—"})
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[var(--ink-muted)]">
                    {s.mandal ?? "—"}, {s.district ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visible.length < filtered.length ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + 48)}
            className="folio-pill rounded-full px-6 py-2.5 font-mono-tech text-xs font-semibold hover:bg-[var(--surface-hover)]"
          >
            Load 48 More ({filtered.length - visible.length} remaining)
          </button>
        </div>
      ) : null}
    </div>
  );
}
