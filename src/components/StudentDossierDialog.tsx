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
  UserCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { useMe } from "../hooks/useProfile";
import type { Student, TwinsData } from "../types/student";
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
  onJumpToPlay: (tab: "flames" | "twins" | "compare", student: Student) => void;
  onOpenPhotos: () => void;
}

export function StudentDossierDialog({
  student,
  allStudents,
  onClose,
  onSelectStudent,
  onJumpToPlay,
  onOpenPhotos,
}: StudentDossierDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { meId, setMeId } = useMe();
  const { localCount, remoteStatus } = usePhotoSource();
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
          confetti({ particleCount: 50, spread: 65, origin: { y: 0.6 } });
        } catch {
          // ignore confetti in headless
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
  const isMe = student ? meId === student.id : false;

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
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                <span>{student.id}</span>
                <span>·</span>
                <span>{student.branch ?? "—"}</span>
                {student.rank !== null ? <span>· Rank #{student.rank}</span> : null}
                {isBdayToday ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[var(--accent-contrast)]">
                    <Cake className="h-3 w-3" aria-hidden="true" /> Birthday Today
                  </span>
                ) : null}
              </div>
              <h1 id="dossier-title" className="mt-1 truncate font-display text-3xl sm:text-4xl">
                {student.name}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMeId(isMe ? null : student.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  isMe
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "folio-pill hover:bg-[var(--surface-hover)]"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {isMe ? "This is me" : "Set as me"}
              </button>
              <button
                type="button"
                onClick={handleClose}
                autoFocus
                aria-label="Close"
                className="folio-pill flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--surface-hover)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="panel-scroll grid gap-6 p-5 md:grid-cols-[250px_1fr]">
            {/* Left Photo & Quick Actions */}
            <div className="flex flex-col gap-3">
              <div className="folio-card rounded-2xl p-2.5">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl">
                  <StudentAvatar
                    id={student.id}
                    name={student.name}
                    serial={serial}
                    onSerialFallback={() => setSerial(0)}
                    className="h-full w-full"
                  />
                  <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSerial((s) => Math.max(0, s - 1))}
                      disabled={serial === 0}
                      aria-label="Previous photo"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSerial((s) => s + 1)}
                      className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 font-mono-tech text-[11px] text-white"
                    >
                      <Heart className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                      <span>#{serial + 1}</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex justify-between font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  <span>{student.gender}</span>
                  <span>
                    {formatDobDisplay(student.dob)} {age !== null ? `(${age})` : ""}
                  </span>
                </div>
                {localCount === 0 && remoteStatus !== "online" ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenPhotos();
                    }}
                    className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] py-1 font-mono-tech text-[10px] text-[var(--ink-muted)] hover:bg-[var(--surface-hover)]"
                  >
                    Remote photos 404 · Load local folder →
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {student.phone ? (
                  <>
                    <a
                      href={`https://wa.me/91${student.phone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${student.phone}`}
                      className="folio-pill inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold hover:bg-[var(--surface-hover)]"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      Call
                    </a>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => copyText("id", student.id)}
                  className="folio-pill inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2.5 font-mono-tech text-xs"
                >
                  {copiedKey === "id" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "id" ? "Copied" : student.id}
                </button>
                {student.phone ? (
                  <button
                    type="button"
                    onClick={() => copyText("phone", student.phone!)}
                    className="folio-pill inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2.5 font-mono-tech text-xs"
                  >
                    {copiedKey === "phone" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === "phone" ? "Copied" : student.phone}
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpToPlay("compare", student);
                  }}
                  className="folio-pill flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Network className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Compare {meId && meId !== student.id ? "with me" : "with someone"}
                  </span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpToPlay("flames", student);
                  }}
                  className="folio-pill flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    FLAMES for {student.name.split(" ")[0]}
                  </span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Right Info */}
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["CGPA", student.cgpa ?? "—"],
                  ["Rank", student.rank ? `#${student.rank}` : "—"],
                  ["Blood", student.bloodGroupClean ?? student.bloodGroup ?? "—"],
                  ["PUC", student.pucBranch ?? "—"],
                ].map(([label, val]) => (
                  <div key={String(label)} className="folio-card rounded-xl p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">{label}</div>
                    <div className="mt-0.5 font-display text-2xl">{val}</div>
                  </div>
                ))}
              </div>

              {gpaValues.some((v) => v !== null) ? (
                <div className="folio-card rounded-2xl p-4">
                  <h2 className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">SGPA (P1 → E4)</h2>
                  <LineChartSvg
                    labels={gpaLabels}
                    series={[{ id: student.id, label: student.name, values: gpaValues }]}
                    height={165}
                    ariaLabel={`Semester SGPA chart for ${student.name}`}
                  />
                </div>
              ) : null}

              <div className="folio-card rounded-2xl p-4">
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 text-xs sm:grid-cols-2">
                  {[
                    ["Branch", student.branchFull ?? student.branch],
                    ["Classes", `${student.classP1 ?? "—"} · ${student.classP2 ?? "—"}`],
                    ["Father", student.father],
                    ["Mother", student.mother],
                    ["Place", `${student.mandal ?? "—"}, ${student.district ?? "—"}`],
                    ["School", student.school],
                    ["Caste", student.caste],
                    ["Parent phone", student.parentPhone],
                    ["SSC / CET", `${student.ssc ?? "—"} / ${student.cetHtNo ?? "—"}`],
                    ["Address", student.formattedAddress ?? student.address],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="border-b border-[var(--border)] pb-1.5">
                      <dt className="font-mono-tech text-[10px] text-[var(--ink-faint)]">{k}</dt>
                      <dd className="mt-0.5 break-words font-medium text-[var(--ink)]">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {twinEntry && twinsData ? (
                <div className="folio-card rounded-2xl p-4">
                  <h2 className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">Looks like</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {twinEntry.celebs.slice(0, 3).map(([cIdx, d]) => (
                      <a
                        key={cIdx}
                        href={`https://www.google.com/search?q=${encodeURIComponent(twinsData.celebrities[cIdx])}`}
                        target="_blank"
                        rel="noreferrer"
                        className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {twinsData.celebrities[cIdx]} ({distToConfidence(d)}%)
                      </a>
                    ))}
                    {twinEntry.peers.slice(0, 2).map(([peerId, d]) => {
                      const peer = studentMap.get(peerId);
                      if (!peer) return null;
                      return (
                        <button
                          key={peerId}
                          type="button"
                          onClick={() => onSelectStudent(peer)}
                          className="folio-pill rounded-full px-2.5 py-1 text-xs hover:bg-[var(--surface-hover)]"
                        >
                          {peer.name.split(" ").slice(-1)[0]} ({distToConfidence(d)}%)
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                {sectionPeers.length > 0 ? (
                  <div className="folio-card rounded-2xl p-3.5">
                    <h3 className="mb-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      PUC classmates ({student.classP2 ?? student.classP1})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {sectionPeers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectStudent(p)}
                          className="folio-pill rounded-full px-2.5 py-0.5 text-xs hover:bg-[var(--surface-hover)]"
                        >
                          {p.name.split(" ").slice(0, 2).join(" ")}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {hometownPeers.length > 0 ? (
                  <div className="folio-card rounded-2xl p-3.5">
                    <h3 className="mb-2 inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      Same mandal / school
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {hometownPeers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectStudent(p)}
                          className="folio-pill rounded-full px-2.5 py-0.5 text-xs hover:bg-[var(--surface-hover)]"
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
