import type { Student, TwinsData } from "../types/student";
import { distToConfidence, type DecodedEncodings } from "./data";

export interface FaceMatchItem {
  id: string;
  dist: number;
  confidence: number;
}

export interface CelebMatchItem {
  celebIndex: number;
  name: string;
  dist: number;
  confidence: number;
}

export interface FacePcaResult {
  points: { id: string; x: number; y: number }[];
  celebPoints: { index: number; name: string; x: number; y: number }[];
  varExplained: [number, number];
}

export interface FaceGroupSummary {
  groupIndex: number;
  medoidId: string;
  memberIds: string[];
  topCelebIndex: number;
  topCelebName: string;
  topBranch: string;
  topDistrict: string;
}

function getStudentFloatVec(enc: DecodedEncodings, idx: number, out: Float32Array): void {
  const off = idx * enc.dim;
  const invScale = 1 / enc.scale;
  for (let k = 0; k < enc.dim; k++) {
    out[k] = enc.studentVecs[off + k] * invScale;
  }
}

function distVecToStudent(enc: DecodedEncodings, vec: Float32Array, idx: number): number {
  const off = idx * enc.dim;
  const invScale = 1 / enc.scale;
  let sumSq = 0;
  for (let k = 0; k < enc.dim; k++) {
    const d = vec[k] - enc.studentVecs[off + k] * invScale;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq);
}

function distVecToCeleb(enc: DecodedEncodings, vec: Float32Array, cIdx: number): number {
  const off = cIdx * enc.dim;
  const invScale = 1 / enc.scale;
  let sumSq = 0;
  for (let k = 0; k < enc.dim; k++) {
    const d = vec[k] - enc.celebVecs[off + k] * invScale;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq);
}

/**
 * Blend two students' faces halfway in 128-d space (0.5 * A + 0.5 * B)
 * and find closest R20 classmates and celebrities to their midpoint.
 */
export function computeBlendMatches(
  enc: DecodedEncodings,
  idA: string,
  idB: string,
  weightA = 0.5,
  limit = 6
): { peers: FaceMatchItem[]; celebs: CelebMatchItem[] } | null {
  const ia = enc.studentIndexById.get(idA);
  const ib = enc.studentIndexById.get(idB);
  if (ia === undefined || ib === undefined) return null;

  const dim = enc.dim;
  const invScale = 1 / enc.scale;
  const mix = new Float32Array(dim);
  const wB = 1 - weightA;
  const offA = ia * dim;
  const offB = ib * dim;
  for (let k = 0; k < dim; k++) {
    mix[k] =
      enc.studentVecs[offA + k] * invScale * weightA +
      enc.studentVecs[offB + k] * invScale * wB;
  }

  const peers: FaceMatchItem[] = [];
  for (let i = 0; i < enc.studentIds.length; i++) {
    const sid = enc.studentIds[i];
    if (sid === idA || sid === idB) continue;
    const d = distVecToStudent(enc, mix, i);
    peers.push({ id: sid, dist: d, confidence: distToConfidence(d) });
  }
  peers.sort((a, b) => a.dist - b.dist);

  const celebs: CelebMatchItem[] = [];
  for (let c = 0; c < enc.celebNames.length; c++) {
    const d = distVecToCeleb(enc, mix, c);
    celebs.push({
      celebIndex: c,
      name: enc.celebNames[c],
      dist: d,
      confidence: distToConfidence(d),
    });
  }
  celebs.sort((a, b) => a.dist - b.dist);

  return { peers: peers.slice(0, limit), celebs: celebs.slice(0, limit) };
}

/**
 * Opposite-gender match via centroid vector shift:
 * V_target = V_student - Mean(OwnGender) + Mean(OppositeGender)
 */
