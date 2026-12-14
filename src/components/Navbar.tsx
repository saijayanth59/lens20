import { motion } from "framer-motion";
import {
  Cake,
  Compass,
  Flame,
  Home,
  MessageCircle,
  Palette,
  Search,
  User,
} from "lucide-react";
import type { ComponentType } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import { useMe } from "../hooks/useProfile";
import type { RouteId } from "../types/student";

export const NAV_ITEMS: { id: RouteId; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "directory", label: "Search", icon: Search },
  { id: "birthdays", label: "Birthdays", icon: Cake },
  { id: "insights", label: "Insights", icon: Compass },
  { id: "play", label: "Play", icon: Flame },
  { id: "chat", label: "Samantha", icon: MessageCircle },
];

interface NavbarProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  onOpenSpotlight: () => void;
  onOpenPickMe: () => void;
}

export function Navbar({
  activeRoute,
  onNavigate,
  onOpenSpotlight,
  onOpenPickMe,
}: NavbarProps) {
  const { mode, toggleMode } = useFilmMode();
  const { me } = useMe();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:flex-nowrap">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex shrink-0 items-baseline gap-2 text-left"
        >
          <span className="font-display text-3xl leading-none tracking-tight">bros</span>
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">r20</span>
        </button>

        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 lg:order-2 lg:w-auto lg:overflow-visible lg:pb-0"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active ? "text-[var(--accent-contrast)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                  />
                ) : null}
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
          <button
            type="button"
            onClick={onOpenPickMe}
            title={me ? `Signed in locally as ${me.name}` : "Pick yourself for a personalized view"}
            className="folio-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-hover)]"
          >
            <User className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span className="max-w-[90px] truncate">
              {me ? me.name.split(" ")[0] : "Who are you?"}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSpotlight}
            aria-label="Quick search"
            className="folio-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[11px] hover:bg-[var(--surface-hover)]"
          >
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            <span className="hidden sm:inline text-[var(--ink-muted)]">⌘K</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={mode === "color"}
            aria-label={mode === "bw" ? "Switch to Color mode" : "Switch to Black and White film mode"}
            onClick={(e) => toggleMode({ x: e.clientX, y: e.clientY })}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 font-mono-tech text-[11px] font-medium whitespace-nowrap transition hover:bg-[var(--surface-hover)]"
          >
            <Palette
              className={`h-3.5 w-3.5 ${mode === "color" ? "text-[var(--accent)]" : "text-[var(--ink)]"}`}
              aria-hidden="true"
            />
            <span>{mode === "bw" ? "B&W" : "Color"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
