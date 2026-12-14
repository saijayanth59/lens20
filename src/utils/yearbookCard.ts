import type { FilmMode, Student, TwinsData } from "../types/student";
import { distToConfidence, formatDobDisplay, SEM_KEYS } from "./data";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export async function generateYearbookCardPng(
  student: Student,
  photoUrl: string | null,
  twins: TwinsData | null,
  mode: FilmMode
): Promise<string> {
  const w = 1080;
  const h = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const isBw = mode === "bw";
  const bg = isBw ? "#f2ede2" : "#0e1017";
  const card = isBw ? "#faf7f0" : "#171a25";
  const ink = isBw ? "#121210" : "#f3f4f8";
  const muted = isBw ? "#525049" : "#a6adc4";
  const border = isBw ? "rgba(18,18,16,0.18)" : "rgba(255,255,255,0.14)";
  const accent = isBw ? "#121210" : "#f45b84";

  // Background paper
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer gallery border
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Inner card panel
  ctx.fillStyle = card;
  ctx.fillRect(68, 68, w - 136, h - 136);

  // Top Header Row
  ctx.fillStyle = muted;
  ctx.font = "600 22px monospace";
  ctx.fillText(`BROS ARCHIVE  ·  R20 BATCH`, 110, 128);
  ctx.textAlign = "right";
  ctx.fillText(student.id, w - 110, 128);
  ctx.textAlign = "left";

  // Divider line
  ctx.fillStyle = border;
  ctx.fillRect(110, 152, w - 220, 1.5);

  // Portrait Frame (Top Left)
  const px = 110;
  const py = 186;
  const pw = 400;
  const ph = 480;

  ctx.save();
  ctx.fillStyle = isBw ? "#e7e0d2" : "#212534";
  ctx.fillRect(px, py, pw, ph);

  const img = photoUrl ? await loadImage(photoUrl) : null;
  if (img) {
    // Cover-crop onto portrait rectangle
    const scale = Math.max(pw / img.width, ph / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = px + (pw - dw) / 2;
    const dy = py + (ph - dh) / 2;
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.drawImage(img, dx, dy, dw, dh);
    if (isBw) {
      // Pixel-safe monochrome silver-gelatin pass works across every browser
      const imgData = ctx.getImageData(px, py, pw, ph);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.min(255, Math.max(0, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - 128) * 1.1 + 128));
        d[i] = Math.min(255, lum + 5);
        d[i + 1] = lum;
        d[i + 2] = Math.max(0, lum - 7);
      }
      ctx.putImageData(imgData, px, py);
    }
  } else {
    // Geometric emblem portrait
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = "400 108px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(student.name), px + pw / 2, py + ph / 2 + 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.strokeStyle = border;
  ctx.strokeRect(px, py, pw, ph);

  // Right-side Key Details
  const rx = 552;
  const maxRightW = w - rx - 110;
  ctx.fillStyle = accent;
  ctx.font = "600 22px monospace";
  ctx.fillText(
    `${student.branch ?? "R20"}${student.pucBranch ? `  ·  ${student.pucBranch}` : ""}`,
    rx,
    220
  );

  // Name wrapping up to 2 lines
  ctx.fillStyle = ink;
  ctx.font = "400 54px Georgia, serif";
  const words = student.name.split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const word of words) {
    if (ctx.measureText(`${line1} ${word}`.trim()).width <= maxRightW && !line2) {
      line1 = `${line1} ${word}`.trim();
    } else {
      line2 = `${line2} ${word}`.trim();
    }
  }
  ctx.fillText(line1, rx, 290);
  if (line2) ctx.fillText(line2, rx, 354);

  const infoY = line2 ? 416 : 368;
  const rows: [string, string][] = [
    ["CGPA", student.cgpa !== null ? student.cgpa.toFixed(2) : "—"],
    [
      "RANK",
      student.overallRank
        ? `#${student.overallRank} Overall${student.rank ? ` (#${student.rank} ${student.branch})` : ""}`
        : "—",
    ],
    ["ROOMS", `${student.classP1 ?? "—"}  →  ${student.classP2 ?? "—"}`],
    ["BIRTHDAY", formatDobDisplay(student.dob)],
    ["FROM", `${student.mandal ?? "—"}, ${student.district ?? "—"}`],
  ];

  let ry = infoY;
  for (const [label, val] of rows) {
    ctx.fillStyle = muted;
    ctx.font = "600 18px monospace";
    ctx.fillText(label, rx, ry);
    ctx.fillStyle = ink;
    ctx.font = "500 24px sans-serif";
    ctx.fillText(val.slice(0, 34), rx, ry + 30);
    ry += 62;
  }

  // Academic 11-Semester Curve Box
  const gx = 110;
  const gy = 735;
  const gw = w - 220;
  const gh = 270;
  ctx.strokeStyle = border;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.fillStyle = muted;
  ctx.font = "600 20px monospace";
  ctx.fillText("GRADES ACROSS ALL 11 SEMESTERS", gx + 28, gy + 42);

  const validPts: { idx: number; val: number }[] = [];
  SEM_KEYS.forEach((k, idx) => {
    const v = student.gpas[k];
    if (v !== undefined && v > 0) validPts.push({ idx, val: v });
  });

  if (validPts.length >= 2) {
    const minY = Math.min(4, Math.floor(Math.min(...validPts.map((p) => p.val))));
    const padX = gx + 42;
    const padW = gw - 84;
    const topY = gy + 74;
    const botY = gy + gh - 46;
    const plotH = botY - topY;

    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.moveTo(padX, botY);
    ctx.lineTo(padX + padW, botY);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    const coords = validPts.map((p) => ({
      x: padX + (p.idx / (SEM_KEYS.length - 1)) * padW,
      y: botY - ((p.val - minY) / Math.max(1, 10 - minY)) * plotH,
      val: p.val,
    }));
    coords.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    for (const pt of coords) {
      ctx.fillStyle = card;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.font = "600 16px monospace";
      ctx.textAlign = "center";
      ctx.fillText(pt.val.toFixed(1), pt.x, pt.y - 14);
    }
    ctx.textAlign = "left";
  } else {
    ctx.fillStyle = muted;
    ctx.font = "400 22px sans-serif";
    ctx.fillText("Semester grade records unavailable.", gx + 28, gy + 150);
  }

  // Bottom School + Lookalike Strip
  const by = 1055;
  ctx.fillStyle = muted;
  ctx.font = "600 18px monospace";
  ctx.fillText("HIGH SCHOOL", 110, by);
  ctx.fillStyle = ink;
  ctx.font = "500 24px sans-serif";
  ctx.fillText((student.school ?? "Not recorded").slice(0, 62), 110, by + 34);

  const celeb = twins?.matches[student.id]?.celebs[0];
  const celebText =
    celeb && twins
      ? `${twins.celebrities[celeb[0]]} (${distToConfidence(celeb[1])}%)`
      : "—";
  ctx.fillStyle = muted;
  ctx.font = "600 18px monospace";
  ctx.fillText("CLOSEST CELEBRITY LOOKALIKE", 110, by + 95);
  ctx.fillStyle = accent;
  ctx.font = "600 28px Georgia, serif";
  ctx.fillText(celebText, 110, by + 132);

  // Film Sprocket Signature Footer
  ctx.fillStyle = muted;
  ctx.font = "500 18px monospace";
  ctx.textAlign = "right";
  ctx.fillText(isBw ? "35MM SILVER EDITION" : "COLOR EDITION", w - 110, h - 104);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}
