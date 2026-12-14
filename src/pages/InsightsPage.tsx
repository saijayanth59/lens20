import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { BarChartSvg, DonutChartSvg, LineChartSvg, type BarDatum } from "../components/Charts";
import { AdmissionsTab } from "../components/insights/AdmissionsTab";
import { DobExtras } from "../components/insights/DobExtras";
import { GradesExtras } from "../components/insights/GradesExtras";
import { PlacesExtras } from "../components/insights/PlacesExtras";
import { SchoolsBloodExtras } from "../components/insights/SchoolsBloodExtras";
import { StudentAvatar } from "../components/StudentAvatar";
import { useMe } from "../hooks/useProfile";
import type { Student } from "../types/student";
import {
  calculateAge,
  computeSemesterBands,
  getNameStats,
  parseDobParts,
  SEM_KEYS,
  SEM_LABELS,
} from "../utils/data";

interface InsightsPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function InsightsPage({ students, onSelectStudent }: InsightsPageProps) {
  const { me } = useMe();
  const [tab, setTab] = useState<"gpa" | "admissions" | "place" | "names" | "dob">("gpa");

  // Grades state
  const [compareIds, setCompareIds] = useState<string[]>(() => (me ? [me.id] : []));
  const prevMeIdRef = useRef<string | null>(me?.id ?? null);
  const [addStudentQuery, setAddStudentQuery] = useState("");
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [intervalSize, setIntervalSize] = useState<1 | 0.5>(0.5);
  const [activeCgpaBin, setActiveCgpaBin] = useState<string | null>(null);
  const [rankBranch, setRankBranch] = useState("ALL");

