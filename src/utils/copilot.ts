import type { Student, TwinsData } from "../types/student";
import { findConnectionChain, getAdmissionSlots } from "./connections";
import {
  calculateAge,
  computeFlames,
  computePhaseAverage,
  distToConfidence,
  ENG_KEYS,
  formatDobDisplay,
  getCompatibleDonorTypes,
  isBirthdayOn,
  matchStudentQuery,
  parseDobParts,
  PUC_KEYS,
  SEM_KEYS,
  SEM_LABELS,
} from "./data";

export interface CopilotChartBar {
  label: string;
  value: number;
}

export interface CopilotReply {
  text: string;
  studentIds?: string[];
  chart?: {
    title: string;
    bars: CopilotChartBar[];
  };
}

const BRANCHES = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "CHEM", "MME", "GONE"];
const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
const MONTH_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function findStudentMention(query: string, students: Student[]): Student[] {
  const idMatches = query.match(/R20\d{4}/gi) ?? [];
  const found: Student[] = [];
  for (const rawId of idMatches) {
    const match = students.find((s) => s.id.toUpperCase() === rawId.toUpperCase());
    if (match && !found.some((x) => x.id === match.id)) found.push(match);
  }
  if (found.length > 0) return found;

  const qLower = query.toLowerCase();
  const scored: { s: Student; score: number }[] = [];
  for (const s of students) {
    const nameLower = s.name.toLowerCase();
    if (qLower.includes(nameLower)) {
      scored.push({ s, score: 100 + nameLower.length });
      continue;
    }
    const tokens = nameLower.split(/\s+/).filter((t) => t.length >= 4);
    const hits = tokens.filter((t) => qLower.includes(t));
    if (hits.length >= 2) {
      scored.push({ s, score: hits.length * 20 + hits.join("").length });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((x) => x.s);
}

export function answerOfflineCopilot(
  prompt: string,
  students: Student[],
  twins: TwinsData | null,
  me: Student | null = null
): CopilotReply {
  const q = prompt.trim();
  const ql = q.toLowerCase();

  const asksSelf = /\b(my|me|mine|i|am i)\b/i.test(q);
  let mentioned = findStudentMention(q, students);
  if (asksSelf && me && !mentioned.some((m) => m.id === me.id)) {
    mentioned = [me, ...mentioned];
  }

  // 1. How am I / A connected to B
  if ((ql.includes("connect") || ql.includes("path") || ql.includes("chain") || ql.includes("how do")) && mentioned.length >= 2) {
    const [a, b] = mentioned;
    const chain = findConnectionChain(a.id, b.id, students, twins);
    if (chain && chain.length >= 2) {
      const stepsText = chain
        .map((st, idx) => (idx === 0 ? st.student.name : `--[${st.viaReason}]--> ${st.student.name}`))
        .join(" ");
      return {
        text: `Found a **${chain.length - 1}-step** path between **${a.name}** and **${b.name}**:\n${stepsText}`,
        studentIds: chain.map((c) => c.student.id),
      };
    }
  }

  // 2. Missing admission slots
  if (ql.includes("missing id") || ql.includes("missing slot") || ql.includes("gap")) {
    const { missingIds } = getAdmissionSlots(students);
    return {
      text: `Out of 1,111 admission numbers (R200001–R201111), **${missingIds.length}** numbers are not in the batch sheet: ${missingIds.slice(0, 10).join(", ")}... (see Insights -> Admissions for all ${missingIds.length}).`,
    };
  }

  // 3. Beat PUC / Gravity defiers / Comebacks
  if (ql.includes("comeback") || ql.includes("beat puc") || ql.includes("improved")) {
    const list = students
      .map((s) => {
        const puc = computePhaseAverage(s, PUC_KEYS);
        const eng = computePhaseAverage(s, ENG_KEYS);
        if (puc === null || eng === null) return null;
        return { s, delta: Math.round((eng - puc) * 100) / 100 };
      })
      .filter((x): x is { s: Student; delta: number } => x !== null && x.delta > 0)
      .sort((a, b) => b.delta - a.delta);
    return {
      text: `Only **${list.length}** students raised their average from PUC into Engineering! Top improvers:`,
      studentIds: list.slice(0, 8).map((x) => x.s.id),
    };
  }

  // 4. Recent / Latest / Youngest / Oldest
  if (ql.includes("latest") || ql.includes("recent") || ql.includes("youngest") || ql.includes("oldest")) {
    const withDob = students.filter((s) => s.dob);
    const sorted = [...withDob].sort((a, b) =>
      ql.includes("oldest")
        ? (a.dob ?? "").localeCompare(b.dob ?? "")
        : (b.dob ?? "").localeCompare(a.dob ?? "")
    );
    const top = sorted.slice(0, 8);
    return {
      text: ql.includes("oldest")
        ? `Earliest birth dates (oldest) in the R20 batch:`
        : `Most recent birth dates (youngest) sorted by recency:`,
      studentIds: top.map((s) => s.id),
    };
  }

  // 5. My classmates (P1 or P2)
  if ((ql.includes("classmate") || ql.includes("roommate") || ql.includes("room")) && mentioned.length >= 1) {
    const target = mentioned[0];
    const p2Peers = students.filter((s) => s.id !== target.id && target.classP2 && s.classP2 === target.classP2);
    return {
      text: `**${target.name}** was in PUC-1 room **${target.classP1 ?? "—"}** and PUC-2 room **${target.classP2 ?? "—"}** with **${p2Peers.length}** other students.`,
      studentIds: p2Peers.slice(0, 12).map((s) => s.id),
    };
  }

  // 6. FLAMES between two students
  if (ql.includes("flame") && mentioned.length >= 2) {
    const [a, b] = mentioned;
    const res = computeFlames(a.name, b.name);
    return {
      text: `FLAMES between **${a.name}** & **${b.name}** lands on **${res.label}** (${res.remainingCount} leftover letters).`,
      studentIds: [a.id, b.id],
    };
  }

  // 7. Celebrity / Twin lookalike query
  if ((ql.includes("look") || ql.includes("celeb") || ql.includes("twin")) && mentioned.length >= 1 && twins) {
    const s = mentioned[0];
    const entry = twins.matches[s.id];
    if (entry) {
      const topCeleb = entry.celebs[0];
      const topPeer = entry.peers[0];
      const celebName = topCeleb ? twins.celebrities[topCeleb[0]] : "Unknown";
      const celebPct = topCeleb ? distToConfidence(topCeleb[1]) : 0;
      const peerPct = topPeer ? distToConfidence(topPeer[1]) : 0;
      return {
        text: `**${s.name}** (${s.id}) matches celebrity **${celebName}** at **${celebPct}%** and classmate **${topPeer?.[0] ?? "N/A"}** at **${peerPct}%**.`,
        studentIds: topPeer ? [s.id, topPeer[0]] : [s.id],
        chart: {
          title: `Top Celebrity Matches for ${s.name.split(" ")[0]}`,
          bars: entry.celebs.slice(0, 5).map(([cidx, dist]) => ({
            label: twins.celebrities[cidx],
            value: distToConfidence(dist),
          })),
        },
      };
    }
  }

  // 8. Blood donor / Blood group lookup
  const bgMatch = q.match(/\b(AB|A|B|O)\s*([+-])\b/i);
  if (bgMatch || ql.includes("blood") || ql.includes("donate")) {
    if (ql.includes("donate") && (bgMatch || (asksSelf && me?.bloodGroupClean))) {
      const recType = bgMatch ? `${bgMatch[1].toUpperCase()}${bgMatch[2]}` : me!.bloodGroupClean!;
      const compat = getCompatibleDonorTypes(recType);
      const list = students.filter((s) => s.bloodGroupClean && compat.includes(s.bloodGroupClean));
      return {
        text: `For **${recType}** blood, compatible donors are **${compat.join(", ")}** (**${list.length}** students in batch):`,
        studentIds: list.slice(0, 12).map((s) => s.id),
      };
    }
    if (bgMatch) {
      const target = `${bgMatch[1].toUpperCase()}${bgMatch[2]}`;
      const branchHit = BRANCHES.find((b) => new RegExp(`\\b${b}\\b`, "i").test(q));
      const list = students.filter(
        (s) => s.bloodGroupClean === target && (!branchHit || s.branch === branchHit)
      );
      return {
        text: `Found **${list.length}** students with **${target}** blood${branchHit ? ` in **${branchHit}**` : ""}.`,
        studentIds: list.slice(0, 16).map((s) => s.id),
      };
    }
    const counts = new Map<string, number>();
    for (const s of students) {
      if (s.bloodGroupClean) counts.set(s.bloodGroupClean, (counts.get(s.bloodGroupClean) ?? 0) + 1);
    }
    const bars = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
    return {
      text: "Blood groups across reported students. Ask *\"who has O-\"* or *\"who can donate to AB-\"*.",
      chart: { title: "Blood Groups", bars },
    };
  }

  // 9. Single student or "me" profile query
  if (
    mentioned.length >= 1 &&
    (asksSelf || ql.includes("who is") || ql.includes("about") || ql.includes("tell me") || ql.includes("gpa") || ql.includes("rank") || ql.includes("profile") || /R20\d{4}/i.test(q))
  ) {
    const s = mentioned[0];
    const age = calculateAge(s.dob);
    const semVals = SEM_KEYS.filter((k) => s.gpas[k] !== undefined && s.gpas[k]! > 0).map((k) => ({
      label: SEM_LABELS[k],
      value: s.gpas[k] as number,
    }));
    return {
      text:
        `**${s.name}** (\`${s.id}\`) · **${s.branch ?? "N/A"}**${s.overallRank ? ` (#${s.overallRank} Overall)` : ""}${s.rank ? ` · Branch Rank #${s.rank}` : ""}\n` +
        `• CGPA: **${s.cgpa ?? "N/A"}** · Age: **${age ?? "N/A"}** (${formatDobDisplay(s.dob)})\n` +
        `• From **${s.mandal ?? "N/A"}**, **${s.district ?? "N/A"}**${s.pinCode ? ` (${s.pinCode})` : ""} · ${s.school ?? "N/A"}\n` +
        `• Rooms: \`${s.classP1 ?? "—"}\` → \`${s.classP2 ?? "—"}\``,
      studentIds: [s.id],
      chart: semVals.length > 0 ? { title: `${s.id} Semester Grades`, bars: semVals } : undefined,
    };
  }

  // 10. Birthdays
  if (ql.includes("birthday") || ql.includes("bday") || ql.includes("born")) {
    const now = new Date();
    if (ql.includes("tomorrow")) {
      const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const list = students.filter((s) => isBirthdayOn(s.dob, tom));
      return {
        text: list.length
          ? `Found **${list.length}** birthday${list.length > 1 ? "s" : ""} tomorrow.`
          : "No R20 birthdays tomorrow — check the Birthdays tab for upcoming dates.",
        studentIds: list.map((s) => s.id),
      };
    }
    const monthIdx = MONTH_NAMES.findIndex((m, idx) => ql.includes(m) || new RegExp(`\\b${MONTH_SHORT[idx]}\\b`).test(ql));
    if (monthIdx >= 0) {
      const list = students.filter((s) => parseDobParts(s.dob)?.month === monthIdx + 1);
      const byDay = new Map<string, number>();
      for (const s of list) {
        const d = String(parseDobParts(s.dob)?.day ?? 0).padStart(2, "0");
        byDay.set(d, (byDay.get(d) ?? 0) + 1);
      }
      return {
        text: `**${list.length}** students were born in **${MONTH_NAMES[monthIdx].toUpperCase()}**. First 12 below:`,
        studentIds: list.slice(0, 12).map((s) => s.id),
        chart: {
          title: `Birthdays in ${MONTH_SHORT[monthIdx].toUpperCase()}`,
          bars: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 16).map(([label, value]) => ({ label, value })),
        },
      };
    }
    const todayList = students.filter((s) => isBirthdayOn(s.dob, now));
    return {
      text: todayList.length
        ? `**${todayList.length}** R20 student${todayList.length > 1 ? "s celebrate" : " celebrates"} a birthday today.`
        : "No birthdays fall on today's exact date — ask about any month like *\"birthdays in May\"*.",
      studentIds: todayList.map((s) => s.id),
    };
  }

  // 11. Toppers / Average CGPA by branch
  if (ql.includes("top") || ql.includes("highest") || ql.includes("cgpa") || ql.includes("gpa") || ql.includes("rank")) {
    const branchHit = BRANCHES.find((b) => new RegExp(`\\b${b}\\b`, "i").test(q));
    if (ql.includes("average") || ql.includes("avg") || ql.includes("by branch") || ql.includes("compare branch")) {
      const bars = BRANCHES.filter((b) => b !== "GONE").map((b) => {
        const vals = students.filter((s) => s.branch === b && s.cgpa !== null).map((s) => s.cgpa as number);
        const avg = vals.length ? Math.round((vals.reduce((a, c) => a + c, 0) / vals.length) * 100) / 100 : 0;
        return { label: b, value: avg };
      });
      return {
        text: "Average CGPA by branch:",
        chart: { title: "Average CGPA by Branch", bars },
      };
    }
    const pool = students.filter((s) => s.cgpa !== null && (!branchHit || s.branch === branchHit));
    const top = [...pool].sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0)).slice(0, 10);
    return {
      text: `Top ${top.length} CGPA leaders${branchHit ? ` in **${branchHit}**` : " across R20"}:`,
      studentIds: top.map((s) => s.id),
      chart: {
        title: branchHit ? `${branchHit} Top 10` : "R20 Top 10 CGPA",
        bars: top.map((s) => ({ label: s.name.split(" ").slice(-1)[0], value: s.cgpa ?? 0 })),
      },
    };
  }

  // 12. PIN / District / Mandal
  const pinMatch = q.match(/\b(5\d{5})\b/);
  if (pinMatch) {
    const list = students.filter((s) => s.pinCode === pinMatch[1]);
    return {
      text: `Found **${list.length}** students with PIN code **${pinMatch[1]}**:`,
      studentIds: list.slice(0, 16).map((s) => s.id),
    };
  }

  const matchedDistrict = [...new Set(students.map((s) => s.district).filter(Boolean) as string[])].find((d) =>
    ql.includes(d.toLowerCase())
  );
  if (matchedDistrict || ql.includes("district") || ql.includes("where") || ql.includes("place")) {
    if (matchedDistrict) {
      const list = students.filter((s) => s.district === matchedDistrict);
      const mandals = new Map<string, number>();
      for (const s of list) {
        const m = s.mandal ?? "Unknown";
        mandals.set(m, (mandals.get(m) ?? 0) + 1);
      }
      const bars = [...mandals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, value]) => ({ label, value }));
      return {
        text: `**${list.length}** students come from **${matchedDistrict}** across **${mandals.size}** mandals.`,
        studentIds: list.slice(0, 10).map((s) => s.id),
        chart: { title: `Top Mandals in ${matchedDistrict}`, bars },
      };
    }
    const counts = new Map<string, number>();
    for (const s of students) {
      if (s.district) counts.set(s.district, (counts.get(s.district) ?? 0) + 1);
    }
    const bars = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([label, value]) => ({ label, value }));
    return {
      text: `Students come from **${counts.size}** districts. Top 12:`,
      chart: { title: "Students by District", bars },
    };
  }

  // 13. Branch / Gender counts
  const branchMention = BRANCHES.find((b) => new RegExp(`\\b${b}\\b`, "i").test(q));
  if (branchMention || ql.includes("branch") || ql.includes("gender") || ql.includes("boys") || ql.includes("girls") || ql.includes("how many")) {
    if (branchMention) {
      const list = students.filter((s) => s.branch === branchMention);
      const boys = list.filter((s) => s.gender === "MALE").length;
      const girls = list.length - boys;
      return {
        text: `**${branchMention}** has **${list.length}** students (**${boys}** boys, **${girls}** girls).`,
        studentIds: list.slice(0, 10).map((s) => s.id),
        chart: {
          title: `${branchMention} Split`,
          bars: [
            { label: "Boys", value: boys },
            { label: "Girls", value: girls },
          ],
        },
      };
    }
    const bars = BRANCHES.map((b) => ({
      label: b,
      value: students.filter((s) => s.branch === b).length,
    }));
    const boys = students.filter((s) => s.gender === "MALE").length;
    return {
      text: `R20 has **${students.length}** students (**${boys}** boys, **${students.length - boys}** girls).`,
      chart: { title: "Students by Branch", bars },
    };
  }

  // 14. Phone / school / mandal keyword search
  const kw = ql.replace(/[?.,!]/g, "").split(/\s+/).filter((w) => w.length >= 3);
  if (kw.length > 0) {
    const hits = students.filter((s) => kw.some((w) => matchStudentQuery(s, w)));
    if (hits.length > 0) {
      return {
        text: `Found **${hits.length}** matching students:`,
        studentIds: hits.slice(0, 12).map((s) => s.id),
      };
    }
  }

  return {
    text:
      "Ask me anything about R20 — try:\n" +
      "• *\"What is my rank and grade chart?\"* or *\"Who looks like me?\"*\n" +
      "• *\"How am I connected to R200001?\"* or *\"Who was in my P2 room?\"*\n" +
      "• *\"Who can donate blood to O+?\"* or *\"Missing IDs\"*\n" +
      "• *\"Top 10 CSE students\"* or *\"Birthdays in May\"*",
  };
}

export async function askByokGemini(
  apiKey: string,
  prompt: string,
  students: Student[]
): Promise<string> {
  const branchesSummary = BRANCHES.map((b) => `${b}:${students.filter((s) => s.branch === b).length}`).join(", ");
  const systemText =
    "You are Samantha, a helpful yearbook assistant for the R20 batch (1,082 students). " +
    "Answer plainly and concisely using only known facts. " +
    `Batch stats: total=${students.length}, branches=[${branchesSummary}].`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini responded with ${res.status}`);
  }
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "Could not read a response — try an offline question.";
}
