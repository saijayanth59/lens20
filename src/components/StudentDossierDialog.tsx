import confetti from "canvas-confetti";
import {
  Cake,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  Network,
  Phone,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RouteId, Student, TwinsData } from "../types/student";
import {
  calculateAge,
  distToConfidence,
  formatDobDisplay,
  isBirthdayOn,
  loadTwins,
  SEM_KEYS,
  SEM_LABELS,
} from "../utils/data";
import { attachLightDismissFallback, closeModalAnimated } from "../utils/dialog";
import { LineChartSvg } from "./Charts";
import { StudentAvatar } from "./StudentAvatar";

interface StudentDossierDialogProps {
  student: Student | null;
  allStudents: Student[];
  onClose: () => void;
  onSelectStudent: (student: Student) => void;
  onJumpAction: (route: RouteId, student: Student) => void;
}

export function StudentDossierDialog({
  student,
  allStudents,
  onClose,
  onSelectStudent,
  onJumpAction,
}: StudentDossierDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [serial, setSerial] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [twinsData, setTwinsData] = useState<TwinsData | null>(null);

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    allStudents.forEach((s) => m.set(s.id, s));
    return m;
  }, [allStudents]);

  const handleClose = useCallback(async () => {
    await closeModalAnimated(dialogRef.current);
    onClose();
  }, [onClose]);

  useEffect(() => {
    setSerial(0);
    setCopiedKey(null);
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (student) {
      if (!dialog.open) dialog.showModal();
      loadTwins().then(setTwinsData).catch(() => {});
      if (isBirthdayOn(student.dob, new Date())) {
        try {
          confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
        } catch {
          // ignore confetti errors in headless mode
        }
      }
    } else if (dialog.open) {
      closeModalAnimated(dialog);
    }
  }, [student]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      handleClose();
    };
    dialog.addEventListener("cancel", onCancel);
    const cleanup = attachLightDismissFallback(dialog, handleClose);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      cleanup();
    };
  }, [handleClose]);

  const sectionPeers = useMemo(() => {
    if (!student) return [];
    return allStudents
      .filter(
        (s) =>
          s.id !== student.id &&
          ((student.classP2 && s.classP2 === student.classP2) ||
            (student.classP1 && s.classP1 === student.classP1))
      )
      .slice(0, 8);
  }, [student, allStudents]);

  const hometownPeers = useMemo(() => {
    if (!student) return [];
    return allStudents
      .filter(
        (s) =>
          s.id !== student.id &&
          ((student.mandal && s.mandal === student.mandal) ||
            (student.school && s.school === student.school))
      )
      .slice(0, 8);
  }, [student, allStudents]);

  const twinEntry = student && twinsData ? twinsData.matches[student.id] : undefined;

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const age = student ? calculateAge(student.dob) : null;
  const isBdayToday = student ? isBirthdayOn(student.dob, new Date()) : false;

  const gpaLabels = SEM_KEYS.map((k) => SEM_LABELS[k]);
  const gpaValues = student
    ? SEM_KEYS.map((k) => (student.gpas[k] !== undefined ? (student.gpas[k] as number) : null))
    : [];

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="dossier-title"
      className="native-modal overflow-hidden"
    >
      {student ? (
        <div className="flex max-h-[90dvh] flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                <span>{student.id}</span>
                <span>·</span>
                <span>{student.branch ?? "N/A"}</span>
                {student.rank !== null ? (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
                    Rank #{student.rank}
                  </span>
                ) : null}
                {isBdayToday ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[var(--accent-contrast)]">
                    <Cake className="h-3 w-3" aria-hidden="true" /> Birthday Today!
                  </span>
                ) : null}
              </div>
              <h1 id="dossier-title" className="mt-1 truncate font-display text-3xl sm:text-4xl">
                {student.name}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleClose}
              autoFocus
              aria-label="Close student dossier"
              className="folio-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--surface-hover)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="panel-scroll grid gap-6 p-5 md:grid-cols-[270px_1fr]">
            {/* Left Polaroid & Actions */}
            <div className="flex flex-col gap-4">
              <div className="folio-card rounded-2xl p-3">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl">
                  <StudentAvatar
                    id={student.id}
                    name={student.name}
                    serial={serial}
                    onSerialFallback={() => setSerial(0)}
                    className="h-full w-full"
                  />
                  <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSerial((s) => Math.max(0, s - 1))}
                      disabled={serial === 0}
                      aria-label="Previous photo"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur disabled:opacity-35"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSerial((s) => s + 1)}
                      className="inline-flex items-center gap-1 rounded-full bg-black/65 px-3 py-1 font-mono-tech text-[11px] text-white backdrop-blur transition hover:bg-black/85"
                    >
                      <Heart className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                      <span>Snap #{serial + 1}</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  <span>{student.gender}</span>
                  <span>
                    {formatDobDisplay(student.dob)} {age !== null ? `(${age}y)` : ""}
                  </span>
                </div>
              </div>

              {/* Contact & Jump Actions */}
              <div className="grid grid-cols-2 gap-2">
                {student.phone ? (
                  <>
                    <a
                      href={`https://wa.me/91${student.phone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] transition hover:opacity-90"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${student.phone}`}
                      className="folio-pill inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition hover:bg-[var(--surface-hover)]"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      Call
                    </a>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => copyText("id", student.id)}
                  className="folio-pill inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                >
                  {copiedKey === "id" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "id" ? "Copied!" : student.id}
                </button>
                {student.phone ? (
                  <button
                    type="button"
                    onClick={() => copyText("phone", student.phone!)}
                    className="folio-pill inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                  >
                    {copiedKey === "phone" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "phone" ? "Copied!" : student.phone}
                  </button>
                ) : null}
              </div>

              {/* Deep Module Jumps */}
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpAction("connect", student);
                  }}
                  className="folio-pill inline-flex min-h-[38px] items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Network className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Compare in Connect Lab
                  </span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpAction("flames", student);
                  }}
                  className="folio-pill inline-flex min-h-[38px] items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Run 1vN FLAMES
                  </span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpAction("twins", student);
                  }}
                  className="folio-pill inline-flex min-h-[38px] items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Face Twins &amp; Celebs
                  </span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Right Telemetry & Connections */}
            <div className="flex flex-col gap-5">
              {/* Academic Highlight Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="folio-card rounded-xl p-3">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">CGPA</div>
                  <div className="mt-1 font-display text-3xl">{student.cgpa ?? "—"}</div>
                </div>
                <div className="folio-card rounded-xl p-3">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Branch Rank</div>
                  <div className="mt-1 font-display text-3xl">{student.rank ? `#${student.rank}` : "—"}</div>
                </div>
                <div className="folio-card rounded-xl p-3">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">Blood Group</div>
                  <div className="mt-1 font-display text-3xl">{student.bloodGroupClean ?? student.bloodGroup ?? "—"}</div>
                </div>
                <div className="folio-card rounded-xl p-3">
                  <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">PUC Stream</div>
                  <div className="mt-1 font-display text-2xl">{student.pucBranch ?? "—"}</div>
                </div>
              </div>

              {/* Semester Trajectory */}
              {gpaValues.some((v) => v !== null) ? (
                <div className="folio-card rounded-2xl p-4">
                  <h2 className="mb-2 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                    Academic Trajectory (PUC-1 → E4-S1)
                  </h2>
                  <LineChartSvg
                    labels={gpaLabels}
                    series={[{ id: student.id, label: student.name, values: gpaValues }]}
                    height={175}
                    ariaLabel={`Semester SGPA chart for ${student.name}`}
                  />
                </div>
              ) : null}

              {/* Biographical Metadata */}
              <div className="folio-card rounded-2xl p-4">
                <h2 className="mb-3 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                  Biographical Archive
                </h2>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                  {[
                    ["Branch", student.branchFull ?? student.branch],
                    ["PUC-1 / PUC-2", `${student.classP1 ?? "—"} / ${student.classP2 ?? "—"}`],
                    ["Father", student.father],
                    ["Mother", student.mother],
                    ["Mandal / District", `${student.mandal ?? "—"}, ${student.district ?? "—"}`],
                    ["School", student.school],
                    ["Category", student.caste],
                    ["Parent Phone", student.parentPhone],
                    ["SSC / CET HT", `${student.ssc ?? "—"} / ${student.cetHtNo ?? "—"}`],
                    ["Address", student.formattedAddress ?? student.address],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="border-b border-[var(--border)] pb-1.5">
                      <dt className="font-mono-tech text-[10px] uppercase text-[var(--ink-faint)]">{k}</dt>
                      <dd className="mt-0.5 break-words text-xs font-medium text-[var(--ink)]">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Twin Matches */}
              {twinEntry && twinsData ? (
                <div className="folio-card rounded-2xl p-4">
                  <h2 className="mb-3 font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                    128-D Face Doppelgängers
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 font-mono-tech text-[11px] text-[var(--ink-faint)]">Top Celebrities</div>
                      <div className="flex flex-wrap gap-1.5">
                        {twinEntry.celebs.slice(0, 3).map(([cIdx, d]) => (
                          <a
                            key={cIdx}
                            href={`https://www.google.com/search?q=${encodeURIComponent(twinsData.celebrities[cIdx])}`}
                            target="_blank"
                            rel="noreferrer"
                            className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                          >
                            {twinsData.celebrities[cIdx]}{" "}
                            <span className="font-mono-tech text-[var(--ink-muted)]">
                              {distToConfidence(d)}%
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 font-mono-tech text-[11px] text-[var(--ink-faint)]">Top Campus Lookalikes</div>
                      <div className="flex flex-wrap gap-1.5">
                        {twinEntry.peers.slice(0, 3).map(([peerId, d]) => {
                          const peer = studentMap.get(peerId);
                          if (!peer) return null;
                          return (
                            <button
                              key={peerId}
                              type="button"
                              onClick={() => onSelectStudent(peer)}
                              className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                            >
                              {peer.name.split(" ").slice(-1)[0]}{" "}
                              <span className="font-mono-tech text-[var(--ink-muted)]">
                                {distToConfidence(d)}%
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Connecting Peers */}
              <div className="grid gap-3 sm:grid-cols-2">
                {sectionPeers.length > 0 ? (
                  <div className="folio-card rounded-2xl p-4">
                    <h3 className="mb-2 font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                      PUC Section Crew ({student.classP2 ?? student.classP1})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {sectionPeers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectStudent(p)}
                          className="folio-pill rounded-full px-2.5 py-1 text-xs transition hover:bg-[var(--surface-hover)]"
                        >
                          {p.name.split(" ").slice(0, 2).join(" ")}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {hometownPeers.length > 0 ? (
                  <div className="folio-card rounded-2xl p-4">
                    <h3 className="mb-2 inline-flex items-center gap-1 font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      Same Mandal / School
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {hometownPeers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectStudent(p)}
                          className="folio-pill rounded-full px-2.5 py-1 text-xs transition hover:bg-[var(--surface-hover)]"
                        >
                          {p.name.split(" ").slice(0, 2).join(" ")}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