  // Map state
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);
  const [selectedMandal, setSelectedMandal] = useState<string | null>(null);
  const [geoZoom, setGeoZoom] = useState(1);

  // Sync only when user actively switches "Who are you?"
  useEffect(() => {
    const curMe = me?.id ?? null;
    if (curMe && curMe !== prevMeIdRef.current) {
      setCompareIds((prev) => (prev.includes(curMe) ? prev : [curMe, ...prev.slice(0, 3)]));
    }
    prevMeIdRef.current = curMe;
  }, [me]);

  // Names & blood state
  const [activeSubname, setActiveSubname] = useState<string | null>(null);
  const [activeBlood, setActiveBlood] = useState<string | null>(null);

  // Birthdays & age state
  const [dobMode, setDobMode] = useState<"Year" | "Month" | "Day" | "WeekDay" | "Year-Month">("Month");
  const [activeDobBucket, setActiveDobBucket] = useState<string | null>(null);
  const [activeAgeSlice, setActiveAgeSlice] = useState<string | null>(null);

  // Derived: Grades
  const allBranches = useMemo(
    () =>
      [...new Set(students.map((s) => s.branch).filter((b): b is string => Boolean(b && b !== "GONE")))].sort(),
    [students]
  );

  const cohortBands = useMemo(() => computeSemesterBands(students), [students]);
  const cohortAvgSeries = useMemo(() => cohortBands.map((b) => b.mean || null), [cohortBands]);

  const studentCandidates = useMemo(() => {
    const q = addStudentQuery.trim().toLowerCase();
    if (!q) return [];
    return students
      .filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
      .slice(0, 6);
  }, [addStudentQuery, students]);

  const compareSeries = useMemo(() => {
    const base = [{ id: "cohort-avg", label: "Batch Average", values: cohortAvgSeries, dashed: true }];
    for (const id of compareIds) {
      const s = students.find((x) => x.id === id);
      if (s) {
        base.push({
          id: s.id,
          label: `${s.name.split(" ").slice(0, 2).join(" ")} (${s.id})`,
          values: SEM_KEYS.map((k) => {
            const v = s.gpas[k];
            return v !== undefined && v > 0 ? v : null;
          }),
          dashed: false,
        });
      }
    }
    return base;
  }, [compareIds, students, cohortAvgSeries]);

  const cgpaHistogram = useMemo(() => {
    const pool = selectedBranches.length
      ? students.filter((s) => s.branch && selectedBranches.includes(s.branch))
      : students;
    const bins: { label: string; min: number; max: number; list: Student[] }[] = [];
    for (let v = 4; v < 10; v += intervalSize) {
      bins.push({
        label: `${v}-${v + intervalSize}`,
        min: v,
        max: v + intervalSize,
        list: [],
      });
    }
    for (const s of pool) {
      if (s.cgpa === null) continue;
      for (const b of bins) {
        if (s.cgpa >= b.min && (b.max === 10 ? s.cgpa <= b.max : s.cgpa < b.max)) {
          b.list.push(s);
          break;
        }
      }
    }
    return bins;
  }, [students, selectedBranches, intervalSize]);

  const topRankers = useMemo(() => {
    return students
      .filter((s) => s.cgpa !== null && (rankBranch === "ALL" || s.branch === rankBranch))
      .sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0) || a.id.localeCompare(b.id))
      .slice(0, 12);
  }, [students, rankBranch]);

  const mostImproved = useMemo(() => {
    return students
      .filter((s) => (s.gpas.e1s1 ?? 0) > 0 && (s.gpas.e4s1 ?? 0) > 0)
      .map((s) => ({
        s,
        delta: Math.round(((s.gpas.e4s1 as number) - (s.gpas.e1s1 as number)) * 100) / 100,
      }))
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 6);
  }, [students]);

  // Derived: Places
  const districtStats = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.district) continue;
      const arr = map.get(s.district) ?? [];
      arr.push(s);
      map.set(s.district, arr);
    }
    return [...map.entries()]
      .map(([district, list]) => {
        const pts = list.filter((s) => s.lat !== null && s.lng !== null);
        const avgLat = pts.reduce((a, b) => a + (b.lat ?? 0), 0) / Math.max(1, pts.length);
        const avgLng = pts.reduce((a, b) => a + (b.lng ?? 0), 0) / Math.max(1, pts.length);
        const boys = list.filter((s) => s.gender === "MALE").length;
        return { district, list, count: list.length, avgLat, avgLng, boys, girls: list.length - boys };
      })
      .sort((a, b) => b.count - a.count);
  }, [students]);

  const districtMandals = useMemo(() => {
    if (!selectedDistrict) return [];
    const list = students.filter((s) => s.district === selectedDistrict);
    const map = new Map<string, Student[]>();
    for (const s of list) {
      const m = s.mandal ?? "Unknown";
      const arr = map.get(m) ?? [];
      arr.push(s);
      map.set(m, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [students, selectedDistrict]);

  // Derived: Names & Blood
  const nameStats = useMemo(() => getNameStats(students), [students]);
  const longestNameStudent = useMemo(
    () => (students.length ? students.reduce((best, s) => (s.name.length > best.name.length ? s : best), students[0]) : null),
    [students]
  );
  const shortestNameStudent = useMemo(
    () => (students.length ? students.reduce((best, s) => (s.name.length < best.name.length ? s : best), students[0]) : null),
    [students]
  );
  const subnameStudents = useMemo(() => {
    if (!activeSubname) return [];
    return students.filter((s) => s.name.split(/\s+/).slice(1).includes(activeSubname));
  }, [students, activeSubname]);

  const bloodCounts = useMemo(() => {
    const m = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.bloodGroupClean) continue;
      const arr = m.get(s.bloodGroupClean) ?? [];
      arr.push(s);
      m.set(s.bloodGroupClean, arr);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [students]);

  // Derived: Birthdays & Age
  const oldestStudent = useMemo(() => {
    const list = students.filter((s) => s.dob);
    return list.length ? list.reduce((best, s) => ((s.dob ?? "") < (best.dob ?? "") ? s : best), list[0]) : null;
  }, [students]);
  const youngestStudent = useMemo(() => {
    const list = students.filter((s) => s.dob);
    return list.length ? list.reduce((best, s) => ((s.dob ?? "") > (best.dob ?? "") ? s : best), list[0]) : null;
  }, [students]);

  const dobBuckets = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      const p = parseDobParts(s.dob);
      if (!p) continue;
      let key = "";
      if (dobMode === "Year") key = String(p.year);
      else if (dobMode === "Month") key = MONTH_ABBR[p.month - 1];
      else if (dobMode === "Day") key = String(p.day).padStart(2, "0");
      else if (dobMode === "WeekDay") {
        const dt = new Date(p.year, p.month - 1, p.day);
        key = WEEKDAYS[dt.getDay()];
      } else {
        key = `${p.year}-${MONTH_ABBR[p.month - 1]}`;
      }
      const arr = map.get(key) ?? [];
      arr.push(s);
      map.set(key, arr);
    }
    const keys = [...map.keys()];
    if (dobMode === "Month") keys.sort((a, b) => MONTH_ABBR.indexOf(a) - MONTH_ABBR.indexOf(b));
    else if (dobMode === "WeekDay") keys.sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b));
    else keys.sort();
    return keys.map((k) => ({ label: k, value: map.get(k)?.length ?? 0, list: map.get(k) ?? [] }));
  }, [students, dobMode]);

  const ageDistribution = useMemo(() => {
    const m = new Map<string, Student[]>();
    for (const s of students) {
      const age = calculateAge(s.dob);
      if (age === null) continue;
      const k = `${age} yrs`;
      const arr = m.get(k) ?? [];
      arr.push(s);
      m.set(k, arr);
    }
    return [...m.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, list]) => ({ label, value: list.length, list }));
  }, [students]);

  const mapProjection = (lat: number, lng: number) => {
    const minLat = 12.6, maxLat = 18.7;
    const minLng = 77.2, maxLng = 84.3;
    const x = ((lng - minLng) / (maxLng - minLng)) * 580 + 30;
    const y = (1 - (lat - minLat) / (maxLat - minLat)) * 380 + 20;
    return { x, y };
  };

  // Micro-spread individual students gently around district hub by mandal hash so all 300 don't stack on one pixel
  const jitteredDots = useMemo(() => {
    return students
      .map((s) => {
        if (s.lat === null || s.lng === null) return null;
        const base = mapProjection(s.lat, s.lng);
        const h1 = hashStr(s.mandal ?? s.id);
        const h2 = hashStr(s.id);
        const angle = ((h1 % 360) * Math.PI) / 180;
        const spread = 4 + (h2 % 18);
        return {
          s,
          x: base.x + Math.cos(angle) * spread,
          y: base.y + Math.sin(angle) * spread,
        };
      })
      .filter((x): x is { s: Student; x: number; y: number } => x !== null);
  }, [students]);

  const placedMapLabels = useMemo(() => {
    const circles = districtStats.map((d) => {
      const { x, y } = mapProjection(d.avgLat, d.avgLng);
      const r = Math.max(7, Math.min(22, Math.sqrt(d.count) * 1.4));
      return { d, x, y, r };
    });
    const placed: { district: string; lx: number; ly: number; anchor: "middle" | "start" | "end" }[] = [];
    const boxes: { x1: number; y1: number; x2: number; y2: number }[] = [];

    for (const c of circles) {
      const w = c.d.district.length * 5.6 + 8;
      const h = 12;
      const candidates: { lx: number; ly: number; anchor: "middle" | "start" | "end"; x1: number; y1: number }[] = [
        { lx: c.x, ly: c.y - c.r - 5, anchor: "middle", x1: c.x - w / 2, y1: c.y - c.r - 5 - h },
        { lx: c.x, ly: c.y + c.r + 12, anchor: "middle", x1: c.x - w / 2, y1: c.y + c.r + 12 - h },
        { lx: c.x + c.r + 5, ly: c.y + 3, anchor: "start", x1: c.x + c.r + 5, y1: c.y + 3 - h },
        { lx: c.x - c.r - 5, ly: c.y + 3, anchor: "end", x1: c.x - c.r - 5 - w, y1: c.y + 3 - h },
      ];
      for (const cand of candidates) {
        const box = { x1: cand.x1, y1: cand.y1, x2: cand.x1 + w, y2: cand.y1 + h };
        if (box.x1 < 18 || box.x2 > 626 || box.y1 < 10 || box.y2 > 402) continue;
        const hitsCircle = circles.some((other) => {
          if (other.d.district === c.d.district) return false;
          const cx = Math.max(box.x1, Math.min(other.x, box.x2));
          const cy = Math.max(box.y1, Math.min(other.y, box.y2));
          return Math.hypot(other.x - cx, other.y - cy) < other.r + 3;
        });
        const hitsBox = boxes.some(
          (b) => !(box.x2 + 4 < b.x1 || box.x1 - 4 > b.x2 || box.y2 + 2 < b.y1 || box.y1 - 2 > b.y2)
        );
        if (!hitsCircle && !hitsBox) {
          boxes.push(box);
          placed.push({ district: c.d.district, lx: cand.lx, ly: cand.ly, anchor: cand.anchor });
          break;
        }
      }
    }
    return new Map(placed.map((p) => [p.district, p]));
  }, [districtStats]);

  const tabs = [
    ["gpa", "Grades"],
    ["admissions", "Admissions"],
    ["place", "Places & Exams"],
    ["names", "Schools & Blood"],
    ["dob", "Birthdays & Age"],
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Insights</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Grades, entry serial numbers, hometowns, schools, blood donors, and birthdays across {students.length} students.
        </p>
      </div>

      {/* Single-Row Accessible Tablist */}
      <div
        role="tablist"
        aria-label="Insights sections"
        className="flex flex-nowrap gap-2 overflow-x-auto pb-1"
      >
        {tabs.map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={(e) => {
                setTab(id);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              className={`relative isolate shrink-0 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "border border-[var(--ink)] text-[var(--accent-contrast)]"
                  : "folio-pill hover:bg-[var(--surface-hover)]"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="insights-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                />
              ) : null}
              {label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {tab === "gpa" ? (
            <div className="space-y-6">
              {/* Multi-student Grade Comparator */}
              <section className="folio-card rounded-3xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl">Compare semester grades</h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Overlay up to 4 people against the batch average and middle half (25%–75%).
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <label htmlFor="gpa-add" className="sr-only">Add classmate to grade chart</label>
                    <input
                      id="gpa-add"
                      type="search"
                      value={addStudentQuery}
                      onChange={(e) => setAddStudentQuery(e.target.value)}
                      placeholder="Add name or R20 ID..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    />
                    {studentCandidates.length > 0 ? (
                      <div className="folio-card absolute z-20 mt-1 w-full overflow-hidden rounded-xl">
                        {studentCandidates.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setCompareIds((prev) =>
                                prev.includes(s.id) ? prev : [...prev.slice(-3), s.id]
                              );
                              setAddStudentQuery("");
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--surface-hover)]"
                          >
                            <span className="truncate">{s.name}</span>
                            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{s.id}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {compareIds.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {compareIds.map((id) => {
                      const s = students.find((x) => x.id === id);
                      if (!s) return null;
                      return (
                        <span key={id} className="folio-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs">
                          <button type="button" onClick={() => onSelectStudent(s)} className="hover:underline">
                            {s.name.split(" ").slice(0, 2).join(" ")} ({s.cgpa ?? "—"})
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompareIds((prev) => prev.filter((x) => x !== id))}
                            aria-label={`Remove ${s.name}`}
                            className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                <div className="mt-4">
                  <LineChartSvg
                    labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
                    band={{
                      low: cohortBands.map((b) => b.p25 || null),
                      high: cohortBands.map((b) => b.p75 || null),
                      label: "Middle half (25%–75%)",
                    }}
                    series={compareSeries}
                    height={250}
                    ariaLabel="Multi-student semester grade chart"
                  />
                </div>
              </section>

              <GradesExtras students={students} onSelectStudent={onSelectStudent} />

              {/* CGPA Spread */}
              <section className="folio-card scroll-reveal rounded-3xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl">How final CGPA spreads out</h2>
                    <p className="text-xs text-[var(--ink-muted)]">Click any bar to see everyone in that range.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIntervalSize((s) => (s === 0.5 ? 1 : 0.5))}
                    className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                  >
                    Step: {intervalSize}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {allBranches.map((b) => {
                    const active = selectedBranches.includes(b);
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setSelectedBranches((prev) =>
                            prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
                          );
                          setActiveCgpaBin(null);
                        }}
                        className={`rounded-full px-3 py-1 font-mono-tech text-xs transition ${
                          active
                            ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                            : "folio-pill hover:bg-[var(--surface-hover)]"
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4">
                  <BarChartSvg
                    data={cgpaHistogram.map((b) => ({ label: b.label, value: b.list.length }))}
                    activeLabel={activeCgpaBin}
                    onSelectBar={(d) => setActiveCgpaBin((p) => (p === d.label ? null : d.label))}
                    ariaLabel="CGPA spread chart"
                  />
                </div>

                {activeCgpaBin ? (
                  <div className="mt-4 border-t border-[var(--border)] pt-4">
                    <div className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                      Students in {activeCgpaBin}:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(cgpaHistogram.find((b) => b.label === activeCgpaBin)?.list ?? [])
                        .slice(0, 36)
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onSelectStudent(s)}
                            className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                          >
                            {s.name.split(" ").slice(0, 2).join(" ")} ({s.cgpa})
                          </button>
                        ))}
                    </div>
                  </div>
                ) : null}
              </section>

              {/* Top Grades & Biggest Comebacks */}
              <div className="scroll-reveal grid gap-6 lg:grid-cols-2">
                <section className="folio-card rounded-3xl p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl">
                      {rankBranch === "ALL" ? "Top CGPA overall" : `Top CGPA in ${rankBranch}`}
                    </h2>
                    <select
                      aria-label="Filter top grades by branch"
                      value={rankBranch}
                      onChange={(e) => setRankBranch(e.target.value)}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs"
                    >
                      <option value="ALL">All Branches</option>
                      {allBranches.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <ul className="space-y-2">
                    {topRankers.map((s, idx) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => onSelectStudent(s)}
                          className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left transition hover:bg-[var(--surface-hover)]"
                        >
                          <span className="w-7 font-mono-tech text-xs text-[var(--ink-muted)]">
                            #{rankBranch === "ALL" ? s.overallRank ?? idx + 1 : s.rank ?? idx + 1}
                          </span>
                          <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{s.name}</div>
                            <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                              {s.id} · {s.branch} {rankBranch === "ALL" && s.rank ? `· #${s.rank} in branch` : ""}
                            </div>
                          </div>
                          <span className="font-mono-tech text-sm font-semibold text-[var(--accent)]">
                            {s.cgpa?.toFixed(2)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="folio-card rounded-3xl p-5">
                  <h2 className="mb-3 font-display text-2xl">Biggest comebacks (E1S1 → E4S1)</h2>
                  <ul className="space-y-2">
                    {mostImproved.map(({ s, delta }) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => onSelectStudent(s)}
                          className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left transition hover:bg-[var(--surface-hover)]"
                        >
                          <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{s.name}</div>
                            <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                              {s.gpas.e1s1} → {s.gpas.e4s1} · {s.branch}
                            </div>
                          </div>
                          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-mono-tech text-xs font-semibold text-[var(--accent)]">
                            +{delta.toFixed(2)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          ) : tab === "admissions" ? (
            <AdmissionsTab students={students} onSelectStudent={onSelectStudent} />
          ) : tab === "place" ? (
            <div className="space-y-6">
              <section className="folio-card rounded-3xl p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl">Hometown map</h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      17 districts and 230 mandals. Click any circle to see its towns and students.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGeoZoom((z) => Math.max(1, Math.round((z - 0.35) * 100) / 100))}
                      className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
                    >
                      −
                    </button>
                    <span className="font-mono-tech text-xs text-[var(--ink-muted)]">{geoZoom.toFixed(1)}x</span>
                    <button
                      type="button"
                      onClick={() => setGeoZoom((z) => Math.min(2.4, Math.round((z + 0.35) * 100) / 100))}
                      className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
                  <div className="overflow-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2">
                    <svg
                      viewBox="0 0 640 420"
                      className="w-full select-none"
                      style={{ transform: `scale(${geoZoom})`, transformOrigin: "center" }}
                      role="img"
                      aria-label="Hometown map of R20 students"
                    >
                      {[13, 14, 15, 16, 17, 18].map((lat) => {
                        const { y } = mapProjection(lat, 80);
                        return (
                          <g key={lat}>
                            <line x1={20} x2={620} y1={y} y2={y} stroke="var(--border)" strokeDasharray="2 4" />
                            <text x={8} y={y + 3} fontSize={9} fontFamily="var(--font-mono)" fill="var(--ink-faint)">
                              {lat}°N
                            </text>
                          </g>
                        );
                      })}
                      {[78, 79, 80, 81, 82, 83].map((lng) => {
                        const { x } = mapProjection(15, lng);
                        return (
                          <g key={lng}>
                            <line x1={x} x2={x} y1={14} y2={404} stroke="var(--border)" strokeDasharray="2 4" />
                            <text x={x} y={415} textAnchor="middle" fontSize={9} fontFamily="var(--font-mono)" fill="var(--ink-faint)">
                              {lng}°E
                            </text>
                          </g>
                        );
                      })}

                      {(() => {
                        const originDist = me?.district ?? selectedDistrict ?? districtStats[0]?.district;
                        const orig = districtStats.find((d) => d.district === originDist);
                        if (!orig) return null;
                        const oPt = mapProjection(orig.avgLat, orig.avgLng);
                        return districtStats.map((d) => {
                          if (d.district === orig.district) return null;
                          const tPt = mapProjection(d.avgLat, d.avgLng);
                          const mx = (oPt.x + tPt.x) / 2;
                          const my = (oPt.y + tPt.y) / 2 - Math.hypot(tPt.x - oPt.x, tPt.y - oPt.y) * 0.16;
                          return (
                            <path
                              key={`arc-${d.district}`}
                              d={`M ${oPt.x} ${oPt.y} Q ${mx} ${my} ${tPt.x} ${tPt.y}`}
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth={hoveredDistrict === d.district ? 1.8 : 0.8}
                              strokeDasharray="3 3"
                              opacity={hoveredDistrict === d.district ? 0.85 : 0.22}
                            />
                          );
                        });
                      })()}

                      {jitteredDots.map(({ s, x, y }) => {
                        const dimmed = selectedDistrict && s.district !== selectedDistrict;
                        return (
                          <circle
                            key={s.id}
                            cx={x}
                            cy={y}
                            r={selectedDistrict === s.district ? 2.4 : 1.7}
                            fill="var(--accent)"
                            opacity={dimmed ? 0.12 : 0.42}
                          />
                        );
                      })}

                      {districtStats.map((d) => {
                        const { x, y } = mapProjection(d.avgLat, d.avgLng);
                        const r = Math.max(7, Math.min(22, Math.sqrt(d.count) * 1.4));
                        const active = selectedDistrict === d.district;
                        const hovered = hoveredDistrict === d.district;
                        const labelPos = placedMapLabels.get(d.district);
                        return (
                          <g
                            key={d.district}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredDistrict(d.district)}
                            onMouseLeave={() => setHoveredDistrict(null)}
                            onClick={() => {
                              setSelectedDistrict((p) => (p === d.district ? null : d.district));
                              setSelectedMandal(null);
                            }}
                          >
                            <circle
                              cx={x}
                              cy={y}
                              r={r}
                              fill={active || hovered ? "var(--accent)" : "var(--surface)"}
                              fillOpacity={active || hovered ? 0.92 : 0.88}
                              stroke="var(--ink)"
                              strokeWidth={active || hovered ? 2 : 1.2}
                            />
                            <text
                              x={x}
                              y={y + 3}
                              textAnchor="middle"
                              fontSize={9}
                              fontWeight={700}
                              fontFamily="var(--font-mono)"
                              fill={active || hovered ? "var(--accent-contrast)" : "var(--ink)"}
                            >
                              {d.count}
                            </text>
                            {labelPos && !hovered && !active ? (
                              <text
                                x={labelPos.lx}
                                y={labelPos.ly}
                                textAnchor={labelPos.anchor}
                                fontSize={8.5}
                                fontFamily="var(--font-mono)"
                                fill="var(--ink)"
                              >
                                {d.district}
                              </text>
                            ) : null}
                          </g>
                        );
                      })}

                      {(() => {
                        const focusName = hoveredDistrict ?? selectedDistrict;
                        const d = districtStats.find((x) => x.district === focusName);
                        if (!d) return null;
                        const { x, y } = mapProjection(d.avgLat, d.avgLng);
                        const r = Math.max(7, Math.min(22, Math.sqrt(d.count) * 1.4));
                        const label = `${d.district} (${d.count})`;
                        const pillW = label.length * 6.4 + 16;
                        const px = Math.max(12, Math.min(628 - pillW, x - pillW / 2));
                        const py = y - r - 26 < 6 ? y + r + 6 : y - r - 26;
                        return (
                          <g pointerEvents="none">
                            <rect x={px} y={py} width={pillW} height={20} rx={10} fill="var(--ink)" />
                            <text
                              x={px + pillW / 2}
                              y={py + 13}
                              textAnchor="middle"
                              fontSize={9.5}
                              fontWeight={700}
                              fontFamily="var(--font-mono)"
                              fill="var(--bg)"
                            >
                              {label}
                            </text>
                          </g>
                        );
                      })()}
                    </svg>
                  </div>

                  <div className="panel-scroll max-h-[420px] space-y-2 pr-1">
                    {districtStats.map((d) => (
                      <button
                        key={d.district}
                        type="button"
                        onClick={() => {
                          setSelectedDistrict((p) => (p === d.district ? null : d.district));
                          setSelectedMandal(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition ${
                          selectedDistrict === d.district
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                            : "border-[var(--border)] bg-[var(--bg-elevated)] hover:bg-[var(--surface-hover)]"
                        }`}
                      >
                        <div>
                          <div className="font-medium">{d.district}</div>
                          <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                            {d.boys} M · {d.girls} F
                          </div>
                        </div>
                        <span className="font-display text-2xl">{d.count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedDistrict ? (
                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <h3 className="font-display text-2xl">
                      {selectedDistrict} mandals ({districtMandals.length})
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {districtMandals.map(([m, list]) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSelectedMandal((p) => (p === m ? null : m))}
                          className={`rounded-full px-3 py-1 font-mono-tech text-xs transition ${
                            selectedMandal === m
                              ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                              : "folio-pill hover:bg-[var(--surface-hover)]"
                          }`}
                        >
                          {m} ({list.length})
                        </button>
                      ))}
                    </div>
                    {selectedMandal ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {(districtMandals.find(([m]) => m === selectedMandal)?.[1] ?? []).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onSelectStudent(s)}
                            className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                          >
                            {s.name} ({s.branch})
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>

              <PlacesExtras students={students} onSelectStudent={onSelectStudent} />
            </div>
          ) : tab === "names" ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {longestNameStudent ? (
                  <button
                    type="button"
                    onClick={() => onSelectStudent(longestNameStudent)}
                    className="folio-card rounded-3xl p-5 text-left hover:border-[var(--border-strong)]"
                  >
                    <div className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">Longest Name</div>
                    <div className="mt-1 font-display text-2xl">{longestNameStudent.name}</div>
                    <div className="mt-1 font-mono-tech text-xs text-[var(--accent)]">
                      {longestNameStudent.name.length} letters · {longestNameStudent.id}
                    </div>
                  </button>
                ) : null}
                {shortestNameStudent ? (
                  <button
                    type="button"
                    onClick={() => onSelectStudent(shortestNameStudent)}
                    className="folio-card rounded-3xl p-5 text-left hover:border-[var(--border-strong)]"
                  >
                    <div className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">Shortest Name</div>
                    <div className="mt-1 font-display text-2xl">{shortestNameStudent.name}</div>
                    <div className="mt-1 font-mono-tech text-xs text-[var(--accent)]">
                      {shortestNameStudent.name.length} letters · {shortestNameStudent.id}
                    </div>
                  </button>
                ) : null}
              </div>

              <SchoolsBloodExtras students={students} onSelectStudent={onSelectStudent} />

              <section className="folio-card scroll-reveal rounded-3xl p-5">
                <h2 className="font-display text-2xl">Most common second names</h2>
                <div className="mt-3">
                  <BarChartSvg
                    data={nameStats.subnames.slice(0, 20).map((x) => ({ label: x.name, value: x.count }))}
                    activeLabel={activeSubname}
                    onSelectBar={(d) => setActiveSubname((p) => (p === d.label ? null : d.label))}
                    ariaLabel="Top 20 second names"
                  />
                </div>
                {activeSubname ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                    {subnameStudents.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {s.name} ({s.branch})
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>

              <section className="folio-card rounded-3xl p-5">
                <h2 className="font-display text-2xl">Letters A to Z</h2>
                <div className="mt-3">
                  <BarChartSvg
                    data={nameStats.chars.map((x) => ({ label: x.char, value: x.count }))}
                    ariaLabel="A to Z letter counts across names"
                  />
                </div>
              </section>

              <section className="folio-card rounded-3xl p-5">
                <h2 className="font-display text-2xl">Blood groups</h2>
                <p className="text-xs text-[var(--ink-muted)]">Click a blood group to see who has it.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {bloodCounts.map(([bg, list]) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setActiveBlood((p) => (p === bg ? null : bg))}
                      className={`rounded-full px-3.5 py-1.5 font-mono-tech text-xs transition ${
                        activeBlood === bg
                          ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                          : "folio-pill hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      {bg} · {list.length}
                    </button>
                  ))}
                </div>
                {activeBlood ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                    {(bloodCounts.find(([b]) => b === activeBlood)?.[1] ?? []).map((s) => (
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
              </section>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {oldestStudent ? (
                  <button
                    type="button"
                    onClick={() => onSelectStudent(oldestStudent)}
                    className="folio-card rounded-3xl p-5 text-left hover:border-[var(--border-strong)]"
                  >
                    <div className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">Oldest in Batch</div>
                    <div className="mt-1 font-display text-2xl">{oldestStudent.name}</div>
                    <div className="mt-1 font-mono-tech text-xs text-[var(--accent)]">
                      {oldestStudent.dob} ({calculateAge(oldestStudent.dob)} yrs)
                    </div>
                  </button>
                ) : null}
                {youngestStudent ? (
                  <button
                    type="button"
                    onClick={() => onSelectStudent(youngestStudent)}
                    className="folio-card rounded-3xl p-5 text-left hover:border-[var(--border-strong)]"
                  >
                    <div className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">Youngest in Batch</div>
                    <div className="mt-1 font-display text-2xl">{youngestStudent.name}</div>
                    <div className="mt-1 font-mono-tech text-xs text-[var(--accent)]">
                      {youngestStudent.dob} ({calculateAge(youngestStudent.dob)} yrs)
                    </div>
                  </button>
                ) : null}
              </div>

              <DobExtras students={students} onSelectStudent={onSelectStudent} />

              <section className="folio-card rounded-3xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl">When everyone was born</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(["Year", "Month", "Day", "WeekDay", "Year-Month"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setDobMode(m);
                          setActiveDobBucket(null);
                        }}
                        className={`rounded-full px-3 py-1 font-mono-tech text-xs ${
                          dobMode === m
                            ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                            : "folio-pill hover:bg-[var(--surface-hover)]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <BarChartSvg
                  data={dobBuckets.map((b) => ({ label: b.label, value: b.value }))}
                  activeLabel={activeDobBucket}
                  onSelectBar={(d: BarDatum) => setActiveDobBucket((p) => (p === d.label ? null : d.label))}
                  ariaLabel={`Birthdays by ${dobMode}`}
                />
                {activeDobBucket ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                    {(dobBuckets.find((b) => b.label === activeDobBucket)?.list ?? []).slice(0, 32).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {s.name.split(" ").slice(0, 2).join(" ")} ({s.dob})
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>

              <section className="folio-card scroll-reveal rounded-3xl p-5">
                <h2 className="mb-4 font-display text-2xl">Ages today</h2>
                <DonutChartSvg
                  data={ageDistribution.map((x) => ({ label: x.label, value: x.value }))}
                  activeLabel={activeAgeSlice}
                  onSelect={(d) => setActiveAgeSlice((p) => (p === d.label ? null : d.label))}
                  centerTitle="Total"
                  centerValue={String(students.length)}
                  ariaLabel="Batch age spread"
                />
                {activeAgeSlice ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                    {(ageDistribution.find((x) => x.label === activeAgeSlice)?.list ?? []).slice(0, 32).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {s.name.split(" ").slice(0, 2).join(" ")} ({s.dob})
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