export function computeGenderSwapMatch(
  enc: DecodedEncodings,
  students: Student[],
  id: string,
  limit = 5
): FaceMatchItem[] {
  const idx = enc.studentIndexById.get(id);
  if (idx === undefined) return [];
  const genderById = new Map(students.map((s) => [s.id, s.gender]));
  const ownGender = genderById.get(id);
  if (!ownGender) return [];

  const dim = enc.dim;
  const invScale = 1 / enc.scale;
  const mSum = new Float64Array(dim);
  const fSum = new Float64Array(dim);
  let mCount = 0;
  let fCount = 0;

  for (let i = 0; i < enc.studentIds.length; i++) {
    const g = genderById.get(enc.studentIds[i]);
    const off = i * dim;
    if (g === "MALE") {
      mCount++;
      for (let k = 0; k < dim; k++) mSum[k] += enc.studentVecs[off + k] * invScale;
    } else if (g === "FEMALE") {
      fCount++;
      for (let k = 0; k < dim; k++) fSum[k] += enc.studentVecs[off + k] * invScale;
    }
  }
  if (!mCount || !fCount) return [];

  const shifted = new Float32Array(dim);
  const off = idx * dim;
  const sign = ownGender === "MALE" ? 1 : -1;
  for (let k = 0; k < dim; k++) {
    const mMean = mSum[k] / mCount;
    const fMean = fSum[k] / fCount;
    shifted[k] = enc.studentVecs[off + k] * invScale + sign * (fMean - mMean);
  }

  const out: FaceMatchItem[] = [];
  for (let i = 0; i < enc.studentIds.length; i++) {
    const sid = enc.studentIds[i];
    const g = genderById.get(sid);
    if (!g || g === ownGender) continue;
    const d = distVecToStudent(enc, shifted, i);
    out.push({ id: sid, dist: d, confidence: distToConfidence(d) });
  }
  out.sort((a, b) => a.dist - b.dist);
  return out.slice(0, limit);
}

/**
 * Shortest step-by-step face path from A to B across real R20 peers
 * using greedy/BFS over k nearest face neighbors at each hop.
 */
export function findFacePath(
  enc: DecodedEncodings,
  idA: string,
  idB: string,
  kNeighbors = 8
): { steps: { id: string; distFromPrev: number }[] } | null {
  const start = enc.studentIndexById.get(idA);
  const goal = enc.studentIndexById.get(idB);
  if (start === undefined || goal === undefined) return null;
  if (start === goal) return { steps: [{ id: idA, distFromPrev: 0 }] };

  const n = enc.studentIds.length;
  const dim = enc.dim;
  const invScale = 1 / enc.scale;
  const parent = new Int32Array(n).fill(-1);
  const stepDist = new Float32Array(n).fill(0);
  const visited = new Uint8Array(n);

  const queue: number[] = [start];
  visited[start] = 1;
  const curVec = new Float32Array(dim);

  while (queue.length > 0) {
    const u = queue.shift()!;
    getStudentFloatVec(enc, u, curVec);

    const dists: { idx: number; d: number }[] = [];
    for (let v = 0; v < n; v++) {
      if (visited[v]) continue;
      let sumSq = 0;
      const offV = v * dim;
      for (let k = 0; k < dim; k++) {
        const vv = enc.studentVecs[offV + k] * invScale;
        const d1 = curVec[k] - vv;
        sumSq += d1 * d1;
      }
      dists.push({ idx: v, d: Math.sqrt(sumSq) });
    }
    dists.sort((a, b) => a.d - b.d);

    // Expand closest local face neighbors; prioritize goal if within top kNeighbors * 2
    const candidates = dists.slice(0, kNeighbors);
    const goalCand = dists.find((x) => x.idx === goal);
    if (goalCand && dists.indexOf(goalCand) < kNeighbors * 3 && !candidates.includes(goalCand)) {
      candidates.push(goalCand);
    }

    for (const c of candidates) {
      if (visited[c.idx]) continue;
      visited[c.idx] = 1;
      parent[c.idx] = u;
      stepDist[c.idx] = c.d;
      if (c.idx === goal) {
        const rev: { id: string; distFromPrev: number }[] = [];
        let p = goal;
        while (p !== -1) {
          rev.push({ id: enc.studentIds[p], distFromPrev: stepDist[p] });
          p = parent[p];
        }
        rev.reverse();
        return { steps: rev };
      }
      queue.push(c.idx);
      if (queue.length > 260) break;
    }
  }
  return null;
}

/**
 * Closest lookalike pairs across the batch ("Hall of Lookalikes").
 */
