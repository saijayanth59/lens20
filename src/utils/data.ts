import type {
  EncodingIndex,
  FlameKey,
  FlameResult,
  Student,
  StudentGpas,
  TwinsData,
} from "../types/student";

export const IMAGE_BASE = "https://raw.githubusercontent.com/pythonista69/r20/main/images";

export const SEM_KEYS: (keyof StudentGpas)[] = [
  "p1s1",
  "p1s2",
  "p2s1",
  "p2s2",
  "e1s1",
  "e1s2",
  "e2s1",
  "e2s2",
  "e3s1",
  "e3s2",
  "e4s1",
];

export const SEM_LABELS: Record<keyof StudentGpas, string> = {
  p1s1: "P1 S1",
  p1s2: "P1 S2",
  p2s1: "P2 S1",
  p2s2: "P2 S2",
  e1s1: "E1 S1",
  e1s2: "E1 S2",
  e2s1: "E2 S1",
  e2s2: "E2 S2",
  e3s1: "E3 S1",
  e3s2: "E3 S2",
  e4s1: "E4 S1",
};

export const FLAME_META: {
  key: FlameKey;
  index: number;
  label: string;
  short: string;
  color: string;
  tagline: string;
}[] = [
  { key: "f", index: 0, label: "Friends", short: "F", color: "#38bdf8", tagline: "Close friends" },
  { key: "l", index: 1, label: "Lovers", short: "L", color: "#f45b84", tagline: "More than friends" },
  { key: "a", index: 2, label: "Affection", short: "A", color: "#8b5cf6", tagline: "Soft spot" },
  { key: "m", index: 3, label: "Marriage", short: "M", color: "#f59e0b", tagline: "Meant to stay" },
  { key: "e", index: 4, label: "Enemies", short: "E", color: "#ef4444", tagline: "Playful rivalry" },
  { key: "s", index: 5, label: "Siblings", short: "S", color: "#10b981", tagline: "Like family" },
];

export function getPhotoUrl(id: string, serial = 0): string {
  return `${IMAGE_BASE}/${id}/${serial}.jpg`;
}

export function getNotFoundPhotoUrl(): string {
  return `${IMAGE_BASE}/not_found/0.jpg`;
}

let photoAvailabilityPromise: Promise<boolean> | null = null;
export function probePhotoHost(): Promise<boolean> {
  if (!photoAvailabilityPromise) {
    photoAvailabilityPromise = new Promise((resolve) => {
      if (typeof window === "undefined") {
        resolve(false);
        return;
      }
      const img = new Image();
      const timer = setTimeout(() => resolve(false), 2500);
      img.onload = () => {
        clearTimeout(timer);
        resolve(true);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(false);
      };
      img.src = getPhotoUrl("R200001", 0);
    });
  }
  return photoAvailabilityPromise;
}

let studentsPromise: Promise<Student[]> | null = null;
let twinsPromise: Promise<TwinsData> | null = null;
let encodingsPromise: Promise<DecodedEncodings> | null = null;

export async function loadStudents(): Promise<Student[]> {
  if (!studentsPromise) {
    studentsPromise = fetch("/data/students.json").then((r) => {
      if (!r.ok) throw new Error(`Failed to load students (${r.status})`);
      return r.json() as Promise<Student[]>;
    });
  }
  return studentsPromise;
}

export async function loadTwins(): Promise<TwinsData> {
  if (!twinsPromise) {
    twinsPromise = fetch("/data/twins.json").then((r) => {
      if (!r.ok) throw new Error(`Failed to load twins (${r.status})`);
      return r.json() as Promise<TwinsData>;
    });
  }
  return twinsPromise;
}

export interface DecodedEncodings {
  scale: number;
  dim: number;
  studentIds: string[];
  studentIndexById: Map<string, number>;
  studentVecs: Int8Array;
  celebNames: string[];
  celebVecs: Int8Array;
}

function b64ToInt8(b64: string): Int8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Int8Array(bytes.buffer);
}

