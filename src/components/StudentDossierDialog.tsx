import confetti from "canvas-confetti";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { useMe } from "../hooks/useProfile";
import type { Student, TwinsData } from "../types/student";
import { getAb1Floor } from "../utils/connections";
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
import { generateYearbookCardPng } from "../utils/yearbookCard";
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
  const { mode } = useFilmMode();
  const { meId, setMeId } = useMe();
  const { localCount, remoteStatus, resolvePhotoUrl } = usePhotoSource();
  const [serial, setSerial] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [twinsData, setTwinsData] = useState<TwinsData | null>(null);
  const [savingCard, setSavingCard] = useState(false);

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
          // ignore confetti errors in headless browsers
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

  const familyPeers = useMemo(() => {
    if (!student?.parentPhone) return [];
    return allStudents.filter((s) => s.id !== student.id && s.parentPhone === student.parentPhone);
  }, [student, allStudents]);

  const twinEntry = student && twinsData ? twinsData.matches[student.id] : undefined;

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleDownloadCard = async () => {
    if (!student || savingCard) return;
    setSavingCard(true);
    try {
      const photoUrl = resolvePhotoUrl(student.id, serial);
      const dataUrl = await generateYearbookCardPng(student, photoUrl, twinsData, mode);
      if (dataUrl) {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `${student.id}-yearbook.png`;
        a.click();
      }
    } finally {
      setSavingCard(false);
    }
  };

  const age = student ? calculateAge(student.dob) : null;
  const isBdayToday = student ? isBirthdayOn(student.dob, new Date()) : false;
  const isMe = student ? meId === student.id : false;

  const gpaLabels = SEM_KEYS.map((k) => SEM_LABELS[k]);
  const gpaValues = student
    ? SEM_KEYS.map((k) => {
        const v = student.gpas[k];
        return v !== undefined && v > 0 ? v : null;
      })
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
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs text-[var(--ink-muted)]">
                <span>{student.id}</span>
                <span>·</span>
                <span>{student.branch ?? "—"}</span>
                {student.overallRank !== null ? <span>· #{student.overallRank} Overall</span> : null}
                {isBdayToday ? (
                  <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[var(--accent-contrast)]">
                    Birthday Today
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
                className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                  isMe
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "folio-pill hover:bg-[var(--surface-hover)]"
                }`}
              >
                {isMe ? "This is me" : "Set as me"}
              </button>
              <button
                type="button"
                onClick={handleClose}
                autoFocus
                aria-label="Close"
                className="folio-pill flex h-9 w-9 items-center justify-center rounded-full font-mono-tech text-sm hover:bg-[var(--surface-hover)]"
              >
                ×
              </button>
            </div>
          </div>

          <div className="panel-scroll">
            <div className="grid gap-6 p-5 md:grid-cols-[240px_1fr]">
            {/* Left Portrait & Actions */}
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
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/65 font-mono-tech text-xs text-white disabled:opacity-30"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => setSerial((s) => s + 1)}
                      className="rounded-full bg-black/65 px-2.5 py-1 font-mono-tech text-[11px] text-white"
                    >
                      #{serial + 1} ›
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
                    Load photo folder →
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
                      className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)]"
                    >
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${student.phone}`}
                      className="folio-pill inline-flex min-h-[38px] items-center justify-center rounded-xl px-3 text-xs font-semibold hover:bg-[var(--surface-hover)]"
                    >
                      Call
                    </a>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => copyText("id", student.id)}
                  className="folio-pill min-h-[36px] rounded-xl px-2.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                >
                  {copiedKey === "id" ? "Copied" : student.id}
                </button>
                {student.phone ? (
                  <button
                    type="button"
                    onClick={() => copyText("phone", student.phone!)}
                    className="folio-pill min-h-[36px] rounded-xl px-2.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
                  >
                    {copiedKey === "phone" ? "Copied" : student.phone}
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={savingCard}
                  className="folio-pill flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span>{savingCard ? "Saving card..." : "Save yearbook card (PNG)"}</span>
                  <span>↓</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onJumpToPlay("compare", student);
                  }}
                  className="folio-pill flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
                >
                  <span>Compare {meId && meId !== student.id ? "with me" : "with someone"}</span>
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
                  <span>FLAMES for {student.name.split(" ")[0]}</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Right Info */}
            <div className="flex min-w-0 flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["CGPA", student.cgpa ?? "—"],
                  ["Branch Rank", student.rank ? `#${student.rank}` : "—"],
                  ["Blood", student.bloodGroupClean ?? student.bloodGroup ?? "—"],
                  ["PUC", student.pucBranch ?? "—"],
                ].map(([label, val]) => (
                  <div key={String(label)} className="folio-card min-w-0 rounded-xl p-3">
                    <div className="truncate font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">{label}</div>
                    <div className="mt-0.5 truncate font-display text-xl sm:text-2xl">{val}</div>
                  </div>
                ))}
              </div>

              {gpaValues.some((v) => v !== null) ? (
                <div className="folio-card rounded-2xl p-4">
                  <h2 className="mb-2 font-mono-tech text-xs text-[var(--ink-muted)]">Grades from P1 to E4</h2>
                  <LineChartSvg
                    labels={gpaLabels}
                    series={[{ id: student.id, label: student.name, values: gpaValues }]}
                    height={165}
                    ariaLabel={`Semester grades for ${student.name}`}
                  />
                </div>
              ) : null}

              <div className="folio-card rounded-2xl p-4">
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 text-xs sm:grid-cols-2">
                  {[
                    ["Branch", student.branchFull ?? student.branch],
                    [
                      "Classrooms",
                      `${student.classP1 ?? "—"} → ${student.classP2 ?? "—"} (${getAb1Floor(student.classP2)})`,
                    ],
                    ["Father", student.father],
                    ["Mother", student.mother],
                    ["Hometown", `${student.mandal ?? "—"}, ${student.district ?? "—"}${student.pinCode ? ` (${student.pinCode})` : ""}`],
                    ["High School", student.school],
                    ["10th Board / Hall Ticket", `${student.sscBoardClean ?? student.sscBoard ?? "—"} · ${student.ssc ?? "—"}`],
                    ["CET Hall Ticket / Category", `${student.cetHtNo ?? "—"} · ${student.caste ?? "—"}`],
                    [
                      "Alt / Parent Phone",
                      `${student.phone2 && student.phone2 !== student.phone ? student.phone2 : "—"} / ${student.parentPhone ?? "—"}`,
                    ],
                    ["Address", student.address ?? student.formattedAddress],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="border-b border-[var(--border)] pb-1.5">
                      <dt className="font-mono-tech text-[10px] text-[var(--ink-faint)]">{k}</dt>
                      <dd className="mt-0.5 break-words font-medium text-[var(--ink)]">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {familyPeers.length > 0 ? (
                <div className="folio-card rounded-2xl p-3.5">
                  <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">Same parent contact: </span>
                  {familyPeers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectStudent(p)}
                      className="ml-1 font-medium text-[var(--accent)] hover:underline"
                    >
                      {p.name} ({p.id})
                    </button>
                  ))}
                </div>
              ) : null}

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
                      Classmates ({student.classP2 ?? student.classP1})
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
                    <h3 className="mb-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      Same mandal or school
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
        </div>
      ) : null}
    </dialog>
  );
}
