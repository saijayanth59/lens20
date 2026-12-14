import { useEffect, useMemo, useRef, useState } from "react";
import { useFilmMode } from "../hooks/useFilmMode";
import { usePhotoSource } from "../hooks/usePhotoSource";
import type { Student, TwinsData } from "../types/student";
import { computeFlames } from "../utils/data";

export type GraphRelation = "circle" | "hometown" | "flames" | "twins";

interface ConstellationGraphProps {
  center: Student;
  allStudents: Student[];
  twins: TwinsData | null;
  relation: GraphRelation;
  onSelectStudent: (s: Student) => void;
}

interface GraphNode {
  student: Student;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  isCenter: boolean;
  tag: string;
}

interface GraphEdge {
  a: number;
  b: number;
  label: string;
}

/**
 * 60fps Force-Directed Physics Constellation Graph on HTML5 Canvas.
 * Drag nodes with pointer, hover to inspect edge reason, click to open dossier.
 */
export function ConstellationGraph({
  center,
  allStudents,
  twins,
  relation,
  onSelectStudent,
}: ConstellationGraphProps) {
  const { mode } = useFilmMode();
  const { resolvePhotoUrl } = usePhotoSource();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const dragIdxRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const imgCacheRef = useRef<Map<string, HTMLImageElement | null>>(new Map());

  const { nodesData, edgesData } = useMemo(() => {
    const peers: { s: Student; tag: string }[] = [];
    const seen = new Set<string>([center.id]);

    const pushPeer = (s: Student | undefined, tag: string) => {
      if (!s || seen.has(s.id)) return;
      seen.add(s.id);
      peers.push({ s, tag });
    };

    if (relation === "circle") {
      allStudents
        .filter((s) => center.classP2 && s.classP2 === center.classP2)
        .slice(0, 12)
        .forEach((s) => pushPeer(s, center.classP2 ?? "PUC-2"));
      allStudents
        .filter((s) => center.classP1 && s.classP1 === center.classP1)
        .slice(0, 8)
        .forEach((s) => pushPeer(s, center.classP1 ?? "PUC-1"));
    } else if (relation === "hometown") {
      allStudents
        .filter((s) => center.school && s.school === center.school)
        .slice(0, 8)
        .forEach((s) => pushPeer(s, "Same School"));
      allStudents
        .filter((s) => center.mandal && s.mandal === center.mandal)
        .slice(0, 12)
        .forEach((s) => pushPeer(s, center.mandal ?? "Mandal"));
    } else if (relation === "flames") {
      const targetG = center.gender === "MALE" ? "FEMALE" : "MALE";
      const opp = allStudents.filter((s) => s.gender === targetG);
      const best = opp
        .map((s) => ({ s, f: computeFlames(center.name, s.name) }))
        .filter((x) => x.f.key === "l" || x.f.key === "m" || x.f.key === "a")
        .slice(0, 18);
      best.forEach((x) => pushPeer(x.s, x.f.label));
    } else if (relation === "twins" && twins) {
      const map = new Map(allStudents.map((s) => [s.id, s]));
      const entry = twins.matches[center.id];
      entry?.peers.forEach(([id, dist]) =>
        pushPeer(map.get(id), `${Math.round((1 - dist) * 100)}%`)
      );
      entry?.opp.forEach(([id, dist]) =>
        pushPeer(map.get(id), `Opp ${Math.round((1 - dist) * 100)}%`)
      );
    }

    const w = 680;
    const h = 380;
    const cx = w / 2;
    const cy = h / 2;

    const nodes: GraphNode[] = [
      {
        student: center,
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        r: 22,
        isCenter: true,
        tag: center.branch ?? "R20",
      },
    ];

    const edges: GraphEdge[] = [];
    const total = Math.max(1, peers.length);
    peers.forEach((p, idx) => {
      const angle = (idx / total) * Math.PI * 2;
      const radius = 110 + (idx % 2) * 34;
      nodes.push({
        student: p.s,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        r: 13,
        isCenter: false,
        tag: p.tag,
      });
      edges.push({ a: 0, b: idx + 1, label: p.tag });
    });

    // Cross-links among outer nodes sharing branch or mandal
    for (let i = 1; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (
          nodes[i].student.branch &&
          nodes[i].student.branch === nodes[j].student.branch
        ) {
          edges.push({ a: i, b: j, label: nodes[i].student.branch! });
        }
      }
    }

    return { nodesData: nodes, edgesData: edges };
  }, [center, allStudents, twins, relation]);

  const nodesRef = useRef<GraphNode[]>([]);
  useEffect(() => {
    nodesRef.current = nodesData.map((n) => ({ ...n }));
  }, [nodesData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;

    const tick = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 680;
      const h = rect.height || 380;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const nodes = nodesRef.current;
      const cx = w / 2;
      const cy = h / 2;

      if (!reducedMotion && nodes.length > 0) {
        // Physics step
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (dragIdxRef.current === i) continue;
          if (n.isCenter) {
            n.vx += (cx - n.x) * 0.08;
            n.vy += (cy - n.y) * 0.08;
          } else {
            // Pull gently toward center orbit
            n.vx += (cx - n.x) * 0.004;
            n.vy += (cy - n.y) * 0.004;
          }

          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dx = n.x - m.x;
            const dy = n.y - m.y;
            const d2 = dx * dx + dy * dy + 1;
            const d = Math.sqrt(d2);
            const rep = 2200 / d2;
            const fx = (dx / d) * rep;
            const fy = (dy / d) * rep;
            if (dragIdxRef.current !== i) {
              n.vx += fx;
              n.vy += fy;
            }
            if (dragIdxRef.current !== j) {
              m.vx -= fx;
              m.vy -= fy;
            }
          }
        }

        for (const e of edgesData) {
          const a = nodes[e.a];
          const b = nodes[e.b];
          if (!a || !b) continue;
          const targetLen = e.a === 0 ? Math.min(w, h) * 0.34 : 110;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = (dist - targetLen) * (e.a === 0 ? 0.03 : 0.004);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (dragIdxRef.current !== e.a) {
            a.vx += fx;
            a.vy += fy;
          }
          if (dragIdxRef.current !== e.b) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }

        for (let i = 0; i < nodes.length; i++) {
          if (dragIdxRef.current === i) continue;
          const n = nodes[i];
          n.vx *= 0.84;
          n.vy *= 0.84;
          n.x = Math.max(28, Math.min(w - 28, n.x + n.vx));
          n.y = Math.max(28, Math.min(h - 28, n.y + n.vy));
        }
      }

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cs = getComputedStyle(document.documentElement);
      const ink = cs.getPropertyValue("--ink").trim() || "#121210";
      const muted = cs.getPropertyValue("--ink-muted").trim() || "#666";
      const surface = cs.getPropertyValue("--surface").trim() || "#fff";
      const accent = cs.getPropertyValue("--accent").trim() || "#f45b84";
      const border = cs.getPropertyValue("--border").trim() || "rgba(0,0,0,0.15)";

      // Edges
      for (const e of edgesData) {
        const a = nodes[e.a];
        const b = nodes[e.b];
        if (!a || !b) continue;
        const primary = e.a === 0;
        const active = hoveredId && (a.student.id === hoveredId || b.student.id === hoveredId);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = active ? accent : primary ? border : "rgba(128,128,128,0.12)";
        ctx.lineWidth = active ? 2 : primary ? 1.2 : 0.8;
        ctx.stroke();
      }

      // Nodes
      for (const n of nodes) {
        const isHover = n.student.id === hoveredId;
        const radius = n.r + (isHover ? 3 : 0);
        const photoUrl = resolvePhotoUrl(n.student.id, 0);

        if (photoUrl && !imgCacheRef.current.has(photoUrl)) {
          imgCacheRef.current.set(photoUrl, null);
          const im = new Image();
          im.onload = () => {
            imgCacheRef.current.set(photoUrl, im);
          };
          im.src = photoUrl;
        }
        const loadedImg = photoUrl ? imgCacheRef.current.get(photoUrl) : null;

        ctx.save();
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        if (loadedImg) {
          ctx.clip();
          if (mode === "bw") ctx.filter = "grayscale(100%) contrast(1.1)";
          ctx.drawImage(loadedImg, n.x - radius, n.y - radius, radius * 2, radius * 2);
          ctx.restore();
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
          ctx.lineWidth = n.isCenter || isHover ? 2.4 : 1.5;
          ctx.strokeStyle = n.isCenter || isHover ? accent : ink;
          ctx.stroke();
        } else {
          ctx.fillStyle = n.isCenter || isHover ? accent : surface;
          ctx.fill();
          ctx.lineWidth = n.isCenter ? 2 : 1.4;
          ctx.strokeStyle = n.isCenter ? ink : accent;
          ctx.stroke();
          ctx.restore();

          const parts = n.student.name.trim().split(/\s+/);
          const init =
            parts.length > 1
              ? `${parts[0][0]}${parts[parts.length - 1][0]}`
              : parts[0].slice(0, 2);
          ctx.fillStyle = n.isCenter || isHover ? "#ffffff" : ink;
          ctx.font = `${n.isCenter ? 600 : 500} ${n.isCenter ? 11 : 9}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(init.toUpperCase(), n.x, n.y);
        }

        const shortName = n.student.name.split(" ").slice(0, 2).join(" ");
        ctx.fillStyle = isHover ? ink : muted;
        ctx.font = `${isHover || n.isCenter ? 600 : 400} 10px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(
          shortName.length > 14 ? `${shortName.slice(0, 13)}…` : shortName,
          n.x,
          n.y + n.r + 12
        );
      }

      ctx.restore();
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();
    return () => cancelAnimationFrame(rafId);
  }, [edgesData, hoveredId, mode, resolvePhotoUrl]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const hitTest = (x: number, y: number) => {
    const nodes = nodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (Math.hypot(n.x - x, n.y - y) <= n.r + 5) return i;
    }
    return -1;
  };

  const hoveredNode = nodesRef.current.find((n) => n.student.id === hoveredId);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
      <canvas
        ref={canvasRef}
        className="block h-[360px] w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          const { x, y } = getLocalCoords(e);
          const idx = hitTest(x, y);
          if (idx >= 0) {
            dragIdxRef.current = idx;
            dragMovedRef.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          const { x, y } = getLocalCoords(e);
          if (dragIdxRef.current !== null) {
            const n = nodesRef.current[dragIdxRef.current];
            if (n) {
              n.x = x;
              n.y = y;
              n.vx = 0;
              n.vy = 0;
              dragMovedRef.current = true;
            }
            return;
          }
          const idx = hitTest(x, y);
          setHoveredId(idx >= 0 ? nodesRef.current[idx].student.id : null);
        }}
        onPointerUp={(e) => {
          if (dragIdxRef.current !== null) {
            const idx = dragIdxRef.current;
            dragIdxRef.current = null;
            if (!dragMovedRef.current && nodesRef.current[idx]) {
              onSelectStudent(nodesRef.current[idx].student);
            }
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        aria-label={`Interactive constellation graph centered on ${center.name}`}
      />
      <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
        <span>
          {hoveredNode
            ? `${hoveredNode.student.name} · ${hoveredNode.tag}`
            : `Drag nodes or click any node to open dossier (${nodesData.length} nodes)`}
        </span>
        <span>{edgesData.length} links</span>
      </div>
    </div>
  );
}