export async function loadEncodings(): Promise<DecodedEncodings> {
  if (!encodingsPromise) {
    encodingsPromise = fetch("/data/encodings.json")
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load encodings (${r.status})`);
        return r.json() as Promise<EncodingIndex>;
      })
      .then((raw) => {
        const studentIndexById = new Map<string, number>();
        raw.studentIds.forEach((id, idx) => studentIndexById.set(id, idx));
        return {
          scale: raw.scale,
          dim: raw.dim,
          studentIds: raw.studentIds,
          studentIndexById,
          studentVecs: b64ToInt8(raw.studentVectorsB64),
          celebNames: raw.celebNames,
          celebVecs: b64ToInt8(raw.celebVectorsB64),
        };
      });
  }
  return encodingsPromise;
}

export function getStudentVector(enc: DecodedEncodings, id: string): number[] | null {
  const idx = enc.studentIndexById.get(id);
  if (idx === undefined) return null;
  const off = idx * enc.dim;
  const out: number[] = [];
  for (let k = 0; k < enc.dim; k++) {
    out.push(enc.studentVecs[off + k] / enc.scale);
  }
  return out;
}

export function getFaceDistanceBetweenStudents(
  enc: DecodedEncodings,
  idA: string,
  idB: string
): number | null {
  const ia = enc.studentIndexById.get(idA);
  const ib = enc.studentIndexById.get(idB);
  if (ia === undefined || ib === undefined) return null;
  const offA = ia * enc.dim;
  const offB = ib * enc.dim;
  let sumSq = 0;
  for (let k = 0; k < enc.dim; k++) {
    const d = (enc.studentVecs[offA + k] - enc.studentVecs[offB + k]) / enc.scale;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq);
}

export function findTopStudentsForCeleb(
  enc: DecodedEncodings,
  celebIndex: number,
  limit = 12
): { id: string; dist: number; confidence: number }[] {
  const offC = celebIndex * enc.dim;
  const results: { id: string; dist: number; confidence: number }[] = [];
  for (let i = 0; i < enc.studentIds.length; i++) {
    const offS = i * enc.dim;
    let sumSq = 0;
    for (let k = 0; k < enc.dim; k++) {
      const d = (enc.studentVecs[offS + k] - enc.celebVecs[offC + k]) / enc.scale;
      sumSq += d * d;
    }
    const dist = Math.sqrt(sumSq);
    results.push({
      id: enc.studentIds[i],
      dist,
      confidence: Math.max(0, Math.round((1 - dist) * 10000) / 100),
    });
  }
  results.sort((a, b) => a.dist - b.dist);
  return results.slice(0, limit);
}

export function distToConfidence(dist: number): number {
  return Math.max(0, Math.min(99.99, Math.round((1 - dist) * 10000) / 100));
}

export function parseDobParts(dob: string | null): { year: number; month: number; day: number } | null {
  if (!dob) return null;
  const parts = dob.split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

export function calculateAge(dob: string | null, ref = new Date()): number | null {
  const p = parseDobParts(dob);
  if (!p) return null;
  const ty = ref.getFullYear();
  const tm = ref.getMonth() + 1;
  const td = ref.getDate();
  return ty - p.year - (p.month > tm || (p.month === tm && p.day > td) ? 1 : 0);
}

export function formatDobDisplay(dob: string | null): string {
  const p = parseDobParts(dob);
  if (!p) return "Unknown";
  const d = new Date(p.year, p.month - 1, p.day);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function isBirthdayOn(dob: string | null, date: Date): boolean {
  const p = parseDobParts(dob);
  if (!p) return false;
  return p.month === date.getMonth() + 1 && p.day === date.getDate();
}

export function daysUntilBirthday(dob: string | null, from = new Date()): number | null {
  const p = parseDobParts(dob);
  if (!p) return null;
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let next = new Date(from.getFullYear(), p.month - 1, p.day);
  if (next < today) {
    next = new Date(from.getFullYear() + 1, p.month - 1, p.day);
  }
  return Math.round((next.getTime() - today.getTime()) / 86400000);
}

export interface SemPercentileBand {
  label: string;
  p25: number;
  median: number;
  p75: number;
  mean: number;
}

export function computeSemesterBands(students: Student[]): SemPercentileBand[] {
  return SEM_KEYS.map((k) => {
    const vals = students
      .map((s) => s.gpas[k])
      .filter((v): v is number => v !== undefined && v > 0)
      .sort((a, b) => a - b);
    if (vals.length === 0) {
      return { label: SEM_LABELS[k], p25: 0, median: 0, p75: 0, mean: 0 };
    }
    const q = (p: number) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))];
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return {
      label: SEM_LABELS[k],
      p25: Math.round(q(0.25) * 100) / 100,
      median: Math.round(q(0.5) * 100) / 100,
      p75: Math.round(q(0.75) * 100) / 100,
      mean: Math.round(mean * 100) / 100,
    };
  });
}

export const PUC_KEYS: (keyof StudentGpas)[] = ["p1s1", "p1s2", "p2s1", "p2s2"];
export const ENG_KEYS: (keyof StudentGpas)[] = ["e1s1", "e1s2", "e2s1", "e2s2", "e3s1", "e3s2", "e4s1"];

export function computePhaseAverage(s: Student, keys: (keyof StudentGpas)[]): number | null {
  const vals = keys
    .map((k) => s.gpas[k])
    .filter((v): v is number => v !== undefined && v > 0);
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
}

export function matchStudentQuery(s: Student, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    s.name.toLowerCase().includes(q) ||
    s.id.toLowerCase().includes(q) ||
    (s.phone?.includes(q) ?? false) ||
    (s.phone2?.includes(q) ?? false) ||
    (s.parentPhone?.includes(q) ?? false) ||
    (s.pinCode?.includes(q) ?? false) ||
    (s.cetHtNo?.toLowerCase().includes(q) ?? false) ||
    (s.ssc?.toLowerCase().includes(q) ?? false) ||
    (s.mandal?.toLowerCase().includes(q) ?? false) ||
    (s.district?.toLowerCase().includes(q) ?? false) ||
    (s.school?.toLowerCase().includes(q) ?? false) ||
    (s.father?.toLowerCase().includes(q) ?? false) ||
    (s.mother?.toLowerCase().includes(q) ?? false)
  );
}

const BLOOD_DONORS_MAP: Record<string, string[]> = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

export const BLOOD_TYPES = ["O+", "B+", "A+", "AB+", "O-", "B-", "A-", "AB-"] as const;

export function getCompatibleDonorTypes(recipient: string): string[] {
  return BLOOD_DONORS_MAP[recipient.toUpperCase()] ?? [];
}

export function buildCetCenterLookup(students: Student[]): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const s of students) {
    if (!s.cetHtNo || !s.district) continue;
    const prefix = s.cetHtNo.slice(0, 4);
    const inner = counts.get(prefix) ?? new Map<string, number>();
    inner.set(s.district, (inner.get(s.district) ?? 0) + 1);
    counts.set(prefix, inner);
  }
  const out = new Map<string, string>();
  for (const [prefix, distMap] of counts.entries()) {
    const sorted = [...distMap.entries()].sort((a, b) => b[1] - a[1]);
    if (sorted[0]) out.set(prefix, sorted[0][0]);
  }
  return out;
}

export function computeFlames(name1: string, name2: string): FlameResult {
  const c1 = new Array<number>(26).fill(0);
  const c2 = new Array<number>(26).fill(0);
  for (const ch of name1.toLowerCase()) {
    const code = ch.charCodeAt(0) - 97;
    if (code >= 0 && code < 26) c1[code]++;
  }
  for (const ch of name2.toLowerCase()) {
    const code = ch.charCodeAt(0) - 97;
    if (code >= 0 && code < 26) c2[code]++;
  }
  let diffSum = 0;
  const sharedLetters: { char: string; count: number }[] = [];
  for (let i = 0; i < 26; i++) {
    diffSum += Math.abs(c1[i] - c2[i]);
    const shared = Math.min(c1[i], c2[i]);
    if (shared > 0) {
      sharedLetters.push({ char: String.fromCharCode(65 + i), count: shared });
    }
  }
  const num = diffSum - 1;
  const arr = ["F", "L", "A", "M", "E", "S"];
  const idxArr = [0, 1, 2, 3, 4, 5];
  const steps: { letter: string; remaining: string[]; eliminated: string }[] = [];
  let i = 0;
  while (idxArr.length > 1) {
    i = ((i + num) % idxArr.length + idxArr.length) % idxArr.length;
    const eliminatedIdx = idxArr.splice(i, 1)[0];
    const eliminated = arr[eliminatedIdx];
    steps.push({
      letter: eliminated,
      eliminated,
      remaining: idxArr.map((idx) => arr[idx]),
    });
  }
  const finalIdx = idxArr[0];
  const meta = FLAME_META[finalIdx];
  return {
    key: meta.key,
    index: finalIdx,
    label: meta.label,
    remainingCount: diffSum,
    sharedLetters,
    steps,
  };
}

export function computeFlames1vN(student: Student, allStudents: Student[]) {
  const targetGender = student.gender === "MALE" ? "FEMALE" : "MALE";
  const groups: Record<FlameKey, Student[]> = { f: [], l: [], a: [], m: [], e: [], s: [] };
  for (const other of allStudents) {
    if (other.gender !== targetGender) continue;
    const res = computeFlames(student.name, other.name);
    groups[res.key].push(other);
  }
  return groups;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getNameStats(students: Student[]) {
  const subCounts = new Map<string, number>();
  const charCounts = new Map<string, number>();
  for (let c = 65; c <= 90; c++) {
    charCounts.set(String.fromCharCode(c), 0);
  }
  for (const s of students) {
    const tokens = s.name.trim().split(/\s+/);
    for (const sub of tokens.slice(1)) {
      if (sub.length > 1) {
        subCounts.set(sub, (subCounts.get(sub) ?? 0) + 1);
      }
    }
    for (const ch of s.name.toUpperCase()) {
      if (charCounts.has(ch)) {
        charCounts.set(ch, (charCounts.get(ch) ?? 0) + 1);
      }
    }
  }
  const subnames = [...subCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
  const chars = [...charCounts.entries()].map(([char, count]) => ({ char, count }));
  return { subnames, chars };
}

export interface ConnectionAnalysis {
  sharedTraits: { label: string; value: string }[];
  flames: FlameResult;
  distanceKm: number | null;
  ageGapDays: number | null;
  cgpaDelta: number | null;
  faceConfidence: number | null;
  connectionScore: number;
  mutualBridgePeers: Student[];
}

export function analyzeConnection(
  a: Student,
  b: Student,
  allStudents: Student[],
  faceDist: number | null
): ConnectionAnalysis {
  const sharedTraits: { label: string; value: string }[] = [];
  let score = 15;

  if (a.branch && a.branch === b.branch) {
    sharedTraits.push({ label: "Same Branch", value: a.branch });
    score += 18;
  }
  if (a.pucBranch && a.pucBranch === b.pucBranch) {
    sharedTraits.push({ label: "Same PUC", value: a.pucBranch });
    score += 8;
  }
  if (a.classP1 && a.classP1 === b.classP1) {
    sharedTraits.push({ label: "PUC-1 Class", value: a.classP1 });
    score += 20;
  }
  if (a.classP2 && a.classP2 === b.classP2) {
    sharedTraits.push({ label: "PUC-2 Class", value: a.classP2 });
    score += 20;
  }
  if (a.district && a.district === b.district) {
    sharedTraits.push({ label: "Same District", value: a.district });
    score += 12;
  }
  if (a.mandal && a.mandal === b.mandal) {
    sharedTraits.push({ label: "Same Mandal", value: a.mandal });
    score += 15;
  }
  if (a.school && a.school === b.school) {
    sharedTraits.push({ label: "Same School", value: a.school });
    score += 22;
  }
  if (a.bloodGroupClean && a.bloodGroupClean === b.bloodGroupClean) {
    sharedTraits.push({ label: "Blood Group", value: a.bloodGroupClean });
    score += 5;
  }
  const pa = parseDobParts(a.dob);
  const pb = parseDobParts(b.dob);
  let ageGapDays: number | null = null;
  if (pa && pb) {
    const da = Date.UTC(pa.year, pa.month - 1, pa.day);
    const db = Date.UTC(pb.year, pb.month - 1, pb.day);
    ageGapDays = Math.abs(Math.round((da - db) / 86400000));
    if (pa.month === pb.month && pa.day === pb.day) {
      sharedTraits.push({ label: "Birthday Twins", value: `${a.dob?.slice(5)}` });
      score += 18;
    } else if (pa.month === pb.month) {
      sharedTraits.push({
        label: "Same Birth Month",
        value: new Date(2000, pa.month - 1, 1).toLocaleString("en-US", { month: "long" }),
      });
      score += 5;
    }
  }

  let distanceKm: number | null = null;
  if (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) {
    distanceKm = Math.round(haversineKm(a.lat, a.lng, b.lat, b.lng));
    if (distanceKm < 25) score += 8;
  }

  const cgpaDelta =
    a.cgpa !== null && b.cgpa !== null ? Math.round(Math.abs(a.cgpa - b.cgpa) * 100) / 100 : null;
  const faceConfidence = faceDist !== null ? distToConfidence(faceDist) : null;
  if (faceConfidence !== null && faceConfidence >= 50) score += 10;

  const flames = computeFlames(a.name, b.name);
  if (flames.key === "l" || flames.key === "m") score += 8;

  const mutualBridgePeers = allStudents
    .filter((s) => {
      if (s.id === a.id || s.id === b.id) return false;
      const linkA =
        (a.classP1 && s.classP1 === a.classP1) ||
        (a.classP2 && s.classP2 === a.classP2) ||
        (a.mandal && s.mandal === a.mandal);
      const linkB =
        (b.classP1 && s.classP1 === b.classP1) ||
        (b.classP2 && s.classP2 === b.classP2) ||
        (b.mandal && s.mandal === b.mandal);
      return Boolean(linkA && linkB);
    })
    .slice(0, 8);

  return {
    sharedTraits,
    flames,
    distanceKm,
    ageGapDays,
    cgpaDelta,
    faceConfidence,
    connectionScore: Math.min(100, score),
    mutualBridgePeers,
  };
}
