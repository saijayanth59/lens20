import { useEffect, useMemo, useRef, useState } from "react";
import { FaceMapCanvas } from "../components/FaceMapCanvas";
import { StudentAvatar } from "../components/StudentAvatar";
import { TiltCard } from "../components/TiltCard";
import { useFilmMode } from "../hooks/useFilmMode";
import { useMe } from "../hooks/useProfile";
import type { Student, TwinsData } from "../types/student";
import {
  distToConfidence,
  findTopStudentsForCeleb,
  loadEncodings,
  loadTwins,
  type DecodedEncodings,
} from "../utils/data";
import {
  computeBlendMatches,
  computeCelebMix,
  computeFaceClusters,
  computeFacePcaMap,
  computeGenderSwapMatch,
  findFacePath,
  findHallOfLookalikes,
} from "../utils/faceMath";

interface TwinStudioPageProps {
  students: Student[];
  initialStudent: Student | null;
  onSelectStudent: (s: Student) => void;
}

export function TwinStudioPage({
  students,
  initialStudent,
  onSelectStudent,
}: TwinStudioPageProps) {
  const { mode } = useFilmMode();
  const { me } = useMe();
  const [tab, setTab] = useState<"student" | "celeb" | "hall" | "blend" | "map" | "booth">("student");
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [encIndex, setEncIndex] = useState<DecodedEncodings | null>(null);

  const [selectedId, setSelectedId] = useState<string>(initialStudent?.id ?? me?.id ?? students[0]?.id ?? "");
  const [studentFilter, setStudentFilter] = useState("");
  const [celebQuery, setCelebQuery] = useState("");
  const [selectedCelebIdx, setSelectedCelebIdx] = useState<number>(0);

  // Blend & Path state
  const [blendAId, setBlendAId] = useState<string>(me?.id ?? students[0]?.id ?? "");
  const [blendBId, setBlendBId] = useState<string>(students[1]?.id ?? "");
  const [blendWeight, setBlendWeight] = useState(50);

  // Face Map & Groups state
  const [mapColorBy, setMapColorBy] = useState<"branch" | "gender">("branch");
  const [showCelebsOnMap, setShowCelebsOnMap] = useState(false);
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | null>(null);

  // Polaroid booth
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [snapUrl, setSnapUrl] = useState<string | null>(null);
  const [filmFilter, setFilmFilter] = useState<"bw" | "sepia" | "color">(mode === "bw" ? "bw" : "color");
  const [polaroidCaption, setPolaroidCaption] = useState("R20 Memories");

  useEffect(() => {
    setFilmFilter(mode === "bw" ? "bw" : "color");
  }, [mode]);

  useEffect(() => {
    loadTwins().then(setTwins).catch(() => {});
    loadEncodings().then(setEncIndex).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialStudent) {
      setSelectedId(initialStudent.id);
      setBlendAId(initialStudent.id);
      setTab("student");
    } else if (me) {
      setSelectedId(me.id);
      setBlendAId(me.id);
    }
  }, [initialStudent, me]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    students.forEach((s) => m.set(s.id, s));
    return m;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = studentFilter.trim().toLowerCase();
    return q
      ? students.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
      : students;
  }, [students, studentFilter]);

  const selectedStudent = studentMap.get(selectedId) ?? students[0];
  const studentMatches = twins && selectedStudent ? twins.matches[selectedStudent.id] : undefined;

  const celebMix = useMemo(() => {
    if (!studentMatches || !twins) return [];
    return computeCelebMix(studentMatches.celebs, twins.celebrities);
  }, [studentMatches, twins]);

  const vectorOppMatches = useMemo(() => {
    if (!encIndex || !selectedStudent) return [];
    return computeGenderSwapMatch(encIndex, students, selectedStudent.id, 4);
  }, [encIndex, students, selectedStudent]);

  const filteredCelebs = useMemo(() => {
    if (!twins) return [];
    const q = celebQuery.trim().toLowerCase();
    return twins.celebrities
      .map((name, idx) => ({ name, idx }))
      .filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [twins, celebQuery]);

  const celebReverseMatches = useMemo(() => {
    if (!encIndex || selectedCelebIdx < 0 || selectedCelebIdx >= encIndex.celebNames.length) return [];
    return findTopStudentsForCeleb(encIndex, selectedCelebIdx, 12);
  }, [encIndex, selectedCelebIdx]);

  const hallData = useMemo(() => {
    if (tab !== "hall" || !encIndex || !twins) return null;
    return findHallOfLookalikes(encIndex, students, twins, 12);
  }, [tab, encIndex, students, twins]);

  const blendResult = useMemo(() => {
    if (tab !== "blend" || !encIndex || !blendAId || !blendBId) return null;
    return computeBlendMatches(encIndex, blendAId, blendBId, blendWeight / 100, 6);
  }, [tab, encIndex, blendAId, blendBId, blendWeight]);

  const facePathResult = useMemo(() => {
    if (tab !== "blend" || !encIndex || !blendAId || !blendBId) return null;
    return findFacePath(encIndex, blendAId, blendBId, 8);
  }, [tab, encIndex, blendAId, blendBId]);

  const pcaMap = useMemo(() => {
    if (tab !== "map" || !encIndex) return null;
    return computeFacePcaMap(encIndex);
  }, [tab, encIndex]);

  const faceGroups = useMemo(() => {
    if (tab !== "map" || !encIndex) return [];
    return computeFaceClusters(encIndex, students, 12);
  }, [tab, encIndex, students]);

  const startCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch (err) {
      setCamError(err instanceof Error ? err.message : "Camera permission was blocked or unavailable.");
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamActive(false);
  };

  const takePolaroid = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const w = 720;
    const h = 840;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = filmFilter === "color" ? "#141827" : "#f7f3e8";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(40, 40, w - 80, 640, 14);
    ctx.clip();
    ctx.drawImage(video, 40, 40, w - 80, 640);
    ctx.restore();

    // Browser-proof B&W / Sepia luminance pixel pass (works even when ctx.filter is ignored on Safari)
    if (filmFilter === "bw" || filmFilter === "sepia") {
      const imgData = ctx.getImageData(40, 40, w - 80, 640);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.min(255, Math.max(0, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - 128) * 1.12 + 128));
        if (filmFilter === "bw") {
          d[i] = lum;
          d[i + 1] = lum;
          d[i + 2] = lum;
        } else {
          d[i] = Math.min(255, lum * 1.06 + 12);
          d[i + 1] = Math.min(255, lum * 0.96 + 4);
          d[i + 2] = Math.max(0, lum * 0.82 - 8);
        }
      }
      ctx.putImageData(imgData, 40, 40);
    }

    ctx.fillStyle = filmFilter === "color" ? "#f4f6ff" : "#151513";
    ctx.font = "italic 32px Georgia, serif";
    ctx.fillText(polaroidCaption, 44, 755);
    ctx.font = "16px monospace";
    ctx.fillStyle = filmFilter === "color" ? "#9aa6c9" : "#615d54";
    ctx.fillText(new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }), 44, 795);

    setSnapUrl(canvas.toDataURL("image/png"));
  };

  const tabs = [
    ["student", "By Person"],
    ["celeb", "By Celebrity"],
    ["hall", "Hall of Pairs"],
    ["blend", "Blend & Path"],
    ["map", "Face Map"],
    ["booth", "Polaroid"],
  ] as const;

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Lookalike tools"
        className="flex flex-nowrap gap-2 overflow-x-auto pb-1"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={(e) => {
              setTab(id);
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              tab === id
                ? "border border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "student" ? (
        <section className="folio-card rounded-3xl p-5">
          <div className="grid gap-5 md:grid-cols-[1fr_1.45fr]">
            <div>
              <label htmlFor="twin-filter" className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
                Pick a Person
              </label>
              <input
                id="twin-filter"
                type="search"
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                placeholder="Filter by name or ID..."
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <select
                aria-label="Choose person for lookalike match"
                value={selectedStudent?.id ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {filteredStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>

              {selectedStudent ? (
                <TiltCard className="mt-4 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => onSelectStudent(selectedStudent)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-left hover:bg-[var(--surface-hover)]"
                  >
                    <StudentAvatar id={selectedStudent.id} name={selectedStudent.name} className="h-20 w-20 shrink-0 rounded-xl" />
                    <div className="min-w-0">
                      <div className="truncate font-display text-2xl">{selectedStudent.name}</div>
                      <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                        {selectedStudent.id} · {selectedStudent.branch}
                      </div>
                    </div>
                  </button>
                </TiltCard>
              ) : null}

              {studentMatches && twins && selectedStudent ? (
                <svg viewBox="0 0 260 220" className="mt-4 w-full select-none rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]" role="img" aria-label="Closest celebrity lookalike ring">
                  <circle cx={130} cy={110} r={86} fill="none" stroke="var(--border)" strokeDasharray="3 4" />
                  <circle cx={130} cy={110} r={54} fill="none" stroke="var(--border)" strokeDasharray="3 4" />
                  <circle cx={130} cy={110} r={18} fill="var(--accent)" />
                  <text x={130} y={113} textAnchor="middle" fontSize={9} fontWeight={700} fontFamily="var(--font-mono)" fill="var(--accent-contrast)">
                    YOU
                  </text>
                  {studentMatches.celebs.slice(0, 5).map(([cIdx, dist], i) => {
                    const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
                    const rad = 36 + Math.min(54, dist * 75);
                    const nx = 130 + Math.cos(ang) * rad;
                    const ny = 110 + Math.sin(ang) * rad;
                    const cname = twins.celebrities[cIdx].split(" ").slice(-1)[0];
                    return (
                      <g key={cIdx}>
                        <line x1={130} y1={110} x2={nx} y2={ny} stroke="var(--border-strong)" strokeWidth={1} />
                        <circle cx={nx} cy={ny} r={6} fill="var(--surface)" stroke="var(--accent)" strokeWidth={1.6} />
                        <text x={nx} y={ny + 15} textAnchor="middle" fontSize={8.5} fontFamily="var(--font-mono)" fill="var(--ink)">
                          {cname} ({distToConfidence(dist).toFixed(0)}%)
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : null}
            </div>

            {!twins ? (
              <div className="flex items-center justify-center text-sm text-[var(--ink-muted)]">
                Loading lookalike index...
              </div>
            ) : !studentMatches ? (
              <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] p-6 text-sm text-[var(--ink-muted)]">
                No face saved for {selectedStudent?.id}. Pick another classmate.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <div className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                    Closest Celebrity Looks (out of 303)
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {studentMatches.celebs.slice(0, 6).map(([cIdx, dist], idx) => (
                      <a
                        key={cIdx}
                        href={`https://www.google.com/search?q=${encodeURIComponent(twins.celebrities[cIdx])}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition hover:bg-[var(--surface-hover)] ${
                          idx === 0 ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--border)]"
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{twins.celebrities[cIdx]}</span>
                        <span className="shrink-0 font-mono-tech text-xs text-[var(--accent)]">
                          {distToConfidence(dist)}% ↗
                        </span>
                      </a>
                    ))}
                  </div>

                  {celebMix.length > 0 ? (
                    <div className="mt-4 border-t border-[var(--border)] pt-3">
                      <div className="mb-1.5 font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                        Your mix across top 5 stars
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {celebMix.map((c) => (
                          <span key={c.name} className="folio-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[11px]">
                            {c.share}% {c.name.split(" ").slice(-1)[0]}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                    <div className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                      Classmates Who Look Like You
                    </div>
                    <div className="mt-2 space-y-2">
                      {studentMatches.peers.slice(0, 4).map(([peerId, dist]) => {
                        const p = studentMap.get(peerId);
                        if (!p) return null;
                        return (
                          <button
                            key={peerId}
                            type="button"
                            onClick={() => onSelectStudent(p)}
                            className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--border)] p-2 text-left hover:bg-[var(--surface-hover)]"
                          >
                            <StudentAvatar id={p.id} name={p.name} className="h-9 w-9 shrink-0 rounded-lg" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium">{p.name}</div>
                              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{p.branch}</div>
                            </div>
                            <span className="font-mono-tech text-xs text-[var(--accent)]">
                              {distToConfidence(dist)}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                    <div className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                      {vectorOppMatches.length ? "Opposite-Gender Match" : "Opposite Match"}
                    </div>
                    <div className="mt-2 space-y-2">
                      {(vectorOppMatches.length
                        ? vectorOppMatches.map((m) => [m.id, m.dist] as const)
                        : studentMatches.opp.slice(0, 4)
                      ).map(([peerId, dist]) => {
                        const p = studentMap.get(peerId);
                        if (!p) return null;
                        return (
                          <button
                            key={peerId}
                            type="button"
                            onClick={() => onSelectStudent(p)}
                            className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--border)] p-2 text-left hover:bg-[var(--surface-hover)]"
                          >
                            <StudentAvatar id={p.id} name={p.name} className="h-9 w-9 shrink-0 rounded-lg" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium">{p.name}</div>
                              <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{p.branch}</div>
                            </div>
                            <span className="font-mono-tech text-xs text-[var(--accent)]">
                              {distToConfidence(dist)}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : tab === "celeb" ? (
        <section className="folio-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl">Search by celebrity (303 stars)</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Pick any actor, athlete, or public figure to see who in R20 resembles them most.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={celebQuery}
                onChange={(e) => setCelebQuery(e.target.value)}
                placeholder="Search celebrity..."
                aria-label="Filter celebrity list"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <select
                aria-label="Choose celebrity"
                value={selectedCelebIdx}
                onChange={(e) => setSelectedCelebIdx(Number(e.target.value))}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {filteredCelebs.map((c) => (
                  <option key={c.idx} value={c.idx}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {celebReverseMatches.map((m, idx) => {
              const s = studentMap.get(m.id);
              if (!s) return null;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="folio-card flex flex-col rounded-2xl p-3 text-left transition hover:-translate-y-1"
                >
                  <div className="relative aspect-square overflow-hidden rounded-xl">
                    <StudentAvatar id={s.id} name={s.name} className="h-full w-full" />
                    <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 font-mono-tech text-[10px] text-white">
                      #{idx + 1} · {m.confidence}%
                    </span>
                  </div>
                  <div className="mt-2 truncate font-display text-xl">{s.name}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {s.id} · {s.branch}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : tab === "hall" ? (
        <div className="space-y-6">
          {!hallData ? (
            <div className="folio-card rounded-3xl p-8 text-center text-sm text-[var(--ink-muted)]">
              Finding closest pairs across the batch...
            </div>
          ) : (
            <>
              <section className="folio-card rounded-3xl p-5">
                <h2 className="font-display text-2xl">Closest classmates who look alike</h2>
                <p className="mb-4 text-xs text-[var(--ink-muted)]">
                  The tightest face matches found across all 1,036 stored portraits.
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  {hallData.sameGenderPairs.map((pair, idx) => {
                    const a = studentMap.get(pair.idA);
                    const b = studentMap.get(pair.idB);
                    if (!a || !b) return null;
                    return (
                      <div key={`${a.id}-${b.id}`} className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">#{idx + 1}</span>
                          <button type="button" onClick={() => onSelectStudent(a)} className="truncate text-xs font-semibold hover:underline">
                            {a.name.split(" ").slice(0, 2).join(" ")}
                          </button>
                          <span className="text-[var(--ink-faint)]">&amp;</span>
                          <button type="button" onClick={() => onSelectStudent(b)} className="truncate text-xs font-semibold hover:underline">
                            {b.name.split(" ").slice(0, 2).join(" ")}
                          </button>
                        </div>
                        <span className="shrink-0 font-mono-tech text-xs font-bold text-[var(--accent)]">
                          {pair.confidence}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="folio-card rounded-3xl p-5">
                  <h2 className="mb-3 font-display text-2xl">Strongest celebrity twins in R20</h2>
                  <div className="space-y-2">
                    {hallData.closestCelebPairs.slice(0, 8).map((c) => {
                      const s = studentMap.get(c.id);
                      if (!s) return null;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectStudent(s)}
                          className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs hover:bg-[var(--surface-hover)]"
                        >
                          <span className="truncate">
                            <strong>{s.name}</strong> ↔ {c.celebName}
                          </span>
                          <span className="font-mono-tech text-[var(--accent)]">{c.confidence}%</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="folio-card rounded-3xl p-5">
                  <h2 className="mb-3 font-display text-2xl">Closest boy–girl lookalikes</h2>
                  <div className="space-y-2">
                    {hallData.oppositeGenderPairs.slice(0, 8).map((pair) => {
                      const a = studentMap.get(pair.idA);
                      const b = studentMap.get(pair.idB);
                      if (!a || !b) return null;
                      return (
                        <div key={`${a.id}-${b.id}`} className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                          <span className="truncate">
                            <button type="button" onClick={() => onSelectStudent(a)} className="font-medium hover:underline">
                              {a.name.split(" ").slice(0, 2).join(" ")}
                            </button>
                            {" ↔ "}
                            <button type="button" onClick={() => onSelectStudent(b)} className="font-medium hover:underline">
                              {b.name.split(" ").slice(0, 2).join(" ")}
                            </button>
                          </span>
                          <span className="font-mono-tech text-[var(--accent)]">{pair.confidence}%</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      ) : tab === "blend" ? (
        <div className="space-y-6">
          <section className="folio-card rounded-3xl p-5">
            <h2 className="font-display text-2xl">Blend two faces</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Pick two classmates and adjust the mix slider to find who in R20 (or among celebs) sits right in between.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <select
                aria-label="First face"
                value={blendAId}
                onChange={(e) => setBlendAId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                ))}
              </select>
              <select
                aria-label="Second face"
                value={blendBId}
                onChange={(e) => setBlendBId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label htmlFor="blend-mix" className="mb-1 flex justify-between font-mono-tech text-xs text-[var(--ink-muted)]">
                <span>More like {studentMap.get(blendAId)?.name.split(" ")[0]} ({blendWeight}%)</span>
                <span>More like {studentMap.get(blendBId)?.name.split(" ")[0]} ({100 - blendWeight}%)</span>
              </label>
              <input
                id="blend-mix"
                type="range"
                min={10}
                max={90}
                step={5}
                value={blendWeight}
                onChange={(e) => setBlendWeight(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            {blendResult ? (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <div className="mb-2 font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                    Closest classmates to blend
                  </div>
                  <div className="space-y-2">
                    {blendResult.peers.map((m) => {
                      const s = studentMap.get(m.id);
                      if (!s) return null;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectStudent(s)}
                          className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--border)] p-2 text-left hover:bg-[var(--surface-hover)]"
                        >
                          <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium">{s.name}</div>
                            <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{s.branch}</div>
                          </div>
                          <span className="font-mono-tech text-xs text-[var(--accent)]">{m.confidence}%</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <div className="mb-2 font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                    Closest celebrities to blend
                  </div>
                  <div className="space-y-2">
                    {blendResult.celebs.map((c) => (
                      <div key={c.celebIndex} className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-xs">
                        <span className="font-medium">{c.name}</span>
                        <span className="font-mono-tech text-[var(--accent)]">{c.confidence}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Step-by-Step Face Path */}
          <section className="folio-card rounded-3xl p-5">
            <h2 className="font-display text-2xl">Step-by-step lookalike path</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Walk from one person to the other by hopping across closest lookalikes in the batch.
            </p>
            {facePathResult ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {facePathResult.steps.map((st, idx) => {
                  const s = studentMap.get(st.id);
                  if (!s) return null;
                  return (
                    <div key={s.id} className="flex items-center gap-2">
                      {idx > 0 ? <span className="font-mono-tech text-xs text-[var(--ink-muted)]">→</span> : null}
                      <button
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
                      >
                        <StudentAvatar id={s.id} name={s.name} className="h-9 w-9 rounded-lg" />
                        <div>
                          <div className="text-xs font-semibold">{s.name.split(" ").slice(0, 2).join(" ")}</div>
                          <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{s.branch}</div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--ink-muted)]">
                Pick two people with saved face portraits to build a path between them.
              </p>
            )}
          </section>
        </div>
      ) : tab === "map" ? (
        <div className="space-y-6">
          <section className="folio-card rounded-3xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">Every face placed by similarity</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  People who look alike sit closer together ({pcaMap ? `${pcaMap.varExplained[0] + pcaMap.varExplained[1]}% spread shown` : "loading"}).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMapColorBy((c) => (c === "branch" ? "gender" : "branch"))}
                  className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
                >
                  Color: {mapColorBy === "branch" ? "Branch" : "Gender"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCelebsOnMap((v) => !v)}
                  className={`rounded-full px-3 py-1 font-mono-tech text-xs ${
                    showCelebsOnMap ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "folio-pill"
                  }`}
                >
                  {showCelebsOnMap ? "Showing Celebs" : "Show 303 Celebs"}
                </button>
              </div>
            </div>

            {pcaMap ? (
              <FaceMapCanvas
                pca={pcaMap}
                students={students}
                highlightId={me?.id ?? selectedStudent?.id}
                colorBy={mapColorBy}
                showCelebs={showCelebsOnMap}
                onSelectStudent={onSelectStudent}
              />
            ) : null}
          </section>

          <section className="folio-card rounded-3xl p-5">
            <h2 className="font-display text-2xl">12 natural face groups</h2>
            <p className="mb-4 text-xs text-[var(--ink-muted)]">
              All 1,036 classmates grouped automatically by facial similarity. Click any group to browse its members.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {faceGroups.map((g) => {
                const medoid = studentMap.get(g.medoidId);
                if (!medoid) return null;
                const open = activeGroupIdx === g.groupIndex;
                return (
                  <button
                    key={g.groupIndex}
                    type="button"
                    onClick={() => setActiveGroupIdx(open ? null : g.groupIndex)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      open
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)] bg-[var(--bg-elevated)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <StudentAvatar id={medoid.id} name={medoid.name} className="h-12 w-12 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-xl">Group {g.groupIndex}</div>
                        <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                          {g.memberIds.length} faces · Celeb: {g.topCelebName}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                          Top: {g.topBranch} · {g.topDistrict}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeGroupIdx !== null ? (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                {(faceGroups.find((g) => g.groupIndex === activeGroupIdx)?.memberIds ?? []).slice(0, 36).map((id) => {
                  const s = studentMap.get(id);
                  if (!s) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectStudent(s)}
                      className="folio-pill rounded-full px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      {s.name.split(" ").slice(0, 2).join(" ")} ({s.branch})
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>
        </div>
      ) : (
        <section className="folio-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl">Polaroid photo booth</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Snap a Polaroid in Black &amp; White, Sepia, or Color and save it to your device.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["bw", "sepia", "color"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilmFilter(f)}
                  className={`rounded-full px-3 py-1 font-mono-tech text-xs uppercase ${
                    filmFilter === f ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "folio-pill"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                  style={{
                    filter:
                      filmFilter === "bw"
                        ? "grayscale(100%) contrast(1.15)"
                        : filmFilter === "sepia"
                          ? "sepia(65%) contrast(1.08)"
                          : "saturate(1.15)",
                  }}
                />
                {!camActive ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white/80">
                    <p className="text-xs">{camError ?? "Click Start Camera to preview"}</p>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {!camActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    Start Camera
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={takePolaroid}
                      className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                    >
                      Take Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="folio-pill rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      Stop Camera
                    </button>
                  </>
                )}
              </div>

              <div>
                <label htmlFor="pol-cap" className="mb-1 block font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                  Bottom Caption
                </label>
                <input
                  id="pol-cap"
                  type="text"
                  value={polaroidCaption}
                  onChange={(e) => setPolaroidCaption(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <canvas ref={canvasRef} className="hidden" />
              {snapUrl ? (
                <div className="space-y-3 text-center">
                  <img src={snapUrl} alt="Polaroid print" className="mx-auto max-h-96 rounded-xl shadow-lg" />
                  <a
                    href={snapUrl}
                    download="r20-polaroid.png"
                    className="inline-flex items-center rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    Download PNG
                  </a>
                </div>
              ) : (
                <p className="text-center text-xs text-[var(--ink-muted)]">
                  Your Polaroid print will show up here after you take a photo.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
