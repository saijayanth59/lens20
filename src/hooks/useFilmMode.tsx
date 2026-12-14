import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { FilmMode } from "../types/student";

interface FilmModeContextValue {
  mode: FilmMode;
  toggleMode: (origin?: { x: number; y: number }) => void;
  setMode: (next: FilmMode, origin?: { x: number; y: number }) => void;
}

const FilmModeContext = createContext<FilmModeContextValue | null>(null);

const STORAGE_KEY = "r20-film-mode";

function getInitialMode(): FilmMode {
  if (typeof window === "undefined") return "bw";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "color" || saved === "bw") return saved;
  } catch {
    // ignore storage access issues
  }
  return "bw";
}

function applyThemeToDom(mode: FilmMode) {
  document.documentElement.dataset.theme = mode;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", mode === "bw" ? "light" : "dark");
  }
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage quota errors
  }
}

export function FilmModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<FilmMode>(getInitialMode);

  useEffect(() => {
    applyThemeToDom(mode);
  }, [mode]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === "bw" || e.newValue === "color")) {
        setModeState(e.newValue);
        applyThemeToDom(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setMode = useCallback((next: FilmMode, origin?: { x: number; y: number }) => {
    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? 32;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.style.setProperty("--vt-x", `${x}px`);
    root.style.setProperty("--vt-y", `${y}px`);
    root.style.setProperty("--vt-r", `${endRadius}px`);

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (!doc.startViewTransition || prefersReduced) {
      applyThemeToDom(next);
      setModeState(next);
      return;
    }

    root.classList.add("theme-transitioning");
    const transition = doc.startViewTransition(() => {
      applyThemeToDom(next);
      setModeState(next);
    });
    transition.finished.finally(() => {
      root.classList.remove("theme-transitioning");
    });
  }, []);

  const toggleMode = useCallback(
    (origin?: { x: number; y: number }) => {
      setMode(mode === "bw" ? "color" : "bw", origin);
    },
    [mode, setMode]
  );

  return (
    <FilmModeContext.Provider value={{ mode, toggleMode, setMode }}>
      {children}
    </FilmModeContext.Provider>
  );
}

export function useFilmMode() {
  const ctx = useContext(FilmModeContext);
  if (!ctx) throw new Error("useFilmMode must be used inside FilmModeProvider");
  return ctx;
}
