import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "./components/Navbar";
import { PhotoSourceDialog } from "./components/PhotoSourceDialog";
import { SpotlightSearch } from "./components/SpotlightSearch";
import { StudentDossierDialog } from "./components/StudentDossierDialog";
import { FilmModeProvider, useFilmMode } from "./hooks/useFilmMode";
import { PhotoSourceProvider } from "./hooks/usePhotoSource";
import { MeProvider, useMe } from "./hooks/useProfile";
import { HomePage } from "./pages/HomePage";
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
const PlayPage = lazy(() =>
  import("./pages/PlayPage").then((m) => ({ default: m.PlayPage }))
);
const SamanthaPage = lazy(() =>
  import("./pages/SamanthaPage").then((m) => ({ default: m.SamanthaPage }))
);

const ROUTE_TITLES: Record<RouteId, string> = {
  home: "bros · R20",
  directory: "Search · bros",
  birthdays: "Birthdays · bros",
  insights: "Insights · bros",
  play: "Play · bros",
  chat: "Samantha · bros",
};

function ArchiveShell({ students, loading, error }: { students: Student[]; loading: boolean; error: string | null }) {
  const { toggleMode } = useFilmMode();
  const { me, setMeId } = useMe();

  const [route, setRoute] = useState<RouteId>("home");
  const [spotlightMode, setSpotlightMode] = useState<"inspect" | "pick-me" | null>(null);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [dossierStudent, setDossierStudent] = useState<Student | null>(null);
  const [showBackTop, setShowBackTop] = useState(false);

  const [playTab, setPlayTab] = useState<"flames" | "twins" | "compare">("flames");
  const [focusedStudent, setFocusedStudent] = useState<Student | null>(null);
  const [pairA, setPairA] = useState<Student | null>(null);
  const [pairB, setPairB] = useState<Student | null>(null);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
        setSpotlightMode("inspect");
      } else if (!typing && e.key === "/") {
        e.preventDefault();
        setSpotlightMode("inspect");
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

  const handleJumpToPlay = useCallback(
    (tab: "flames" | "twins" | "compare", student: Student) => {
      setPlayTab(tab);
      if (tab === "compare") {
        if (me && me.id !== student.id) {
          setPairA(me);
          setPairB(student);
        } else {
          setPairA(student);
          const peer = students.find((s) => s.id !== student.id && s.branch === student.branch) ?? students[0];
          setPairB(peer ?? null);
        }
      } else {
        setFocusedStudent(student);
      }
      navigate("play");
    },
    [me, navigate, students]
  );

  const handleComparePair = useCallback(
    (a: Student, b: Student) => {
      setPairA(a);
      setPairB(b);
      setPlayTab("compare");
      navigate("play");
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
        onOpenSpotlight={() => setSpotlightMode("inspect")}
        onOpenPickMe={() => setSpotlightMode("pick-me")}
        onOpenPhotos={() => setPhotosOpen(true)}
      />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-6 outline-none sm:px-6 sm:py-8"
      >
        {loading ? (
          <div className="folio-card flex min-h-[45dvh] items-center justify-center rounded-3xl p-8 text-sm text-[var(--ink-muted)]">
            Loading R20...
          </div>
        ) : error ? (
          <div className="folio-card rounded-3xl p-8 text-center">
            <h1 className="font-display text-3xl">Could not load data</h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">{error}</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {route === "home" ? (
                <HomePage
                  students={students}
                  onSelectStudent={setDossierStudent}
                  onNavigate={navigate}
                  onOpenPickMe={() => setSpotlightMode("pick-me")}
                  onJumpToPlay={handleJumpToPlay}
                />
              ) : (
                <Suspense
                  fallback={
                    <div className="folio-card flex min-h-[30dvh] items-center justify-center rounded-3xl p-8 font-mono-tech text-xs text-[var(--ink-muted)]">
                      Loading...
                    </div>
                  }
                >
                  {route === "directory" ? (
                    <DirectoryPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "birthdays" ? (
                    <BirthdaysPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "insights" ? (
                    <InsightsPage students={students} onSelectStudent={setDossierStudent} />
                  ) : route === "play" ? (
                    <PlayPage
                      students={students}
                      initialTab={playTab}
                      focusedStudent={focusedStudent}
                      pairA={pairA}
                      pairB={pairB}
                      onSelectStudent={setDossierStudent}
                      onComparePair={handleComparePair}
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

      <footer className="mt-10 border-t border-[var(--border)] py-5 text-center font-mono-tech text-[11px] text-[var(--ink-muted)]">
        bros · r20 · <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5">⌘K</kbd> search ·{" "}
        <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5">T</kbd> b&amp;w / color
      </footer>

      {/* Floating Back-to-Top with @starting-style discrete reveal */}
      <button
        type="button"
        hidden={!showBackTop}
        onClick={(e) => {
          e.currentTarget.blur();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        aria-label="Scroll back to top"
        className="back-to-top folio-card fixed bottom-5 right-5 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full shadow-lg hover:bg-[var(--surface-hover)] active:scale-95"
      >
        <ArrowUp className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
      </button>

      <SpotlightSearch
        open={spotlightMode !== null}
        mode={spotlightMode ?? "inspect"}
        onClose={() => setSpotlightMode(null)}
        students={students}
        onSelectStudent={(s) => {
          if (spotlightMode === "pick-me") {
            setMeId(s.id);
          } else {
            setDossierStudent(s);
          }
        }}
      />

      <PhotoSourceDialog open={photosOpen} onClose={() => setPhotosOpen(false)} />

      <StudentDossierDialog
        student={dossierStudent}
        allStudents={students}
        onClose={() => setDossierStudent(null)}
        onSelectStudent={setDossierStudent}
        onJumpToPlay={handleJumpToPlay}
        onOpenPhotos={() => setPhotosOpen(true)}
      />
    </MotionConfig>
  );
}

export function App() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadStudents()
      .then((list) => {
        setStudents(list);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load data");
        setLoading(false);
      });
  }, []);

  return (
    <FilmModeProvider>
      <PhotoSourceProvider>
        <MeProvider students={students}>
          <ArchiveShell students={students} loading={loading} error={error} />
        </MeProvider>
      </PhotoSourceProvider>
    </FilmModeProvider>
  );
}

export default App;
