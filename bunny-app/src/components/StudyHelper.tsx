import React, { useRef, useState } from "react";
import Card from "./Card";
import { useApp } from "../lib/state";
import { friendlyError, studyAnswer, studyQuiz, studySummary, type QuizQuestion, type StudySource } from "../lib/ai";

const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPT = ".pdf,.txt,.md,image/png,image/jpeg,image/webp";

function readAsBase64(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] || "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

export default function StudyHelper() {
  const { activeKey, setToast, language } = useApp();
  const [file, setFile] = useState<StudySource["file"]>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "summary" | "quiz" | "ask">("");
  const [summary, setSummary] = useState("");
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const onFile = async (f?: File) => {
    if (!f) return;
    if (f.size > MAX_BYTES) return setToast("That file is over 15 MB. Try a smaller one.");
    try {
      if (/^text\/|\.md$|\.txt$/i.test(f.type || f.name)) {
        setText(await f.text());
        setFile(undefined);
      } else {
        setFile({ data: await readAsBase64(f), mimeType: f.type || "application/pdf", name: f.name });
      }
      setSummary("");
      setQuiz([]);
      setAnswer("");
    } catch {
      setToast("Couldn't read that file.");
    }
  };

  const src: StudySource = { file, text };
  const ready = !!file || text.trim().length > 20;

  const run = async (kind: "summary" | "quiz" | "ask") => {
    const key = activeKey();
    if (!key) return setToast("Add a Gemini API key in Settings first.");
    if (!ready) return setToast("Upload notes or paste some text first 📚");
    setBusy(kind);
    try {
      if (kind === "summary") setSummary(await studySummary(key, src, language));
      if (kind === "quiz") {
        const q = await studyQuiz(key, src, language);
        if (!q.length) setToast("Couldn't make a quiz from that. Try clearer notes.");
        setQuiz(q);
        setPicked({});
      }
      if (kind === "ask" && question.trim()) setAnswer(await studyAnswer(key, src, question.trim(), language));
    } catch (e) {
      setToast(friendlyError(e));
    } finally {
      setBusy("");
    }
  };

  const score = quiz.reduce((s, q, i) => s + (picked[i] === q.answer ? 1 : 0), 0);
  const answered = Object.keys(picked).length;

  return (
    <Card icon="📚" title="Study Helper" subtitle="Summarise · quiz · ask your notes">
      <div className="flex gap-2 mb-2">
        <button onClick={() => inputRef.current?.click()} className="btn btn-ghost text-xs flex-1 truncate">
          {file ? `📄 ${file.name}` : "📎 Upload PDF / photo / notes"}
        </button>
        {(file || text) && (
          <button
            onClick={() => {
              setFile(undefined);
              setText("");
              setSummary("");
              setQuiz([]);
              setAnswer("");
            }}
            className="btn btn-ghost text-xs px-3"
            aria-label="Clear notes"
          >
            ✕
          </button>
        )}
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {!file && (
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste your notes here" aria-label="Notes text" className="w-full h-20 text-xs resize-none mb-2" />
      )}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => run("summary")} disabled={!!busy} className="btn btn-primary text-xs">
          {busy === "summary" ? "Reading…" : "✨ Summarise"}
        </button>
        <button onClick={() => run("quiz")} disabled={!!busy} className="btn btn-primary text-xs">
          {busy === "quiz" ? "Making quiz…" : "📝 Quiz me"}
        </button>
      </div>
      <form
        className="flex gap-2 mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          run("ask");
        }}
      >
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about your notes…" aria-label="Question about your notes" className="flex-1 min-w-0 text-xs" />
        <button type="submit" disabled={!!busy || !question.trim()} className="btn btn-ghost text-xs px-3">
          {busy === "ask" ? "…" : "Ask"}
        </button>
      </form>

      <div className="mt-3 space-y-3 max-h-80 overflow-y-auto scrollbar-thin pr-1">
        {answer && <div className="text-xs leading-relaxed whitespace-pre-wrap p-3 rounded-xl bg-white/5 border border-white/10">{answer}</div>}
        {summary && <div className="text-xs leading-relaxed whitespace-pre-wrap p-3 rounded-xl bg-white/5 border border-white/10">{summary}</div>}
        {quiz.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs text-white/70">
              Score: <b>{score}</b> / {quiz.length} {answered === quiz.length && (score === quiz.length ? "— perfect, Sir! 🏆" : "— nice try! 💪")}
            </div>
            {quiz.map((q, i) => (
              <div key={i} className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-xs font-semibold mb-2">
                  {i + 1}. {q.question}
                </div>
                <div className="grid gap-1.5">
                  {q.options.map((o, j) => {
                    const chosen = picked[i] === j;
                    const done = picked[i] != null;
                    const right = j === q.answer;
                    return (
                      <button
                        key={j}
                        disabled={done}
                        onClick={() => setPicked((p) => ({ ...p, [i]: j }))}
                        className={`text-left text-xs px-3 py-2 rounded-lg border transition ${
                          !done ? "border-white/15 bg-white/5 hover:bg-white/10" : right ? "border-emerald-400 bg-emerald-400/20" : chosen ? "border-rose-400 bg-rose-400/20" : "border-white/10 opacity-60"
                        }`}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
                {picked[i] != null && <div className="text-[11px] text-white/60 mt-2">{picked[i] === q.answer ? "✅ " : "❌ "}{q.explanation}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
