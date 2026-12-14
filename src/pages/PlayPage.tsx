import { AnimatePresence, motion } from "framer-motion";
import { Flame, Network, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import type { Student } from "../types/student";
import { ConnectPage } from "./ConnectPage";
import { FlamesPage } from "./FlamesPage";
import { TwinStudioPage } from "./TwinStudioPage";

interface PlayPageProps {
  students: Student[];
  initialTab?: "flames" | "twins" | "compare";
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
  const [tab, setTab] = useState<"flames" | "twins" | "compare">(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Play</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            FLAMES, celebrity &amp; campus lookalikes, Polaroid snap, and two-person compare.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["flames", "FLAMES", Flame],
              ["twins", "Lookalikes", Sparkles],
              ["compare", "Compare Two", Network],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative isolate inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active ? "text-[var(--accent-contrast)]" : "folio-pill hover:bg-[var(--surface-hover)]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="play-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                  />
                ) : null}
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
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
          ) : (
            <ConnectPage
              students={students}
              initialStudentA={pairA}
              initialStudentB={pairB}
              onSelectStudent={onSelectStudent}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
