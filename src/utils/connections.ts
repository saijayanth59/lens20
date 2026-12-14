import type { Student, TwinsData } from "../types/student";

export interface PathStep {
  student: Student;
  viaReason: string | null;
}

export interface AdmissionSlot {
  id: string;
  num: number;
  student: Student | null;
}

export interface SiblingGroup {
  phone: string;
  students: Student[];
}

export function getAb1Floor(room: string | null): string {
  if (!room) return "Unknown";
  const upper = room.toUpperCase();
  if (upper.includes("G0")) return "Ground Floor (G)";
  if (upper.includes("F0")) return "First Floor (F)";
  if (upper.includes("S0")) return "Second Floor (S)";
  return "Academic Block";
}

export function getAdmissionSlots(students: Student[]): {
  slots: AdmissionSlot[];
  missingIds: string[];
} {
  const byId = new Map(students.map((s) => [s.id, s]));
  const slots: AdmissionSlot[] = [];
  const missingIds: string[] = [];
  for (let num = 200001; num <= 201111; num++) {
    const id = `R${num}`;
    const student = byId.get(id) ?? null;
    slots.push({ id, num, student });
    if (!student) missingIds.push(id);
  }
  return { slots, missingIds };
}

export function findSharedPhoneGroups(students: Student[]): SiblingGroup[] {
  const byParent = new Map<string, Student[]>();
  for (const s of students) {
    if (!s.parentPhone || s.parentPhone.length < 10) continue;
    const arr = byParent.get(s.parentPhone) ?? [];
    arr.push(s);
    byParent.set(s.parentPhone, arr);
  }
  return [...byParent.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([phone, list]) => ({ phone, students: list }));
}

/**
 * Find the shortest meaningful social chain between Student A and Student B.
 * Prioritizes direct personal ties (rooms, schools, mandals, birthdays, face twins)
 * over broad same-branch connections.
 */
export function findConnectionChain(
  idA: string,
  idB: string,
  students: Student[],
  twins: TwinsData | null
): PathStep[] | null {
  const map = new Map(students.map((s) => [s.id, s]));
  const a = map.get(idA);
  const b = map.get(idB);
  if (!a || !b) return null;
  if (idA === idB) return [{ student: a, viaReason: null }];

  // Index high-value personal attributes -> students
  const buckets: { keyFn: (s: Student) => string | null; label: (v: string) => string; cost: number }[] = [
    { keyFn: (s) => s.parentPhone, label: () => "Same family phone", cost: 1 },
    { keyFn: (s) => s.classP2, label: (v) => `Same P2 room (${v})`, cost: 2 },
    { keyFn: (s) => s.classP1, label: (v) => `Same P1 room (${v})`, cost: 2 },
    { keyFn: (s) => s.school, label: (v) => `Same school (${v.slice(0, 24)})`, cost: 2 },
    { keyFn: (s) => s.pinCode, label: (v) => `Same PIN ${v}`, cost: 2 },
    { keyFn: (s) => s.mandal, label: (v) => `Same mandal (${v})`, cost: 2 },
    { keyFn: (s) => (s.dob ? s.dob.slice(5) : null), label: (v) => `Birthday twins (${v})`, cost: 2 },
    { keyFn: (s) => s.district, label: (v) => `Same district (${v})`, cost: 5 },
    { keyFn: (s) => s.branch, label: (v) => `Same branch (${v})`, cost: 7 },
  ];

  const groups = buckets.map((bSpec) => {
    const g = new Map<string, Student[]>();
    for (const s of students) {
      const k = bSpec.keyFn(s);
      if (!k) continue;
      const arr = g.get(k) ?? [];
      arr.push(s);
      g.set(k, arr);
    }
    return { ...bSpec, g };
  });

  // 0-k Dijkstra across personal groups (lazy neighbor expansion)
  const dist = new Map<string, number>([[idA, 0]]);
  const parent = new Map<string, { prev: string; reason: string }>();
  const visited = new Set<string>();
  const queue: { id: string; cost: number }[] = [{ id: idA, cost: 0 }];

  while (queue.length > 0) {
    queue.sort((x, y) => x.cost - y.cost);
    const cur = queue.shift()!;
    if (visited.has(cur.id)) continue;
    visited.add(cur.id);
    if (cur.id === idB) break;
    if (cur.cost > 22) break;

    const u = map.get(cur.id);
    if (!u) continue;

    const relax = (vId: string, edgeCost: number, reason: string) => {
      if (visited.has(vId)) return;
      const nc = cur.cost + edgeCost;
      if (nc < (dist.get(vId) ?? Infinity)) {
        dist.set(vId, nc);
        parent.set(vId, { prev: cur.id, reason });
        queue.push({ id: vId, cost: nc });
      }
    };

    for (const bg of groups) {
      const k = bg.keyFn(u);
      if (!k) continue;
      const list = bg.g.get(k);
      if (!list) continue;
      const reason = bg.label(k);
      // Skip expanding giant 300+ buckets unless target itself is inside them
      if (list.length > 80) {
        if (list.some((x) => x.id === idB)) {
          relax(idB, bg.cost, reason);
        }
        continue;
      }
      for (const nxt of list) {
        if (nxt.id !== u.id) relax(nxt.id, bg.cost, reason);
      }
    }

    if (twins) {
      const entry = twins.matches[u.id];
      entry?.peers.slice(0, 3).forEach(([pId]) => {
        relax(pId, 2, "Close face lookalike");
      });
    }
  }

  if (!parent.has(idB)) return null;

  const chain: PathStep[] = [];
  let walk: string | undefined = idB;
  while (walk) {
    const stu = map.get(walk);
    const link = parent.get(walk);
    if (!stu) break;
    chain.push({ student: stu, viaReason: link?.reason ?? null });
    walk = link?.prev;
  }
  chain.reverse();
  return chain;
}
