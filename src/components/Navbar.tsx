import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { useMe } from "../hooks/useProfile";
import type { RouteId } from "../types/student";

export const NAV_ITEMS: { id: RouteId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "directory", label: "Search" },
  { id: "birthdays", label: "Birthdays" },
  { id: "insights", label: "Insights" },
  { id: "play", label: "Play" },
  { id: "chat", label: "Samantha" },
];

interface NavbarProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  onOpenSpotlight: () => void;
  onOpenPickMe: () => void;
  onOpenPhotos: () => void;
}

export function Navbar({
  activeRoute,
  onNavigate,
  onOpenSpotlight,
  onOpenPickMe,
  onOpenPhotos,
}: NavbarProps) {
  const { mode, toggleMode } = useFilmMode();
  const { me } = useMe();
  const { localCount, remoteStatus } = usePhotoSource();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const hasNativeScrollTimeline =
      typeof CSS !== "undefined" && CSS.supports?.("animation-timeline", "scroll()");
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      if (!hasNativeScrollTimeline) {
        const scrollable = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        document.documentElement.style.setProperty(
          "--scroll-progress",
          String(Math.min(1, y / scrollable))
        );
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const photosActive = localCount > 0 || remoteStatus === "online";

  return (
    <header
      data-scrolled={scrolled}
      className={`site-header sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur-md ${
        scrolled ? "py-1.5" : "py-2.5"
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:flex-nowrap">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex shrink-0 items-baseline gap-2 text-left transition-transform active:scale-95"
        >
          <span
            className={`font-display leading-none tracking-tight transition-all duration-200 ${
              scrolled ? "text-2xl" : "text-3xl"
            }`}
          >
            bros
          </span>
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">r20</span>
        </button>

        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center justify-between gap-0.5 overflow-x-auto pb-1 sm:justify-start lg:order-2 lg:w-auto lg:overflow-visible lg:pb-0"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative isolate inline-flex shrink-0 items-center rounded-full px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors active:scale-95 sm:px-3 sm:py-1.5 sm:text-xs ${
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
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
          <button
            type="button"
            onClick={onOpenPhotos}
            title={
              localCount > 0
                ? `${localCount} student photos loaded locally`
                : remoteStatus === "online"
                  ? "Remote photos connected"
                  : "Photos unavailable remotely — click to load folder or mirror"
            }
            className="folio-pill inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[11px] transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                photosActive ? "bg-emerald-500" : "bg-amber-500"
              }`}
              aria-hidden="true"
            />
            <span>{localCount > 0 ? `${localCount} photos` : "Photos"}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPickMe}
            title={me ? `Signed in locally as ${me.name}` : "Pick yourself"}
            className="folio-pill inline-flex min-h-[32px] items-center rounded-full px-3 py-1 text-xs font-medium transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            <span className="max-w-[82px] truncate">
              {me ? me.name.split(" ")[0] : "Who?"}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSpotlight}
            aria-label="Quick search"
            className="folio-pill inline-flex min-h-[32px] items-center rounded-full px-2.5 py-1 font-mono-tech text-[11px] text-[var(--ink-muted)] transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            ⌘K
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={mode === "color"}
            aria-label={mode === "bw" ? "Switch to Color" : "Switch to Black and White"}
            onClick={(e) => toggleMode({ x: e.clientX, y: e.clientY })}
            className="inline-flex min-h-[32px] items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 font-mono-tech text-[11px] font-medium whitespace-nowrap transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            {mode === "bw" ? "B&W" : "Color"}
          </button>
        </div>
      </div>

      <div className="scroll-progress-bar" aria-hidden="true" />
    </header>
  );
}
