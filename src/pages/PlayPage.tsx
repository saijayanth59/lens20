import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import type { Student } from "../types/student";
import { ConnectPage } from "./ConnectPage";
import { FlamesPage } from "./FlamesPage";
import { QuizPage } from "./QuizPage";
import { TwinStudioPage } from "./TwinStudioPage";

interface PlayPageProps {
  students: Student[];
  initialTab?: "flames" | "twins" | "compare" | "quiz";
  focusedStudent: Student | null;
  pairA: Student | null;
  pairB: Student | null;
  onSelectStudent: (s: Student) => void;
  onComparePair: (a: Student, b: Student) => void;
}

export function PlayPage({
  students,
  initialTab = "flames",
  focusedStudent,
  pairA,
  pairB,
  onSelectStudent,
  onComparePair,
}: PlayPageProps) {
  const [tab, setTab] = useState<"flames" | "twins" | "compare" | "quiz">(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const tabs = [
    ["flames", "FLAMES"],
    ["twins", "Lookalikes & Faces"],
    ["compare", "Connections & Rooms"],
    ["quiz", "Guess Who?"],
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Play</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            FLAMES, celebrity and campus lookalikes, connections, and guessing games.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Play modes"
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
                    layoutId="play-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                  />
                ) : null}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {tab === "flames" ? (
            <FlamesPage
              students={students}
              initialStudent={focusedStudent}
              onSelectStudent={onSelectStudent}
              onComparePair={(a, b) => {
                onComparePair(a, b);
                setTab("compare");
              }}
            />
          ) : tab === "twins" ? (
            <TwinStudioPage
              students={students}
              initialStudent={focusedStudent}
              onSelectStudent={onSelectStudent}
            />
          ) : tab === "compare" ? (
            <ConnectPage
              students={students}
              initialStudentA={pairA}
              initialStudentB={pairB}
              onSelectStudent={onSelectStudent}
            />
          ) : (
            <QuizPage students={students} onSelectStudent={onSelectStudent} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
