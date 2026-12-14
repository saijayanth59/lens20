import type { Student, TwinsData } from "../types/student";
import {
  calculateAge,
  computeFlames,
  distToConfidence,
  formatDobDisplay,
  isBirthdayOn,
  parseDobParts,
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
  twins: TwinsData | null
): CopilotReply {
  const q = prompt.trim();
  const ql = q.toLowerCase();

  // 1. Check FLAMES between two students
  const mentioned = findStudentMention(q, students);
  if (ql.includes("flame") && mentioned.length >= 2) {
    const [a, b] = mentioned;
    const res = computeFlames(a.name, b.name);
    return {
      text: `Ran the FLAMES reel for **${a.name}** & **${b.name}**: they land on **${res.label}**! (${res.remainingCount} unmatched letter difference).`,
      studentIds: [a.id, b.id],
    };
  }

  // 2. Check Celebrity / Twin lookalike query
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
        text: `**${s.name}** (${s.id}) matches closest with celebrity **${celebName}** at **${celebPct}%** similarity, and classmate **${topPeer?.[0] ?? "N/A"}** at **${peerPct}%**!`,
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

  // 3. Direct single student dossier query
  if (
    mentioned.length === 1 &&
    (ql.includes("who is") || ql.includes("about") || ql.includes("tell me") || ql.includes("gpa") || ql.includes("rank") || ql.includes("profile") || /R20\d{4}/i.test(q))
  ) {
    const s = mentioned[0];
    const age = calculateAge(s.dob);
    const semVals = SEM_KEYS.filter((k) => s.gpas[k] !== undefined).map((k) => ({
      label: SEM_LABELS[k],
      value: s.gpas[k] as number,
    }));
    return {
      text:
        `**${s.name}** (\`${s.id}\`) · **${s.branch ?? "N/A"}**${s.rank ? ` (Branch Rank #${s.rank})` : ""}\n` +
        `• CGPA: **${s.cgpa ?? "N/A"}** · Age: **${age ?? "N/A"}** (DOB: ${formatDobDisplay(s.dob)})\n` +
        `• From **${s.mandal ?? "N/A"}**, **${s.district ?? "N/A"}** · School: ${s.school ?? "N/A"}\n` +
        `• Sections: PUC-1 \`${s.classP1 ?? "—"}\` / PUC-2 \`${s.classP2 ?? "—"}\``,
      studentIds: [s.id],
      chart: semVals.length > 0 ? { title: `${s.id} Semester SGPA Trajectory`, bars: semVals } : undefined,
    };
  }

  // 4. Birthdays today / tomorrow / by month
  if (ql.includes("birthday") || ql.includes("bday") || ql.includes("born")) {
    const now = new Date();
    if (ql.includes("tomorrow")) {
      const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const list = students.filter((s) => isBirthdayOn(s.dob, tom));
      return {
        text: list.length
          ? `Found **${list.length}** birthday${list.length > 1 ? "s" : ""} tomorrow! Click any chip below to view their dossier.`
          : "No R20 birthdays tomorrow — check the Birthday Chronicles page for the upcoming week!",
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
        text: `There are **${list.length}** students born in **${MONTH_NAMES[monthIdx].toUpperCase()}**. Showing the first 12 below:`,
        studentIds: list.slice(0, 12).map((s) => s.id),
        chart: {
          title: `Birthdays across ${MONTH_SHORT[monthIdx].toUpperCase()}`,
          bars: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 16).map(([label, value]) => ({ label, value })),
        },
      };
    }
    const todayList = students.filter((s) => isBirthdayOn(s.dob, now));
    return {
      text: todayList.length
        ? `🎉 **${todayList.length}** R20 student${todayList.length > 1 ? "s celebrate" : " celebrates"} their birthday today!`
        : "No student birthdays fall on today's exact date — ask me about a specific month like *\"birthdays in May\"* or check Birthday Chronicles!",
      studentIds: todayList.map((s) => s.id),
    };
  }

  // 5. Blood group lookup (e.g. "O-", "AB+", "blood")
  const bgMatch = q.match(/\b(AB|A|B|O)\s*([+-])\b/i);
  if (bgMatch || ql.includes("blood")) {
    if (bgMatch) {
      const target = `${bgMatch[1].toUpperCase()}${bgMatch[2]}`;
      const branchHit = BRANCHES.find((b) => new RegExp(`\\b${b}\\b`, "i").test(q));
      const list = students.filter(
        (s) => s.bloodGroupClean === target && (!branchHit || s.branch === branchHit)
      );
      return {
        text: `Found **${list.length}** students with **${target}** blood group${branchHit ? ` in **${branchHit}**` : ""}.`,
        studentIds: list.slice(0, 16).map((s) => s.id),
      };
    }
    const counts = new Map<string, number>();
    for (const s of students) {
      if (s.bloodGroupClean) counts.set(s.bloodGroupClean, (counts.get(s.bloodGroupClean) ?? 0) + 1);
    }
    const bars = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
    return {
      text: "Here's the normalized Blood Group breakdown across reported students. Ask for a specific type like *\"who has O-\"*!",
      chart: { title: "Blood Group Distribution", bars },
    };
  }

  // 6. Toppers / Highest CGPA / Branch rankings
  if (ql.includes("top") || ql.includes("highest") || ql.includes("cgpa") || ql.includes("gpa") || ql.includes("rank")) {
    const branchHit = BRANCHES.find((b) => new RegExp(`\\b${b}\\b`, "i").test(q));
    if (ql.includes("average") || ql.includes("avg") || ql.includes("by branch") || ql.includes("compare branch")) {
      const bars = BRANCHES.filter((b) => b !== "GONE").map((b) => {
        const vals = students.filter((s) => s.branch === b && s.cgpa !== null).map((s) => s.cgpa as number);
        const avg = vals.length ? Math.round((vals.reduce((a, c) => a + c, 0) / vals.length) * 100) / 100 : 0;
        return { label: b, value: avg };
      });
      return {
        text: "Average Engineering CGPA across all active R20 branches:",
        chart: { title: "Average CGPA by Branch", bars },
      };
    }
    const pool = students.filter((s) => s.cgpa !== null && (!branchHit || s.branch === branchHit));
    const top = [...pool].sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0)).slice(0, 10);
    return {
      text: `Here are the **Top ${top.length} CGPA leaders**${branchHit ? ` in **${branchHit}**` : " across R20"}:`,
      studentIds: top.map((s) => s.id),
      chart: {
        title: branchHit ? `${branchHit} Top 10 CGPA` : "R20 Top 10 CGPA",
        bars: top.map((s) => ({ label: s.name.split(" ").slice(-1)[0], value: s.cgpa ?? 0 })),
      },
    };
  }

  // 7. District / Mandal / Place queries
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
        text: `**${list.length}** students hail from **${matchedDistrict}** across **${mandals.size}** mandals! Top mandals:`,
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
      text: `Students span **${counts.size}** districts. Here are the top 12 districts by headcount:`,
      chart: { title: "Students by District", bars },
    };
  }

  // 8. Branch / Gender breakdown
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
          title: `${branchMention} Gender Split`,
          bars: [
            { label: "MALE", value: boys },
            { label: "FEMALE", value: girls },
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
      text: `R20 has **${students.length}** students total (**${boys}** Male, **${students.length - boys}** Female). Branch distribution:`,
      chart: { title: "Students by Branch", bars },
    };
  }

  // 9. Fallback: search by keyword across name/school/mandal
  const kw = ql.replace(/[?.,!]/g, "").split(/\s+/).filter((w) => w.length >= 3);
  if (kw.length > 0) {
    const hits = students.filter((s) =>
      kw.some(
        (w) =>
          s.name.toLowerCase().includes(w) ||
          (s.mandal?.toLowerCase().includes(w) ?? false) ||
          (s.school?.toLowerCase().includes(w) ?? false)
      )
    );
    if (hits.length > 0) {
      return {
        text: `Found **${hits.length}** student${hits.length > 1 ? "s" : ""} matching your query:`,
        studentIds: hits.slice(0, 12).map((s) => s.id),
      };
    }
  }

  return {
    text:
      "I'm **Samantha (Offline Telemetry Mode)**! Try asking me things like:\n" +
      "• *\"Top 10 CSE students\"* or *\"Average CGPA by branch\"*\n" +
      "• *\"How many students from Guntur?\"* or *\"Who has O- blood group?\"*\n" +
      "• *\"Birthdays in May\"* or *\"Tell me about R200001\"*\n" +
      "• *\"Who looks like R200001?\"* or *\"Flames between R200001 and R200002\"*",
  };
}

export async function askByokGemini(
  apiKey: string,
  prompt: string,
  students: Student[]
): Promise<string> {
  const branchesSummary = BRANCHES.map((b) => `${b}:${students.filter((s) => s.branch === b).length}`).join(", ");
  const systemText =
    "You are Samantha, a playful, friendly campus yearbook assistant for the R20 student cohort (1,082 students). " +
    "Give concise, upbeat answers grounded strictly in the provided cohort stats or mention that the user can inspect exact student records via the offline search/tabs. " +
    `Cohort stats: total=${students.length}, branches=[${branchesSummary}].`;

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
    throw new Error(`Gemini API responded with ${res.status}`);
  }
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "Hmm, couldn't read a response — try switching to Offline Copilot mode!";
}
