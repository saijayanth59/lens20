import { motion } from "framer-motion";
import {
  Activity,
  Cake,
  Camera,
  Command,
  Compass,
  Film,
  Flame,
  MessageSquareHeart,
  Network,
  Palette,
  Search,
} from "lucide-react";
import type { ComponentType } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import type { RouteId } from "../types/student";

export const NAV_ITEMS: { id: RouteId; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "pulse", label: "Pulse", icon: Activity },
  { id: "directory", label: "Search", icon: Search },
  { id: "birthdays", label: "Birthdays", icon: Cake },
  { id: "insights", label: "Insights", icon: Compass },
  { id: "flames", label: "Flames", icon: Flame },
  { id: "twins", label: "Twins", icon: Camera },
  { id: "connect", label: "Connect", icon: Network },
  { id: "chat", label: "Samantha", icon: MessageSquareHeart },
];

interface NavbarProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  onOpenSpotlight: () => void;
}

export function Navbar({ activeRoute, onNavigate, onOpenSpotlight }: NavbarProps) {
  const { mode, toggleMode } = useFilmMode();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-xl">
      <div className="film-sprockets opacity-50" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:flex-nowrap">
        <button
          type="button"
          onClick={() => onNavigate("pulse")}
          className="group flex shrink-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-sm transition-transform group-hover:rotate-6">
            <Film className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          </div>
          <div>
            <div className="font-display text-xl leading-none tracking-tight sm:text-2xl">R20 Archive</div>
            <div className="hidden font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[var(--ink-muted)] xl:block">
              {mode === "bw" ? "35mm Silver Gelatin" : "Technicolor Prism"}
            </div>
          </div>
        </button>

        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center gap-0.5 overflow-x-auto pb-1 lg:order-2 lg:w-auto lg:min-w-0 lg:overflow-visible lg:pb-0"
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
                className={`relative inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 ${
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
            onClick={onOpenSpotlight}
            className="folio-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono-tech transition hover:bg-[var(--surface-hover)]"
            aria-label="Open Spotlight search"
          >
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            <span className="hidden xl:inline">Spotlight</span>
            <kbd className="inline-flex items-center gap-0.5 rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
              <Command className="h-2.5 w-2.5" aria-hidden="true" />K
            </kbd>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={mode === "color"}
            aria-label={mode === "bw" ? "Switch to Technicolor mode" : "Switch to Nostalgic Black and White mode"}
            onClick={(e) => toggleMode({ x: e.clientX, y: e.clientY })}
            className="group relative inline-flex min-h-[34px] items-center gap-1.5 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 text-xs font-mono-tech font-medium whitespace-nowrap shadow-sm transition hover:scale-[1.02] active:scale-[0.98]"
          >
            <Palette
              className={`h-3.5 w-3.5 transition-transform duration-500 ${
                mode === "color" ? "rotate-180 text-[var(--accent)]" : "text-[var(--ink)]"
              }`}
              aria-hidden="true"
            />
            <span>{mode === "bw" ? "B&W FILM" : "COLOR"}</span>
            <span
              className={`h-2 w-2 rounded-full transition-colors ${
                mode === "color"
                  ? "bg-gradient-to-tr from-[#ff4d8d] via-[#8b5cf6] to-[#06b6d4]"
                  : "bg-[var(--ink)]"
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
