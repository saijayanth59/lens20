import { Key, Send, Sparkles } from "lucide-react";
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

const SUGGESTIONS = [
  "Top 10 CSE students",
  "Average CGPA by branch",
  "How many students from Guntur?",
  "Who has O- blood group?",
  "Birthdays in May",
  "Tell me about R200001",
  "Who looks like R200001?",
];

export function SamanthaPage({ students, onSelectStudent }: SamanthaPageProps) {
  const { me } = useMe();
  const [twins, setTwins] = useState<TwinsData | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text: me
        ? `Hey ${me.name.split(" ")[0]}! 😄 Got R20 questions or need a quick chart?`
        : "Hey! 😄 I know all the R20 student stuff — got questions or need a chart?",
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

  const submitPrompt = async (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || busy) return;
    setInput("");

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const localReply = answerOfflineCopilot(prompt, students, twins);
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
      const fallback = answerOfflineCopilot(prompt, students, twins);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: `${fallback.text}\n\n_(BYOK note: ${err instanceof Error ? err.message : "fell back to offline mode"})_`,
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
            Ask anything about the R20 batch — instant answers &amp; charts right here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowKeyBox((v) => !v)}
          className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono-tech text-xs hover:bg-[var(--surface-hover)]"
        >
          <Key className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          {byokKey ? "Gemini Key Active" : "Gemini Key (optional)"}
        </button>
      </div>

      {showKeyBox ? (
        <div className="folio-card rounded-2xl p-4">
          <label htmlFor="byok-key" className="mb-1 block font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
            Optional BYOK Gemini API Key (kept in memory only)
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

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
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

      {/* Transcript */}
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
              <div className="mb-1 flex items-center gap-1.5 font-mono-tech text-[10px] uppercase opacity-75">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{m.role === "user" ? "You" : "Samantha"}</span>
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

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt(input);
        }}
        className="flex gap-2"
      >
        <label htmlFor="chat-prompt" className="sr-only">
          Ask Samantha a question about R20 students
        </label>
        <input
          id="chat-prompt"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about toppers, branches, districts, blood groups, birthdays, FLAMES..."
          className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-5 py-3 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          aria-label="Send message"
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
