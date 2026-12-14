import { Flame, MapPin, Network, Shuffle, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { LineChartSvg } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
import { useMe } from "../hooks/useProfile";
import type { Student } from "../types/student";
import {
  analyzeConnection,
  getFaceDistanceBetweenStudents,
  getStudentVector,
  loadEncodings,
  SEM_KEYS,
  SEM_LABELS,
  type DecodedEncodings,
} from "../utils/data";

interface ConnectPageProps {
  students: Student[];
  initialStudentA: Student | null;
  initialStudentB: Student | null;
  onSelectStudent: (s: Student) => void;
}

export function ConnectPage({
  students,
  initialStudentA,
  initialStudentB,
  onSelectStudent,
}: ConnectPageProps) {
  const { me } = useMe();
  const [tab, setTab] = useState<"pair" | "clusters">("pair");
  const [idA, setIdA] = useState(initialStudentA?.id ?? me?.id ?? students[0]?.id ?? "");
  const [idB, setIdB] = useState(initialStudentB?.id ?? students[1]?.id ?? "");
  const [qA, setQA] = useState("");
  const [qB, setQB] = useState("");
  const [encIndex, setEncIndex] = useState<DecodedEncodings | null>(null);

  // Clusters Explorer
  const [clusterType, setClusterType] = useState<"classP2" | "classP1" | "school" | "mandal">("classP2");
  const [clusterVal, setClusterVal] = useState<string>("");

  useEffect(() => {
    loadEncodings().then(setEncIndex).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialStudentA) setIdA(initialStudentA.id);
    else if (me) setIdA(me.id);
    if (initialStudentB) setIdB(initialStudentB.id);
  }, [initialStudentA, initialStudentB, me]);

  const studentA = useMemo(() => students.find((s) => s.id === idA) ?? students[0], [students, idA]);
  const studentB = useMemo(() => students.find((s) => s.id === idB) ?? students[1], [students, idB]);

  const faceDist = useMemo(() => {
    if (!encIndex || !studentA || !studentB) return null;
    return getFaceDistanceBetweenStudents(encIndex, studentA.id, studentB.id);
  }, [encIndex, studentA, studentB]);

  const vecA = useMemo(
    () => (encIndex && studentA ? getStudentVector(encIndex, studentA.id) : null),
    [encIndex, studentA]
  );
  const vecB = useMemo(
    () => (encIndex && studentB ? getStudentVector(encIndex, studentB.id) : null),
    [encIndex, studentB]
  );

  const analysis = useMemo(() => {
    if (!studentA || !studentB) return null;
    return analyzeConnection(studentA, studentB, students, faceDist);
  }, [studentA, studentB, students, faceDist]);

  const clusterOptions = useMemo(() => {
    const counts = new Map<string, Student[]>();
    for (const s of students) {
      const val = s[clusterType];
      if (!val) continue;
      const arr = counts.get(val) ?? [];
      arr.push(s);
      counts.set(val, arr);
    }
    return [...counts.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [students, clusterType]);

  useEffect(() => {
    if (clusterOptions.length > 0 && !clusterOptions.some(([k]) => k === clusterVal)) {
      setClusterVal(clusterOptions[0][0]);
    }
  }, [clusterOptions, clusterVal]);

  const activeClusterMembers = useMemo(
    () => clusterOptions.find(([k]) => k === clusterVal)?.[1] ?? [],
    [clusterOptions, clusterVal]
  );

  const poolA = useMemo(() => {
    const q = qA.trim().toLowerCase();
    return q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) : students;
  }, [students, qA]);

  const poolB = useMemo(() => {
    const q = qB.trim().toLowerCase();
    return q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) : students;
  }, [students, qB]);

  const surprisePair = () => {
    const a = students[Math.floor(Math.random() * students.length)];
    const b = students[Math.floor(Math.random() * students.length)];
    if (a && b) {
      setIdA(a.id);
      setIdB(b.id);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("pair")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            tab === "pair"
              ? "bg-[var(--ink)] text-[var(--bg)]"
              : "folio-pill hover:bg-[var(--surface-hover)]"
          }`}
        >
          Two People
        </button>
        <button
          type="button"
          onClick={() => setTab("clusters")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            tab === "clusters"
              ? "bg-[var(--ink)] text-[var(--bg)]"
              : "folio-pill hover:bg-[var(--surface-hover)]"
          }`}
        >
          Sections &amp; Schools
        </button>
      </div>

      {tab === "pair" ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { label: "Student A", id: idA, setId: setIdA, q: qA, setQ: setQA, pool: poolA, stu: studentA },
              { label: "Student B", id: idB, setId: setIdB, q: qB, setQ: setQB, pool: poolB, stu: studentB },
            ].map((item) => (
              <div key={item.label} className="folio-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">{item.label}</span>
                  <button
                    type="button"
                    onClick={surprisePair}
                    className="folio-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[11px]"
                  >
                    <Shuffle className="h-3 w-3" aria-hidden="true" />
                    Surprise Pair
                  </button>
                </div>
                <input
                  type="search"
                  value={item.q}
                  onChange={(e) => item.setQ(e.target.value)}
                  placeholder={`Filter ${item.label}...`}
                  aria-label={`Filter ${item.label}`}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
                />
                <select
                  aria-label={`Select ${item.label}`}
                  value={item.id}
                  onChange={(e) => item.setId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                >
                  {item.pool.slice(0, 140).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.id} · {s.branch})
                    </option>
                  ))}
                </select>
                {item.stu ? (
                  <button
                    type="button"
                    onClick={() => onSelectStudent(item.stu)}
                    className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left hover:bg-[var(--surface-hover)]"
                  >
                    <StudentAvatar id={item.stu.id} name={item.stu.name} className="h-12 w-12 rounded-xl" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{item.stu.name}</div>
                      <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                        {item.stu.branch} · {item.stu.mandal ?? "—"}, {item.stu.district ?? "—"}
                      </div>
                    </div>
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          {analysis && studentA && studentB ? (
            <div className="space-y-6">
              {/* Telemetry Connection Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Connection Index</div>
                  <div className="mt-1 font-display text-4xl text-[var(--accent)]">{analysis.connectionScore}%</div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="inline-flex items-center gap-1 font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                    <MapPin className="h-3 w-3" aria-hidden="true" /> Hometown Gap
                  </div>
                  <div className="mt-1 font-display text-3xl">
                    {analysis.distanceKm !== null ? `${analysis.distanceKm} km` : "—"}
                  </div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Age Difference</div>
                  <div className="mt-1 font-display text-3xl">
                    {analysis.ageGapDays !== null ? `${analysis.ageGapDays}d` : "—"}
                  </div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="inline-flex items-center gap-1 font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                    <Flame className="h-3 w-3" aria-hidden="true" /> FLAMES
                  </div>
                  <div className="mt-1 font-display text-3xl">{analysis.flames.label}</div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Face Similarity</div>
                  <div className="mt-1 font-display text-3xl">
                    {analysis.faceConfidence !== null ? `${analysis.faceConfidence}%` : "—"}
                  </div>
                </div>
              </div>

              {/* Shared Threads & Mutual Bridge Peers */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="folio-card rounded-3xl p-5">
                  <h2 className="inline-flex items-center gap-2 font-display text-2xl">
                    <Network className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                    Shared Campus Threads ({analysis.sharedTraits.length})
                  </h2>
                  {analysis.sharedTraits.length === 0 ? (
                    <p className="mt-3 text-sm text-[var(--ink-muted)]">
                      No direct overlapping attributes — check their mutual bridge classmates right next door!
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {analysis.sharedTraits.map((t) => (
                        <span key={t.label} className="folio-pill rounded-2xl px-3 py-1.5 text-xs">
                          <strong className="text-[var(--accent)]">{t.label}:</strong> {t.value}
                        </span>
                      ))}
                    </div>
                  )}

                  <h3 className="mt-5 font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
                    Mutual Bridge Classmates ({analysis.mutualBridgePeers.length})
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {analysis.mutualBridgePeers.length === 0 ? (
                      <span className="text-xs text-[var(--ink-faint)]">No direct 1-hop bridge peers found.</span>
                    ) : (
                      analysis.mutualBridgePeers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectStudent(p)}
                          className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                        >
                          {p.name.split(" ").slice(0, 2).join(" ")} ({p.branch})
                        </button>
                      ))
                    )}
                  </div>
                </section>

                <section className="folio-card rounded-3xl p-5">
                  <h2 className="font-display text-2xl">Academic Curve Overlay</h2>
                  <div className="mt-3">
                    <LineChartSvg
                      labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
                      series={[
                        {
                          id: studentA.id,
                          label: studentA.name.split(" ").slice(0, 2).join(" "),
                          values: SEM_KEYS.map((k) => (studentA.gpas[k] !== undefined ? (studentA.gpas[k] as number) : null)),
                        },
                        {
                          id: studentB.id,
                          label: studentB.name.split(" ").slice(0, 2).join(" "),
                          values: SEM_KEYS.map((k) => (studentB.gpas[k] !== undefined ? (studentB.gpas[k] as number) : null)),
                        },
                      ]}
                      height={220}
                      ariaLabel="Academic SGPA comparison chart"
                    />
                  </div>
                </section>
              </div>

              {/* 128-D Face Embedding Waveform Comparator */}
              {vecA && vecB ? (
                <section className="folio-card rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl">128-D Face Geometry Waveform</h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Overlaying both 128-dimensional embedding vectors from <code className="font-mono-tech">data.pkl</code> · Euclidean dist:{" "}
                        <strong className="text-[var(--ink)]">{faceDist?.toFixed(4)}</strong>
                      </p>
                    </div>
                    <div className="flex gap-3 font-mono-tech text-[11px]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                        {studentA.name.split(" ")[0]}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-2)]" />
                        {studentB.name.split(" ")[0]}
                      </span>
                    </div>
                  </div>
                  <svg viewBox="0 0 640 130" className="mt-3 w-full select-none" role="img" aria-label="128-dimensional face embedding waveform comparison">
                    <line x1={0} x2={640} y1={65} y2={65} stroke="var(--border)" strokeDasharray="3 4" />
                    <path
                      d={vecA
                        .map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 127) * 640).toFixed(1)} ${(65 - v * 125).toFixed(1)}`)
                        .join(" ")}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.7}
                      opacity={0.9}
                    />
                    <path
                      d={vecB
                        .map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 127) * 640).toFixed(1)} ${(65 - v * 125).toFixed(1)}`)
                        .join(" ")}
                      fill="none"
                      stroke="var(--accent-2)"
                      strokeWidth={1.5}
                      opacity={0.8}
                    />
                  </svg>
                </section>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <section className="folio-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl">
              <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              Browse Cohort Clusters
            </h2>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["classP2", "PUC-2 Class"],
                  ["classP1", "PUC-1 Class"],
                  ["mandal", "Home Mandal"],
                  ["school", "High School"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setClusterType(id)}
                  className={`rounded-full px-3 py-1.5 font-mono-tech text-xs ${
                    clusterType === id
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "folio-pill hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <select
              aria-label="Select cluster group"
              value={clusterVal}
              onChange={(e) => setClusterVal(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm sm:w-96"
            >
              {clusterOptions.map(([name, list]) => (
                <option key={name} value={name}>
                  {name} ({list.length} students)
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {activeClusterMembers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-left hover:bg-[var(--surface-hover)]"
              >
                <StudentAvatar id={s.id} name={s.name} className="h-12 w-12 shrink-0 rounded-xl" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{s.name}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {s.id} · {s.branch} {s.cgpa ? `· ${s.cgpa}` : ""}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
