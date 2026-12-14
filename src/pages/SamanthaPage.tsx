import { useEffect, useMemo, useRef, useState } from "react";
import { BarChartSvg } from "../components/Charts";
import { useMe } from "../hooks/useProfile";
import type { Student, TwinsData } from "../types/student";
import { answerOfflineCopilot, askByokGemini, type CopilotChartBar } from "../utils/copilot";
import { loadTwins } from "../utils/data";

interface SamanthaPageProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  studentIds?: string[];
  chart?: { title: string; bars: CopilotChartBar[] };
}

export function SamanthaPage({ students, onSelectStudent }: SamanthaPageProps) {
  const { me } = useMe();
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text: me
        ? `Hi ${me.name.split(" ")[0]}. Ask about your rank, classmates, lookalikes, or anyone in R20.`
        : "Hi. Ask anything about the R20 batch — ranks, rooms, hometowns, blood donors, lookalikes, or birthdays.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [byokKey, setByokKey] = useState("");
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadTwins().then(setTwins).catch(() => {});
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome"
          ? {
              ...m,
              text: me
                ? `Hi ${me.name.split(" ")[0]}. Ask about your rank, classmates, lookalikes, or anyone in R20.`
                : "Hi. Ask anything about the R20 batch — ranks, rooms, hometowns, blood donors, lookalikes, or birthdays.",
            }
          : m
      )
    );
  }, [me]);

  useEffect(() => {
    if (messages.length <= 1) return;
    const el = transcriptRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    students.forEach((s) => m.set(s.id, s));
    return m;
  }, [students]);

  const suggestions = useMemo(() => {
    if (me) {
      return [
        "My rank and grades",
        "Who looks like me?",
        "Who was in my P2 room?",
        `How am I connected to ${me.id === "R200001" ? "R200500" : "R200001"}?`,
        "Who can donate blood to O+?",
        "Students who beat PUC",
        "Missing IDs",
      ];
    }
    return [
      "Top 10 CSE students",
      "Average CGPA by branch",
      "How many students from Guntur?",
      "Who can donate blood to AB-?",
      "Birthdays in May",
      "Missing IDs",
      "Students who beat PUC",
    ];
  }, [me]);

  const submitPrompt = async (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || busy) return;
    setInput("");

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const localReply = answerOfflineCopilot(prompt, students, twins, me);
      if (byokKey.trim() && !localReply.chart && !localReply.studentIds?.length) {
        const aiText = await askByokGemini(byokKey.trim(), prompt, students);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", text: aiText },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: localReply.text,
            studentIds: localReply.studentIds,
            chart: localReply.chart,
          },
        ]);
      }
    } catch (err) {
      const fallback = answerOfflineCopilot(prompt, students, twins, me);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: `${fallback.text}\n\n(Note: ${err instanceof Error ? err.message : "used offline answer"})`,
          studentIds: fallback.studentIds,
          chart: fallback.chart,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Samantha</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Ask plain questions about the R20 batch — answers and charts appear right away.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowKeyBox((v) => !v)}
          className="folio-pill rounded-full px-3.5 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
        >
          {byokKey ? "Gemini Key Saved" : "Gemini Key (optional)"}
        </button>
      </div>

      {showKeyBox ? (
        <div className="folio-card rounded-2xl p-4">
          <label htmlFor="byok-key" className="mb-1 block font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
            Optional Gemini API Key (stays in memory only)
          </label>
          <input
            id="byok-key"
            type="password"
            value={byokKey}
            onChange={(e) => setByokKey(e.target.value)}
            placeholder="AIza..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => submitPrompt(s)}
            className="folio-pill rounded-full px-3 py-1 text-xs transition hover:bg-[var(--surface-hover)]"
          >
            {s}
          </button>
        ))}
      </div>

      <div
        ref={transcriptRef}
        className="folio-card panel-scroll flex h-[54dvh] flex-col gap-4 rounded-3xl p-5"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex shrink-0 flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === "user"
                  ? "max-w-[85%] bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : `${m.chart ? "w-full max-w-[96%]" : "max-w-[90%]"} border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink)]`
              }`}
            >
              <div className="mb-1 font-mono-tech text-[10px] uppercase opacity-75">
                {m.role === "user" ? "You" : "Samantha"}
              </div>
              <div className="whitespace-pre-line">
                {m.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                  part.startsWith("**") && part.endsWith("**") ? (
                    <strong key={idx}>{part.slice(2, -2)}</strong>
                  ) : (
                    <span key={idx}>{part}</span>
                  )
                )}
              </div>

              {m.chart ? (
                <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                  <div className="mb-2 font-mono-tech text-[11px] font-semibold text-[var(--ink-muted)]">
                    {m.chart.title}
                  </div>
                  <BarChartSvg data={m.chart.bars} height={190} ariaLabel={m.chart.title} />
                </div>
              ) : null}

              {m.studentIds && m.studentIds.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.studentIds.map((id) => {
                    const s = studentMap.get(id);
                    if (!s) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectStudent(s)}
                        className="folio-pill rounded-full px-3 py-1 text-xs font-medium hover:bg-[var(--surface-hover)]"
                      >
                        {s.name.split(" ").slice(0, 2).join(" ")} ({s.id}) →
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt(input);
        }}
        className="flex gap-2"
      >
        <label htmlFor="chat-prompt" className="sr-only">
          Ask Samantha a question
        </label>
        <input
          id="chat-prompt"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your rank, connections, grades, rooms, blood donors, PINs..."
          className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-5 py-3 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[46px] rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
