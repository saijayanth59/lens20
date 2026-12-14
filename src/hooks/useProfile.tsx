import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Student } from "../types/student";

const STORAGE_KEY = "bros-me-id";

interface MeContextValue {
  meId: string | null;
  me: Student | null;
  setMeId: (id: string | null) => void;
}

const MeContext = createContext<MeContextValue | null>(null);

export function MeProvider({
  students,
  children,
}: {
  students: Student[];
  children: ReactNode;
}) {
  const [meId, setMeIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const setMeId = useCallback((id: string | null) => {
    setMeIdState(id);
    try {
      if (id) localStorage.setItem(STORAGE_KEY, id);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setMeIdState(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const me = meId ? students.find((s) => s.id === meId) ?? null : null;

  return (
    <MeContext.Provider value={{ meId, me, setMeId }}>
      {children}
    </MeContext.Provider>
  );
}

export function useMe() {
  const ctx = useContext(MeContext);
  if (!ctx) throw new Error("useMe must be used inside MeProvider");
  return ctx;
}
