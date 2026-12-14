import { useEffect, useMemo, useState } from "react";
import { LineChartSvg } from "../components/Charts";
import { StudentAvatar } from "../components/StudentAvatar";
import { useMe } from "../hooks/useProfile";
import type { Student, TwinsData } from "../types/student";
import { findConnectionChain, getAb1Floor } from "../utils/connections";
import {
  analyzeConnection,
  getFaceDistanceBetweenStudents,
  getStudentVector,
  loadEncodings,
  loadTwins,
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
  const [twins, setTwins] = useState<TwinsData | null>(null);

  // Classrooms & Reunion state
  const [reunionId, setReunionId] = useState<string>(me?.id ?? students[0]?.id ?? "");
  const [clusterType, setClusterType] = useState<
    "classP2" | "classP1" | "school" | "schoolGroup" | "mandal" | "pinCode"
  >("classP2");
  const [clusterVal, setClusterVal] = useState<string>("");

  useEffect(() => {
    loadEncodings().then(setEncIndex).catch(() => {});
    loadTwins().then(setTwins).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialStudentA) setIdA(initialStudentA.id);
    else if (me) setIdA(me.id);
    if (initialStudentB) setIdB(initialStudentB.id);
    if (me) setReunionId(me.id);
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

  const chain = useMemo(() => {
    if (!studentA || !studentB) return null;
    return findConnectionChain(studentA.id, studentB.id, students, twins);
  }, [studentA, studentB, students, twins]);

  const reunionStudent = useMemo(
    () => students.find((s) => s.id === reunionId) ?? students[0],
    [students, reunionId]
  );

  const reunionData = useMemo(() => {
    if (!reunionStudent) return null;
    const p1Peers = students.filter(
      (s) => s.id !== reunionStudent.id && reunionStudent.classP1 && s.classP1 === reunionStudent.classP1
    );
    const p2Peers = students.filter(
      (s) => s.id !== reunionStudent.id && reunionStudent.classP2 && s.classP2 === reunionStudent.classP2
    );
    const stayedTogether = p1Peers.filter((s) => s.classP2 && s.classP2 === reunionStudent.classP2);
    const p2BranchBreakdown = new Map<string, number>();
    for (const p of p2Peers) {
      if (p.branch) p2BranchBreakdown.set(p.branch, (p2BranchBreakdown.get(p.branch) ?? 0) + 1);
    }
    return {
      p1Peers,
      p2Peers,
      stayedTogether,
      p2Branches: [...p2BranchBreakdown.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [students, reunionStudent]);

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

  const pickRandomFor = (setter: (id: string) => void, excludeId?: string) => {
    const pool = students.filter((s) => s.id !== excludeId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) setter(pick.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Connection tools" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pair"}
            onClick={() => setTab("pair")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === "pair"
                ? "border border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            Two People
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "clusters"}
            onClick={() => setTab("clusters")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === "clusters"
                ? "border border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            Classrooms &amp; Schools
          </button>
        </div>

        {tab === "pair" ? (
          <button
            type="button"
            onClick={() => {
              const a = students[Math.floor(Math.random() * students.length)];
              const b = students[Math.floor(Math.random() * students.length)];
              if (a && b && a.id !== b.id) {
                setIdA(a.id);
                setIdB(b.id);
              }
            }}
            className="folio-pill rounded-full px-3.5 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
          >
            Random Pair
          </button>
        ) : null}
      </div>

      {tab === "pair" ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { label: "First Person", id: idA, setId: setIdA, otherId: idB, q: qA, setQ: setQA, pool: poolA, stu: studentA },
              { label: "Second Person", id: idB, setId: setIdB, otherId: idA, q: qB, setQ: setQB, pool: poolB, stu: studentB },
            ].map((item) => (
              <div key={item.label} className="folio-card rounded-3xl p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => pickRandomFor(item.setId, item.otherId)}
                    className="folio-pill rounded-full px-2.5 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
                  >
                    Random
                  </button>
                </div>
                <input
                  type="search"
                  value={item.q}
                  onChange={(e) => item.setQ(e.target.value)}
                  placeholder="Filter by name or ID..."
                  aria-label={`Filter ${item.label}`}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
                />
                <select
                  aria-label={`Select ${item.label}`}
                  value={item.id}
                  onChange={(e) => item.setId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                >
                  {item.pool.map((s) => (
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
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Overlap</div>
                  <div className="mt-1 font-display text-4xl text-[var(--accent)]">{analysis.connectionScore}%</div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Home Distance</div>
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
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">FLAMES</div>
                  <div className="mt-1 font-display text-3xl">{analysis.flames.label}</div>
                </div>
                <div className="folio-card rounded-2xl p-4">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Face Match</div>
                  <div className="mt-1 font-display text-3xl">
                    {analysis.faceConfidence !== null ? `${analysis.faceConfidence}%` : "—"}
                  </div>
                </div>
              </div>

              {/* Shortest Real-Life Chain */}
              {chain && chain.length >= 2 ? (
                <section className="folio-card rounded-3xl p-5">
                  <h2 className="font-display text-2xl">
                    How they connect ({chain.length - 1} {chain.length - 1 === 1 ? "step" : "steps"})
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Shortest chain through shared rooms, schools, towns, birthdays, or close lookalikes.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {chain.map((step) => (
                      <div key={step.student.id} className="flex flex-wrap items-center gap-2">
                        {step.viaReason ? (
                          <span className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[10px] text-[var(--accent)]">
                            {step.viaReason} →
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onSelectStudent(step.student)}
                          className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left hover:bg-[var(--surface-hover)]"
                        >
                          <StudentAvatar id={step.student.id} name={step.student.name} className="h-8 w-8 rounded-lg" />
                          <span className="text-xs font-semibold">
                            {step.student.name.split(" ").slice(0, 2).join(" ")}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="folio-card rounded-3xl p-5">
                  <h2 className="font-display text-2xl">What they have in common ({analysis.sharedTraits.length})</h2>
                  {analysis.sharedTraits.length === 0 ? (
                    <p className="mt-3 text-sm text-[var(--ink-muted)]">
                      No direct match in rooms, branch, school, or hometown — see friends who know both below.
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
                    Friends connecting both ({analysis.mutualBridgePeers.length})
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {analysis.mutualBridgePeers.length === 0 ? (
                      <span className="text-xs text-[var(--ink-faint)]">None found in the same rooms or mandals.</span>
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
                  <h2 className="font-display text-2xl">Grades side by side</h2>
                  <div className="mt-3">
                    <LineChartSvg
                      labels={SEM_KEYS.map((k) => SEM_LABELS[k])}
                      series={[
                        {
                          id: studentA.id,
                          label: studentA.name.split(" ").slice(0, 2).join(" "),
                          values: SEM_KEYS.map((k) => (studentA.gpas[k] && studentA.gpas[k]! > 0 ? studentA.gpas[k]! : null)),
                        },
                        {
                          id: studentB.id,
                          label: studentB.name.split(" ").slice(0, 2).join(" "),
                          values: SEM_KEYS.map((k) => (studentB.gpas[k] && studentB.gpas[k]! > 0 ? studentB.gpas[k]! : null)),
                        },
                      ]}
                      height={220}
                      ariaLabel="Grade comparison chart"
                    />
                  </div>
                </section>
              </div>

              {vecA && vecB ? (
                <section className="folio-card rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl">Face shape comparison</h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Closer lines mean similar facial features · Distance: <strong className="text-[var(--ink)]">{faceDist?.toFixed(3)}</strong>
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
                  <svg viewBox="0 0 640 130" className="mt-3 w-full select-none" role="img" aria-label="Face comparison wave">
                    <line x1={0} x2={640} y1={65} y2={65} stroke="var(--border)" strokeDasharray="3 4" />
                    <path
                      d={vecA.map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 127) * 640).toFixed(1)} ${(65 - v * 125).toFixed(1)}`).join(" ")}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.7}
                      opacity={0.9}
                    />
                    <path
                      d={vecB.map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 127) * 640).toFixed(1)} ${(65 - v * 125).toFixed(1)}`).join(" ")}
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
        <div className="space-y-6">
          {/* Reunion Locator (P1 -> P2 AB1 Floor -> Engineering Branches) */}
          {reunionStudent && reunionData ? (
            <section className="folio-card rounded-3xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">Classroom reunion</h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Trace anyone&apos;s PUC-1 room, PUC-2 room in AB1, who stayed together, and where roommates went later.
                  </p>
                </div>
                <select
                  aria-label="Pick person for classroom reunion"
                  value={reunionStudent.id}
                  onChange={(e) => setReunionId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm sm:w-80"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">PUC-1 Room</div>
                  <div className="mt-1 font-display text-2xl">{reunionStudent.classP1 ?? "—"}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {getAb1Floor(reunionStudent.classP1)} · {reunionData.p1Peers.length} roommates
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">PUC-2 Room</div>
                  <div className="mt-1 font-display text-2xl">{reunionStudent.classP2 ?? "—"}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {getAb1Floor(reunionStudent.classP2)} · {reunionData.p2Peers.length} classmates
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Stayed Together</div>
                  <div className="mt-1 font-display text-2xl text-[var(--accent)]">
                    {reunionData.stayedTogether.length}
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    in both {reunionStudent.classP1} and {reunionStudent.classP2}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {reunionData.p2Branches.map(([br, cnt]) => (
                  <span key={br} className="folio-pill rounded-full px-3 py-1 font-mono-tech text-[11px]">
                    {reunionStudent.classP2} → {br}: {cnt}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <section className="folio-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl">Browse groups</h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["classP2", "PUC-2 Room"],
                    ["classP1", "PUC-1 Room"],
                    ["mandal", "Mandal"],
                    ["pinCode", "PIN Code"],
                    ["schoolGroup", "School Type"],
                    ["school", "Exact School"],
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
                aria-label="Select group"
                value={clusterVal}
                onChange={(e) => setClusterVal(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm sm:w-96"
              >
                {clusterOptions.map(([name, list]) => (
                  <option key={name} value={name}>
                    {name} ({list.length})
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
        </div>
      )}
    </div>
  );
}