export function findHallOfLookalikes(
  enc: DecodedEncodings,
  students: Student[],
  twins: TwinsData,
  limit = 12
) {
  const genderById = new Map(students.map((s) => [s.id, s.gender]));
  const dim = enc.dim;
  const invScale = 1 / enc.scale;
  const n = enc.studentIds.length;

  const samePairs: { idA: string; idB: string; dist: number; confidence: number }[] = [];
  const oppPairs: { idA: string; idB: string; dist: number; confidence: number }[] = [];

  for (let i = 0; i < n; i++) {
    const idA = enc.studentIds[i];
    const gA = genderById.get(idA);
    const offA = i * dim;
    for (let j = i + 1; j < n; j++) {
      const idB = enc.studentIds[j];
      const offB = j * dim;
      let sumSq = 0;
      for (let k = 0; k < dim; k++) {
        const d = (enc.studentVecs[offA + k] - enc.studentVecs[offB + k]) * invScale;
        sumSq += d * d;
      }
      if (sumSq > 0.34) continue; // fast early prune (< 0.58 Euclidean)
      const dist = Math.sqrt(sumSq);
      const item = { idA, idB, dist, confidence: distToConfidence(dist) };
      if (gA && gA === genderById.get(idB)) samePairs.push(item);
      else oppPairs.push(item);
    }
  }

  samePairs.sort((a, b) => a.dist - b.dist);
  oppPairs.sort((a, b) => a.dist - b.dist);

  const celebPairs: { id: string; celebName: string; dist: number; confidence: number }[] = [];
  for (const [id, entry] of Object.entries(twins.matches)) {
    const top = entry.celebs[0];
    if (top) {
      celebPairs.push({
        id,
        celebName: twins.celebrities[top[0]],
        dist: top[1],
        confidence: distToConfidence(top[1]),
      });
    }
  }
  celebPairs.sort((a, b) => a.dist - b.dist);

  return {
    sameGenderPairs: samePairs.slice(0, limit),
    oppositeGenderPairs: oppPairs.slice(0, limit),
    closestCelebPairs: celebPairs.slice(0, limit),
  };
}

/**
 * 2D PCA projection on 128-d embeddings using deflated power iteration.
 */
export function computeFacePcaMap(enc: DecodedEncodings): FacePcaResult {
  const n = enc.studentIds.length;
  const dim = enc.dim;
  const invScale = 1 / enc.scale;

  const mean = new Float64Array(dim);
  for (let i = 0; i < n; i++) {
    const off = i * dim;
    for (let k = 0; k < dim; k++) mean[k] += enc.studentVecs[off + k] * invScale;
  }
  for (let k = 0; k < dim; k++) mean[k] /= Math.max(1, n);

  const cov = new Float64Array(dim * dim);
  const diff = new Float64Array(dim);
  for (let i = 0; i < n; i++) {
    const off = i * dim;
    for (let k = 0; k < dim; k++) diff[k] = enc.studentVecs[off + k] * invScale - mean[k];
    for (let r = 0; r < dim; r++) {
      const dr = diff[r];
      const rowOff = r * dim;
      for (let c = r; c < dim; c++) {
        cov[rowOff + c] += dr * diff[c];
      }
    }
  }
  let totalVar = 0;
  for (let r = 0; r < dim; r++) {
    cov[r * dim + r] /= Math.max(1, n);
    totalVar += cov[r * dim + r];
    for (let c = r + 1; c < dim; c++) {
      const val = cov[r * dim + c] / Math.max(1, n);
      cov[r * dim + c] = val;
      cov[c * dim + r] = val;
    }
  }

  const powerIter = (mat: Float64Array): { vec: Float64Array; lambda: number } => {
    let v = new Float64Array(dim);
    for (let k = 0; k < dim; k++) v[k] = Math.sin(k * 1.37 + 0.5);
    const normalize = (arr: Float64Array) => {
      let norm = 0;
      for (let k = 0; k < dim; k++) norm += arr[k] * arr[k];
      norm = Math.sqrt(norm) || 1;
      for (let k = 0; k < dim; k++) arr[k] /= norm;
    };
    normalize(v);

    let lambda = 0;
    const next = new Float64Array(dim);
    for (let it = 0; it < 28; it++) {
      next.fill(0);
      for (let r = 0; r < dim; r++) {
        const rowOff = r * dim;
        let s = 0;
        for (let c = 0; c < dim; c++) s += mat[rowOff + c] * v[c];
        next[r] = s;
      }
      lambda = 0;
      for (let k = 0; k < dim; k++) lambda += v[k] * next[k];
      normalize(next);
      v.set(next);
    }
    return { vec: v, lambda };
  };

  const pc1 = powerIter(cov);
  const cov2 = new Float64Array(cov);
  for (let r = 0; r < dim; r++) {
    for (let c = 0; c < dim; c++) {
      cov2[r * dim + c] -= pc1.lambda * pc1.vec[r] * pc1.vec[c];
    }
  }
  const pc2 = powerIter(cov2);

  const projectVec = (vecArr: Int8Array, count: number) => {
    const out: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const off = i * dim;
      let px = 0;
      let py = 0;
      for (let k = 0; k < dim; k++) {
        const dv = vecArr[off + k] * invScale - mean[k];
        px += dv * pc1.vec[k];
        py += dv * pc2.vec[k];
      }
      out.push([px, py]);
    }
    return out;
  };

  const rawS = projectVec(enc.studentVecs, n);
  const rawC = projectVec(enc.celebVecs, enc.celebNames.length);
  let maxAbsX = 0.001;
  let maxAbsY = 0.001;
  for (const [x, y] of rawS) {
    if (Math.abs(x) > maxAbsX) maxAbsX = Math.abs(x);
    if (Math.abs(y) > maxAbsY) maxAbsY = Math.abs(y);
  }

  return {
    points: rawS.map(([x, y], i) => ({
      id: enc.studentIds[i],
      x: x / maxAbsX,
      y: y / maxAbsY,
    })),
    celebPoints: rawC.map(([x, y], idx) => ({
      index: idx,
      name: enc.celebNames[idx],
      x: x / maxAbsX,
      y: y / maxAbsY,
    })),
    varExplained: [
      Math.round((pc1.lambda / Math.max(1e-6, totalVar)) * 1000) / 10,
      Math.round((pc2.lambda / Math.max(1e-6, totalVar)) * 1000) / 10,
    ],
  };
}

