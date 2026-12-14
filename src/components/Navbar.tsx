import { motion } from "framer-motion";
import {
  Cake,
  Compass,
  Flame,
  Home,
  Image as ImageIcon,
  MessageCircle,
  Palette,
  Search,
  User,
} from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import { usePhotoSource } from "../hooks/usePhotoSource";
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
          className="order-3 flex w-full items-center gap-0.5 overflow-x-auto pb-1 lg:order-2 lg:w-auto lg:overflow-visible lg:pb-0"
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
                className={`relative isolate inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors active:scale-95 ${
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
            onClick={onOpenPhotos}
            title={
              localCount > 0
                ? `${localCount} student photos loaded locally`
                : remoteStatus === "online"
                  ? "Remote photos connected"
                  : "Photos missing (404) — click to load local folder or mirror"
            }
            className="folio-pill inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[11px] transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            <ImageIcon
              className={`h-3.5 w-3.5 ${photosActive ? "text-[var(--accent)]" : "text-[var(--ink-muted)]"}`}
              aria-hidden="true"
            />
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                photosActive ? "bg-emerald-500" : "bg-amber-500"
              }`}
              aria-hidden="true"
            />
            <span className="hidden xl:inline">{localCount > 0 ? `${localCount}` : "Photos"}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPickMe}
            title={me ? `Signed in locally as ${me.name}` : "Pick yourself"}
            className="folio-pill inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            <User className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span className="max-w-[78px] truncate">
              {me ? me.name.split(" ")[0] : "Who?"}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSpotlight}
            aria-label="Quick search"
            className="folio-pill inline-flex min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[11px] transition hover:bg-[var(--surface-hover)] active:scale-95"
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
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 font-mono-tech text-[11px] font-medium whitespace-nowrap transition hover:bg-[var(--surface-hover)] active:scale-95"
          >
            <Palette
              className={`h-3.5 w-3.5 ${mode === "color" ? "text-[var(--accent)]" : "text-[var(--ink)]"}`}
              aria-hidden="true"
            />
            <span>{mode === "bw" ? "B&W" : "Color"}</span>
          </button>
        </div>
      </div>

      {/* Scroll Progress Indicator */}
      <div className="scroll-progress-bar" aria-hidden="true" />
    </header>
  );
}
