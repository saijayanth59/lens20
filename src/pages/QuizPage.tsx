import { useEffect, useMemo, useState } from "react";
import { StudentAvatar } from "../components/StudentAvatar";
import type { Student, TwinsData } from "../types/student";
import { loadTwins } from "../utils/data";

interface QuizPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

const QUIZ_BEST_KEY = "bros-quiz-best";

export function QuizPage({ students, onSelectStudent }: QuizPageProps) {
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [roundSeed, setRoundSeed] = useState(() => Math.floor(Math.random() * 100000));
  const [revealedClues, setRevealedClues] = useState(1);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(QUIZ_BEST_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    loadTwins().then(setTwins).catch(() => {});
  }, []);

  const eligible = useMemo(
    () => students.filter((s) => s.branch && s.classP1 && s.classP2 && s.district),
    [students]
  );

  const round = useMemo(() => {
    if (eligible.length < 4) return null;
    const target = eligible[roundSeed % eligible.length];

    // Pick 3 tricky distractors from same district or branch when available
    const nearPool = eligible.filter(
      (s) => s.id !== target.id && (s.branch === target.branch || s.district === target.district)
    );
    const distractors: Student[] = [];
    let step = (roundSeed * 7 + 13) % Math.max(1, nearPool.length);
    for (let k = 0; k < nearPool.length && distractors.length < 3; k++) {
      const cand = nearPool[(step + k * 5) % nearPool.length];
      if (cand && cand.id !== target.id && !distractors.some((d) => d.id === cand.id)) {
        distractors.push(cand);
      }
    }
    while (distractors.length < 3) {
      const cand = eligible[(roundSeed + distractors.length * 19 + 3) % eligible.length];
      if (cand.id !== target.id && !distractors.some((d) => d.id === cand.id)) {
        distractors.push(cand);
      }
    }

    const choices = [target, ...distractors];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = (roundSeed + i * 31) % (i + 1);
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }

    const celebIdx = twins?.matches[target.id]?.celebs[0]?.[0];
    const celebName = celebIdx !== undefined && twins ? twins.celebrities[celebIdx] : null;

    const clues = [
      `Started in PUC-1 room ${target.classP1}, moved to ${target.classP2}, and joined ${target.branch}.`,
      `Home is ${target.mandal ?? "—"}, ${target.district ?? "—"}${target.pinCode ? ` (${target.pinCode})` : ""}.`,
      `Studied at ${target.school ?? "an R20 feeder school"}${target.cgpa ? ` · CGPA ${target.cgpa.toFixed(2)}` : ""}.`,
      celebName
        ? `Batch serial ${target.id.slice(0, 5)}xx · Closest celeb twin is ${celebName}.`
        : `ID starts with ${target.id.slice(0, 5)}xx · Gender: ${target.gender === "MALE" ? "Male" : "Female"}.`,
    ];

    return { target, choices, clues };
  }, [eligible, roundSeed, twins]);

  const searchHits = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    return students
      .filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
      .slice(0, 6);
  }, [students, searchText]);

  const submitGuess = (id: string) => {
    if (!round || pickedId) return;
    setPickedId(id);
    if (id === round.target.id) {
      const next = streak + 1;
      setStreak(next);
      if (next > bestStreak) {
        setBestStreak(next);
        try {
          localStorage.setItem(QUIZ_BEST_KEY, String(next));
        } catch {
          // ignore
        }
      }
    } else {
      setStreak(0);
    }
  };

  const nextRound = () => {
    setRoundSeed(Math.floor(Math.random() * 100000));
    setRevealedClues(1);
    setPickedId(null);
    setSearchText("");
  };

  if (!round) return null;
  const solved = pickedId !== null;
  const won = pickedId === round.target.id;

  return (
    <div className="space-y-6">
      <section className="folio-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl">Guess who?</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Name the classmate from batch clues. Use fewer clues to keep your streak going.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
            <span className="folio-pill rounded-full px-3 py-1">Streak: {streak}</span>
            <span className="folio-pill rounded-full px-3 py-1 text-[var(--accent)]">Best: {bestStreak}</span>
            <button
              type="button"
              onClick={() => setSearchMode((m) => !m)}
              className="folio-pill rounded-full px-3 py-1 hover:bg-[var(--surface-hover)]"
            >
              {searchMode ? "Use 4 choices" : "Hard mode: type name"}
            </button>
          </div>
        </div>

        {/* Progressive Clues */}
        <div className="mt-5 space-y-2.5">
          {round.clues.slice(0, solved ? 4 : revealedClues).map((c, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-sm"
            >
              <span className="mr-2 font-mono-tech text-xs text-[var(--accent)]">Clue {idx + 1}</span>
              <span>{c}</span>
            </div>
          ))}

          {!solved && revealedClues < 4 ? (
            <button
              type="button"
              onClick={() => setRevealedClues((c) => Math.min(4, c + 1))}
              className="folio-pill rounded-full px-4 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
            >
              Reveal clue {revealedClues + 1} of 4
            </button>
          ) : null}
        </div>

        {/* Answer Input */}
        {!solved ? (
          searchMode ? (
            <div className="mt-5">
              <label htmlFor="quiz-search" className="mb-1.5 block font-mono-tech text-xs text-[var(--ink-muted)]">
                Type a student name or ID to guess
              </label>
              <input
                id="quiz-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Start typing..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm"
              />
              {searchHits.length > 0 ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {searchHits.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => submitGuess(s.id)}
                      className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs hover:bg-[var(--surface-hover)]"
                    >
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">{s.id}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {round.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => submitGuess(c.id)}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 text-left transition hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]"
                >
                  <div className="font-display text-xl">{c.name}</div>
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    {c.branch} · {c.district}
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="mt-6 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => onSelectStudent(round.target)}>
                  <StudentAvatar id={round.target.id} name={round.target.name} className="h-16 w-16 rounded-2xl" />
                </button>
                <div>
                  <div className="font-mono-tech text-xs font-semibold text-[var(--accent)]">
                    {won ? "Correct!" : "Not quite — it was:"}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectStudent(round.target)}
                    className="font-display text-2xl hover:underline"
                  >
                    {round.target.name}
                  </button>
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    {round.target.id} · {round.target.branch} · {round.target.mandal}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={nextRound}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                Next round →
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