/**
 * Deterministic k-means clustering into k natural face groups.
 */
export function computeFaceClusters(
  enc: DecodedEncodings,
  students: Student[],
  k = 12
): FaceGroupSummary[] {
  const n = enc.studentIds.length;
  const dim = enc.dim;
  const invScale = 1 / enc.scale;
  const studentMap = new Map(students.map((s) => [s.id, s]));

  // Evenly strided deterministic initialization across sorted student list
  const centroids: Float32Array[] = [];
  for (let c = 0; c < k; c++) {
    const idx = Math.floor((c * n) / k);
    const arr = new Float32Array(dim);
    getStudentFloatVec(enc, idx, arr);
    centroids.push(arr);
  }

  const assign = new Int32Array(n);
  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = distVecToStudent(enc, centroids[c], i);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      assign[i] = bestC;
    }

    for (let c = 0; c < k; c++) {
      const sum = new Float64Array(dim);
      let cnt = 0;
      for (let i = 0; i < n; i++) {
        if (assign[i] !== c) continue;
        cnt++;
        const off = i * dim;
        for (let m = 0; m < dim; m++) sum[m] += enc.studentVecs[off + m] * invScale;
      }
      if (cnt > 0) {
        for (let m = 0; m < dim; m++) centroids[c][m] = sum[m] / cnt;
      }
    }
  }

  const groups: FaceGroupSummary[] = [];
  for (let c = 0; c < k; c++) {
    const members: { id: string; idx: number; dist: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (assign[i] !== c) continue;
      members.push({
        id: enc.studentIds[i],
        idx: i,
        dist: distVecToStudent(enc, centroids[c], i),
      });
    }
    if (members.length === 0) continue;
    members.sort((a, b) => a.dist - b.dist);

    let bestCeleb = 0;
    let bestCelebDist = Infinity;
    for (let ci = 0; ci < enc.celebNames.length; ci++) {
      const d = distVecToCeleb(enc, centroids[c], ci);
      if (d < bestCelebDist) {
        bestCelebDist = d;
        bestCeleb = ci;
      }
    }

    const branchCount = new Map<string, number>();
    const distCount = new Map<string, number>();
    for (const m of members) {
      const s = studentMap.get(m.id);
      if (s?.branch) branchCount.set(s.branch, (branchCount.get(s.branch) ?? 0) + 1);
      if (s?.district) distCount.set(s.district, (distCount.get(s.district) ?? 0) + 1);
    }
    const topBranch = [...branchCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "R20";
    const topDistrict = [...distCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Mixed";

    groups.push({
      groupIndex: c + 1,
      medoidId: members[0].id,
      memberIds: members.map((m) => m.id),
      topCelebIndex: bestCeleb,
      topCelebName: enc.celebNames[bestCeleb],
      topBranch,
      topDistrict,
    });
  }

  return groups.sort((a, b) => b.memberIds.length - a.memberIds.length);
}

/**
 * Turn top celebrity distances into a normalized 100% lookalike mix.
 */
export function computeCelebMix(
  celebs: [number, number][],
  names: string[]
): { name: string; share: number }[] {
  const top = celebs.slice(0, 5);
  if (top.length === 0) return [];
  const weights = top.map(([, dist]) => Math.exp(-dist * 5));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  return top.map(([cIdx], idx) => ({
    name: names[cIdx] ?? "Unknown",
    share: Math.round((weights[idx] / total) * 100),
  }));
}
