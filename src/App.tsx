import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "./components/Navbar";
import { SpotlightSearch } from "./components/SpotlightSearch";
import { StudentDossierDialog } from "./components/StudentDossierDialog";
import { FilmModeProvider, useFilmMode } from "./hooks/useFilmMode";
import { HomePulse } from "./pages/HomePulse";
import type { RouteId, Student } from "./types/student";
import { loadStudents } from "./utils/data";

const DirectoryPage = lazy(() =>
  import("./pages/DirectoryPage").then((m) => ({ default: m.DirectoryPage }))
);
const BirthdaysPage = lazy(() =>
  import("./pages/BirthdaysPage").then((m) => ({ default: m.BirthdaysPage }))
);
const InsightsPage = lazy(() =>
  import("./pages/InsightsPage").then((m) => ({ default: m.InsightsPage }))
);
const FlamesPage = lazy(() =>
  import("./pages/FlamesPage").then((m) => ({ default: m.FlamesPage }))
);
const TwinStudioPage = lazy(() =>
  import("./pages/TwinStudioPage").then((m) => ({ default: m.TwinStudioPage }))
);
const ConnectPage = lazy(() =>
  import("./pages/ConnectPage").then((m) => ({ default: m.ConnectPage }))
);
const SamanthaPage = lazy(() =>
  import("./pages/SamanthaPage").then((m) => ({ default: m.SamanthaPage }))
);

const ROUTE_TITLES: Record<RouteId, string> = {
  pulse: "Pulse | R20 Archive",
  directory: "Search Directory | R20 Archive",
  birthdays: "Birthdays | R20 Archive",
  insights: "Insights & Atlas | R20 Archive",
  flames: "FLAMES Universe | R20 Archive",
  twins: "Twin Studio | R20 Archive",
  connect: "Six Degrees & Connect | R20 Archive",
  chat: "Samantha Copilot | R20 Archive",
};

function ArchiveShell() {
  const { toggleMode } = useFilmMode();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteId>("pulse");
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [dossierStudent, setDossierStudent] = useState<Student | null>(null);

  const [focusedStudent, setFocusedStudent] = useState<Student | null>(null);
  const [pairA, setPairA] = useState<Student | null>(null);
  const [pairB, setPairB] = useState<Student | null>(null);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    loadStudents()
      .then((list) => {
        setStudents(list);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load R20 dataset");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpotlightOpen(true);
      } else if (!typing && e.key === "/") {
        e.preventDefault();
        setSpotlightOpen(true);
      } else if (!typing && e.key.toLowerCase() === "t") {
        e.preventDefault();
        toggleMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMode]);

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }, []);

  const handleJumpAction = useCallback(
    (targetRoute: RouteId, student: Student) => {
      if (targetRoute === "connect") {
        setPairA(student);
        const peer = students.find((s) => s.id !== student.id && s.branch === student.branch) ?? students[0];
        setPairB(peer ?? null);
      } else {
        setFocusedStudent(student);
      }
      navigate(targetRoute);
    },
    [navigate, students]
  );

  const handleComparePair = useCallback(
    (a: Student, b: Student) => {
      setPairA(a);
      setPairB(b);
      navigate("connect");
    },
    [navigate]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="film-grain" aria-hidden="true" />
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        activeRoute={route}
        onNavigate={navigate}
        onOpenSpotlight={() => setSpotlightOpen(true)}
      />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-6 outline-none sm:px-6 sm:py-8"
      >
        {loading ? (
          <div className="folio-card flex min-h-[50dvh] flex-col items-center justify-center rounded-3xl p-8 text-center">
            <div className="font-display text-3xl">Developing R20 Film Archive...</div>
            <p className="mt-2 font-mono-tech text-xs text-[var(--ink-muted)]">
              Loading 1,082 student dossiers &amp; 303 celebrity embeddings
            </p>
          </div>
        ) : error ? (
          <div className="folio-card rounded-3xl p-8 text-center">
            <h1 className="font-display text-3xl">Archive Load Error</h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">{error}</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {route === "pulse" ? (
                <HomePulse
                  students={students}
                  onSelectStudent={setDossierStudent}
                  onNavigate={navigate}
                  onOpenSpotlight={() => setSpotlightOpen(true)}
                />
              ) : (
                <Suspense
                  fallback={
                    <div className="folio-card flex min-h-[36dvh] items-center justify-center rounded-3xl p-8 font-mono-tech text-xs text-[var(--ink-muted)]">
                      Loading reel section...
                    </div>
                  }
                >
                  {route === "directory" ? (
                    <DirectoryPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "birthdays" ? (
                    <BirthdaysPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "insights" ? (
                    <InsightsPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "flames" ? (
                    <FlamesPage
                      students={students}
                      initialStudent={focusedStudent}
                      onSelectStudent={setDossierStudent}
                      onComparePair={handleComparePair}
                    />
                  ) : route === "twins" ? (
                    <TwinStudioPage
                      students={students}
                      initialStudent={focusedStudent}
                      onSelectStudent={setDossierStudent}
                    />
                  ) : route === "connect" ? (
                    <ConnectPage
                      students={students}
                      initialStudentA={pairA}
                      initialStudentB={pairB}
                      onSelectStudent={setDossierStudent}
                    />
                  ) : (
                    <SamanthaPage students={students} onSelectStudent={setDossierStudent} />
                  )}
                </Suspense>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <footer className="mt-12 border-t border-[var(--border)] py-6 text-center font-mono-tech text-xs text-[var(--ink-muted)]">
        R20 Archive · Press <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5">⌘K</kbd> to search · Press{" "}
        <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5">T</kbd> to flip B&amp;W / Color film
      </footer>

      <SpotlightSearch
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        students={students}
        onSelectStudent={setDossierStudent}
      />

      <StudentDossierDialog
        student={dossierStudent}
        allStudents={students}
        onClose={() => setDossierStudent(null)}
        onSelectStudent={setDossierStudent}
        onJumpAction={handleJumpAction}
      />
    </MotionConfig>
  );
}

export function App() {
  return (
    <FilmModeProvider>
      <ArchiveShell />
    </FilmModeProvider>
  );
}

export default App;
