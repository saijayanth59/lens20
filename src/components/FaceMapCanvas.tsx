import { useEffect, useRef, useState } from "react";
import type { Student } from "../types/student";
import type { FacePcaResult } from "../utils/faceMath";

interface FaceMapCanvasProps {
  pca: FacePcaResult;
  students: Student[];
  highlightId?: string | null;
  colorBy: "branch" | "gender";
  showCelebs: boolean;
  onSelectStudent: (s: Student) => void;
}

const BRANCH_COLORS: Record<string, string> = {
  CSE: "#f45b84",
  ECE: "#7c6bf2",
  EEE: "#22b8cf",
  GONE: "#78809b",
  CIVIL: "#f59f00",
  MECH: "#20c997",
  CHEM: "#e64980",
  MME: "#5c7cfa",
};

export function FaceMapCanvas({
  pca,
  students,
  highlightId = null,
  colorBy,
  showCelebs,
  onSelectStudent,
}: FaceMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
    moved: false,
  });
  const [hovered, setHovered] = useState<{ label: string; sub: string; x: number; y: number; student?: Student } | null>(
    null
  );

  const studentMap = new Map(students.map((s) => [s.id, s]));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 680;
    const h = rect.height || 380;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue("--ink").trim() || "#121210";
    const inkMuted = cs.getPropertyValue("--ink-muted").trim() || "#666";
    const border = cs.getPropertyValue("--border").trim() || "rgba(0,0,0,0.12)";
    const accent = cs.getPropertyValue("--accent").trim() || "#121210";
    const isBw = document.documentElement.dataset.theme !== "color";

    const toScreen = (nx: number, ny: number) => ({
      sx: w / 2 + (nx * (w * 0.42) + pan.x) * zoom,
      sy: h / 2 + (-ny * (h * 0.42) + pan.y) * zoom,
    });

    // Subtle crosshairs
    const origin = toScreen(0, 0);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(0, origin.sy);
    ctx.lineTo(w, origin.sy);
    ctx.moveTo(origin.sx, 0);
    ctx.lineTo(origin.sx, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Student dots
    for (const pt of pca.points) {
      const s = studentMap.get(pt.id);
      if (!s) continue;
      const { sx, sy } = toScreen(pt.x, pt.y);
      if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;

      const isHl = highlightId === pt.id;
      let fill = accent;
      if (!isBw) {
        fill =
          colorBy === "gender"
            ? s.gender === "MALE"
              ? "#7c6bf2"
              : "#f45b84"
            : BRANCH_COLORS[s.branch ?? ""] ?? accent;
      } else {
        fill =
          colorBy === "gender"
            ? s.gender === "MALE"
              ? "#121210"
              : "#7a756c"
            : ink;
      }

      ctx.beginPath();
      ctx.arc(sx, sy, isHl ? 6 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.globalAlpha = isHl ? 1 : 0.72;
      ctx.fill();
      if (isHl) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Celebrity pins
    if (showCelebs) {
      ctx.globalAlpha = 0.85;
      ctx.font = "10px monospace";
      for (const c of pca.celebPoints) {
        const { sx, sy } = toScreen(c.x, c.y);
        if (sx < 10 || sx > w - 10 || sy < 10 || sy > h - 10) continue;
        ctx.strokeStyle = inkMuted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(sx - 2.5, sy - 2.5, 5, 5);
        ctx.stroke();
      }
    }

    ctx.restore();
  }, [pca, students, highlightId, colorBy, showCelebs, zoom, pan, studentMap]);

  const toScreenCoords = (nx: number, ny: number, w: number, h: number) => ({
    sx: w / 2 + (nx * (w * 0.42) + pan.x) * zoom,
    sy: h / 2 + (-ny * (h * 0.42) + pan.y) * zoom,
  });

  const hitTest = (px: number, py: number, w: number, h: number) => {
    let best: { label: string; sub: string; x: number; y: number; student?: Student; d: number } | null = null;
    for (const pt of pca.points) {
      const { sx, sy } = toScreenCoords(pt.x, pt.y, w, h);
      const d = Math.hypot(px - sx, py - sy);
      if (d < 12 && (!best || d < best.d)) {
        const s = studentMap.get(pt.id);
        if (s) {
          best = { label: s.name, sub: `${s.id} · ${s.branch ?? "R20"}`, x: sx, y: sy, student: s, d };
        }
      }
    }
    if (!best && showCelebs) {
      for (const c of pca.celebPoints) {
        const { sx, sy } = toScreenCoords(c.x, c.y, w, h);
        const d = Math.hypot(px - sx, py - sy);
        if (d < 10 && (!best || d < best.d)) {
          best = { label: c.name, sub: "Celebrity", x: sx, y: sy, d };
        }
      }
    }
    return best;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
          Drag to move · Hover to see names · Click dot to open
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.35) * 100) / 100))}
            className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
          >
            −
          </button>
          <span className="font-mono-tech text-xs text-[var(--ink-muted)]">{zoom.toFixed(1)}x</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.35) * 100) / 100))}
            className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="folio-pill rounded-full px-3 py-1 font-mono-tech text-xs"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
        <canvas
          ref={canvasRef}
          className="block h-[380px] w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y, moved: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            if (dragRef.current.active) {
              const dx = e.clientX - dragRef.current.sx;
              const dy = e.clientY - dragRef.current.sy;
              if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
              setPan({
                x: dragRef.current.ox + dx / zoom,
                y: dragRef.current.oy + dy / zoom,
              });
              return;
            }
            const hit = hitTest(px, py, rect.width, rect.height);
            setHovered(hit ? { label: hit.label, sub: hit.sub, x: hit.x, y: hit.y, student: hit.student } : null);
          }}
          onPointerUp={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const wasMoved = dragRef.current.moved;
            dragRef.current.active = false;
            if (!wasMoved) {
              const hit = hitTest(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
              if (hit?.student) onSelectStudent(hit.student);
            }
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
            setHovered(null);
          }}
        />
        {hovered ? (
          <div
            className="pointer-events-none absolute z-10 rounded-xl border border-[var(--border-strong)] bg-[var(--ink)] px-2.5 py-1 text-[11px] text-[var(--bg)] shadow-md"
            style={{
              left: Math.min(Math.max(12, hovered.x + 10), 500),
              top: Math.max(12, hovered.y - 28),
            }}
          >
            <div className="font-semibold">{hovered.label}</div>
            <div className="font-mono-tech text-[10px] opacity-80">{hovered.sub}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
