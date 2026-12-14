import { useEffect, useMemo, useRef, useState } from "react";
import { usePhotoSource } from "../hooks/usePhotoSource";

interface StudentAvatarProps {
  id: string;
  name: string;
  serial?: number;
  className?: string;
  imgClassName?: string;
  onSerialFallback?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function StudentAvatar({
  id,
  name,
  serial = 0,
  className = "",
  imgClassName = "",
  onSerialFallback,
}: StudentAvatarProps) {
  const { resolvePhotoUrl, baseUrl } = usePhotoSource();
  const resolvedUrl = resolvePhotoUrl(id, serial);

  const [imgState, setImgState] = useState<"loading" | "loaded" | "fallback-zero" | "emblem">(
    resolvedUrl ? "loading" : "emblem"
  );
  const skipResetRef = useRef(false);

  useEffect(() => {
    if (skipResetRef.current) {
      skipResetRef.current = false;
      return;
    }
    setImgState(resolvedUrl ? "loading" : "emblem");
  }, [resolvedUrl, id, serial]);

  const emblem = useMemo(() => {
    const h = hashSeed(`${id}:${name}`);
    const r1 = 22 + (h % 14);
    const r2 = 34 + ((h >> 4) % 12);
    const rot = (h >> 8) % 360;
    const dotAngle = ((h >> 12) % 360) * (Math.PI / 180);
    const dx = 50 + Math.cos(dotAngle) * r2;
    const dy = 50 + Math.sin(dotAngle) * r2;
    return { r1, r2, rot, dx, dy };
  }, [id, name]);

  if (!resolvedUrl || imgState === "emblem") {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-[var(--surface-2)] text-[var(--ink)] select-none ${className}`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 28% 24%, var(--accent-soft), transparent 68%)",
        }}
        aria-label={name}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full opacity-35" aria-hidden="true">
          <g transform={`rotate(${emblem.rot} 50 50)`}>
            <circle cx={50} cy={50} r={emblem.r1} fill="none" stroke="var(--ink-muted)" strokeWidth="0.8" strokeDasharray="3 3" />
            <circle cx={50} cy={50} r={emblem.r2} fill="none" stroke="var(--accent)" strokeWidth="0.9" strokeDasharray="10 6" />
            <line x1={12} y1={50} x2={88} y2={50} stroke="var(--border-strong)" strokeWidth="0.6" />
            <circle cx={emblem.dx} cy={emblem.dy} r="2.6" fill="var(--accent)" />
          </g>
        </svg>
        <span className="relative z-10 font-display text-2xl tracking-wide sm:text-3xl">
          {getInitials(name)}
        </span>
      </div>
    );
  }

  const activeSrc =
    imgState === "fallback-zero" ? `${baseUrl}/${id}.jpg` : resolvedUrl;

  return (
    <div className={`relative overflow-hidden bg-[var(--surface-2)] ${className}`}>
      <img
        src={activeSrc}
        alt={name}
        loading="lazy"
        decoding="async"
        onLoad={() => setImgState("loaded")}
        onError={() => {
          if (imgState !== "fallback-zero" && !resolvedUrl.startsWith("blob:")) {
            if (serial !== 0) {
              skipResetRef.current = true;
              onSerialFallback?.();
            }
            setImgState("fallback-zero");
          } else {
            setImgState("emblem");
          }
        }}
        className={`student-photo block h-full w-full object-cover transition-opacity duration-300 ${
          imgState === "loaded" ? "opacity-100" : "opacity-0"
        } ${imgClassName}`}
      />
    </div>
  );
}
