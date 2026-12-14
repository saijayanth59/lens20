import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, UserCheck, X } from "lucide-react";
import type { Student } from "../types/student";
import { attachLightDismissFallback, closeModalAnimated } from "../utils/dialog";
import { StudentAvatar } from "./StudentAvatar";

interface SpotlightSearchProps {
  open: boolean;
  mode: "inspect" | "pick-me";
  onClose: () => void;
  students: Student[];
  onSelectStudent: (student: Student) => void;
}

export function SpotlightSearch({
  open,
  mode,
  onClose,
  students,
  onSelectStudent,
}: SpotlightSearchProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const handleClose = useCallback(async () => {
    await closeModalAnimated(dialogRef.current);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setQuery("");
      setActiveIdx(0);
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      closeModalAnimated(dialog);
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      handleClose();
    };
    dialog.addEventListener("cancel", onCancel);
    const cleanupLight = attachLightDismissFallback(dialog, handleClose);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      cleanupLight();
    };
  }, [handleClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students.slice(0, 10);
    const matches: { s: Student; score: number }[] = [];
    for (const s of students) {
      let score = 0;
      const id = s.id.toLowerCase();
      const name = s.name.toLowerCase();
      if (id === q) score = 100;
      else if (id.includes(q)) score = 75;
      else if (name.startsWith(q)) score = 70;
      else if (name.includes(q)) score = 50;
      else if (
        (s.mandal?.toLowerCase().includes(q) ?? false) ||
        (s.district?.toLowerCase().includes(q) ?? false) ||
        (s.school?.toLowerCase().includes(q) ?? false) ||
        (s.branch?.toLowerCase().includes(q) ?? false) ||
        (s.phone?.includes(q) ?? false) ||
        (s.bloodGroupClean?.toLowerCase() === q)
      ) {
        score = 30;
      }
      if (score > 0) matches.push({ s, score });
    }
    matches.sort((a, b) => b.score - a.score || (b.s.cgpa ?? 0) - (a.s.cgpa ?? 0));
    return matches.slice(0, 16).map((m) => m.s);
  }, [query, students]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const choose = async (student: Student) => {
    await closeModalAnimated(dialogRef.current);
    onClose();
    onSelectStudent(student);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="spotlight-heading"
      className="native-modal !max-w-xl overflow-hidden"
    >
      <div className="flex flex-col">
        <h1 id="spotlight-heading" className="sr-only">
          {mode === "pick-me" ? "Choose your own student profile" : "Search students"}
        </h1>
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
          {mode === "pick-me" ? (
            <UserCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          ) : (
            <Search className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          )}
          <label htmlFor="spotlight-input" className="sr-only">
            Search by name, R20 ID, mandal, or phone
          </label>
          <input
            ref={inputRef}
            id="spotlight-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[activeIdx]) {
                e.preventDefault();
                choose(results[activeIdx]);
              }
            }}
            placeholder={
              mode === "pick-me"
                ? "Who are you? Type your name or R20 ID..."
                : "Find a bro by name, R20 ID, mandal, blood group..."
            }
            className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="folio-pill flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="panel-scroll max-h-[58dvh] divide-y divide-[var(--border)]">
          {results.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
              Nothing for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => choose(s)}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                  idx === activeIdx ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-2)]"
                }`}
              >
                <StudentAvatar id={s.id} name={s.name} className="h-10 w-10 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[var(--ink)]">{s.name}</div>
                  <div className="truncate font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {s.id} · {s.branch ?? "—"} · {s.mandal ?? "—"}, {s.district ?? "—"}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </dialog>
  );
}
