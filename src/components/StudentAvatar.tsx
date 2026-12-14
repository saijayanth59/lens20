import { useEffect, useState } from "react";
import { getNotFoundPhotoUrl, getPhotoUrl } from "../utils/data";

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

export function StudentAvatar({
  id,
  name,
  serial = 0,
  className = "",
  imgClassName = "",
  onSerialFallback,
}: StudentAvatarProps) {
  const [stage, setStage] = useState<"primary" | "zero" | "notfound" | "monogram">("primary");

  useEffect(() => {
    setStage("primary");
  }, [id, serial]);

  const src =
    stage === "primary"
      ? getPhotoUrl(id, serial)
      : stage === "zero"
        ? getPhotoUrl(id, 0)
        : getNotFoundPhotoUrl();

  const handleError = () => {
    if (stage === "primary" && serial !== 0) {
      onSerialFallback?.();
      setStage("zero");
    } else if (stage === "primary" || stage === "zero") {
      setStage("notfound");
    } else {
      setStage("monogram");
    }
  };

  if (stage === "monogram") {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--surface-2)] text-[var(--ink)] font-display text-3xl tracking-wider select-none ${className}`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 30% 25%, var(--accent-soft), transparent 70%)",
        }}
        aria-label={name}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[var(--surface-2)] ${className}`}>
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={handleError}
        className={`student-photo block h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
