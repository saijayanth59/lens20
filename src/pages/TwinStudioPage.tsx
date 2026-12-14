import { Camera, Download, ExternalLink, Search, Sparkles, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
  const [tab, setTab] = useState<"student" | "celeb" | "booth">("student");
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [encIndex, setEncIndex] = useState<DecodedEncodings | null>(null);

  const [selectedId, setSelectedId] = useState<string>(initialStudent?.id ?? me?.id ?? students[0]?.id ?? "");
  const [studentFilter, setStudentFilter] = useState("");
  const [celebQuery, setCelebQuery] = useState("");
  const [selectedCelebIdx, setSelectedCelebIdx] = useState<number>(0);

  // Polaroid Webcam Booth
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [snapUrl, setSnapUrl] = useState<string | null>(null);
  const [filmFilter, setFilmFilter] = useState<"bw" | "sepia" | "color">(mode === "bw" ? "bw" : "color");
  const [polaroidCaption, setPolaroidCaption] = useState("R20 Memories · Campus Roll");

  useEffect(() => {
    loadTwins().then(setTwins).catch(() => {});
    loadEncodings().then(setEncIndex).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialStudent) {
      setSelectedId(initialStudent.id);
      setTab("student");
    } else if (me) {
      setSelectedId(me.id);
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

    // Polaroid paper frame
    ctx.fillStyle = filmFilter === "color" ? "#141827" : "#f7f3e8";
    ctx.fillRect(0, 0, w, h);

    // Draw filtered webcam frame
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(40, 40, w - 80, 640, 14);
    ctx.clip();
    if (filmFilter === "bw") ctx.filter = "grayscale(100%) contrast(1.15)";
    else if (filmFilter === "sepia") ctx.filter = "sepia(65%) contrast(1.08)";
    else ctx.filter = "saturate(1.15) contrast(1.04)";
    ctx.drawImage(video, 40, 40, w - 80, 640);
    ctx.restore();

    ctx.fillStyle = filmFilter === "color" ? "#f4f6ff" : "#151513";
    ctx.font = "italic 32px Georgia, serif";
    ctx.fillText(polaroidCaption, 44, 755);
    ctx.font = "16px monospace";
    ctx.fillStyle = filmFilter === "color" ? "#9aa6c9" : "#615d54";
    ctx.fillText(new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }), 44, 795);

    setSnapUrl(canvas.toDataURL("image/png"));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["student", "By Student", Sparkles],
            ["celeb", "By Celebrity", Users],
            ["booth", "Polaroid Snap", Camera],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === id
                ? "bg-[var(--ink)] text-[var(--bg)]"
                : "folio-pill hover:bg-[var(--surface-hover)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === "student" ? (
        <div className="space-y-6">
          <section className="folio-card rounded-3xl p-5">
            <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
              <div>
                <label htmlFor="twin-filter" className="font-mono-tech text-xs uppercase text-[var(--ink-muted)]">
                  Select Student
                </label>
                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    id="twin-filter"
                    type="search"
                    value={studentFilter}
                    onChange={(e) => setStudentFilter(e.target.value)}
                    placeholder="Filter by name or ID..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-xs"
                  />
                </div>
                <select
                  aria-label="Choose student for doppelgänger match"
                  value={selectedStudent?.id ?? ""}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                >
                  {filteredStudents.slice(0, 150).map((s) => (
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

                {/* 128-D Orbital Match Radar */}
                {studentMatches && twins && selectedStudent ? (
                  <svg viewBox="0 0 260 220" className="mt-4 w-full select-none rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]" role="img" aria-label="128-d similarity radar">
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
                  Loading 128-d twin index...
                </div>
              ) : !studentMatches ? (
                <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] p-6 text-sm text-[var(--ink-muted)]">
                  No face encoding stored for {selectedStudent?.id}. Pick another student!
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                    <div className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                      Top Celebrity Doppelgängers (303 Stars)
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
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono-tech text-xs text-[var(--accent)]">
                            {distToConfidence(dist)}%
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                      <div className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                        Top Campus Lookalikes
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
                        Opposite Gender Match
                      </div>
                      <div className="mt-2 space-y-2">
                        {studentMatches.opp.slice(0, 4).map(([peerId, dist]) => {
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
        </div>
      ) : tab === "celeb" ? (
        <section className="folio-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl">Reverse Celebrity Search (303 Celebrities)</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Pick any celebrity to compute exact 128-d Euclidean distance across all 1,036 student face vectors.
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
      ) : (
        <section className="folio-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl">Nostalgic Polaroid Photo Booth</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Snap a live film Polaroid in Silver-Gelatin B&amp;W, Warm Sepia, or Technicolor and download it as a PNG. (Client-side webcam only; no backend upload.)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["bw", "sepia", "color"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilmFilter(f)}
                  className={`rounded-full px-3 py-1 font-mono-tech text-xs uppercase ${
                    filmFilter === f
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "folio-pill"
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
                    <Camera className="mb-2 h-8 w-8" aria-hidden="true" />
                    <p className="text-xs">{camError ?? "Click Start Camera to preview live film viewfinder"}</p>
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
                      Snap Polaroid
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
                  Polaroid Caption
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
                  <img src={snapUrl} alt="Developed Polaroid print" className="mx-auto max-h-96 rounded-xl shadow-lg" />
                  <a
                    href={snapUrl}
                    download="r20-polaroid.png"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Polaroid PNG
                  </a>
                </div>
              ) : (
                <p className="text-center text-xs text-[var(--ink-muted)]">
                  Your developed Polaroid print will appear here after snapping.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
