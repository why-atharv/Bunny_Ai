import { Type, type Content, type FunctionDeclaration } from "@google/genai";
import { makeClient } from "./api";
import { base64ToArrayBuffer, type AudioStreamer } from "./audio";
import { getLanguage } from "./languages";

export const TEXT_MODEL = "gemini-2.5-flash";
export const TTS_MODEL = "gemini-2.5-flash-preview-tts";

/** Turn SDK / network errors into something a user can act on. */
export function friendlyError(e: unknown): string {
  const m = String((e as any)?.message || e || "");
  if (/api key not valid|API_KEY_INVALID|permission denied|401|403/i.test(m)) return "Your Gemini API key was rejected. Check it in Settings.";
  if (/quota|429|RESOURCE_EXHAUSTED|rate/i.test(m)) return "Gemini's free limit is used up for now. Try again in a minute.";
  if (/failed to fetch|network|offline|ERR_INTERNET/i.test(m) || (typeof navigator !== "undefined" && !navigator.onLine)) return "You're offline. Connect to the internet and try again.";
  if (/too large|413|payload/i.test(m)) return "That file is too big. Try a smaller one (under 15 MB).";
  return "Something went wrong talking to Gemini. Please try again.";
}

/**
 * Text chat with function calling: runs the model, executes any tool calls
 * it makes, feeds the results back, and returns the final reply text.
 */
export async function chatWithTools(
  key: string,
  history: Content[],
  opts: { system: string; decls: FunctionDeclaration[]; run: (name: string, args: any) => Promise<any> }
): Promise<string> {
  const ai = makeClient(key);
  const contents = [...history];
  for (let round = 0; round < 4; round++) {
    const res = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents,
      config: { systemInstruction: opts.system, tools: [{ functionDeclarations: opts.decls }] },
    });
    const calls = res.functionCalls;
    if (!calls?.length) return (res.text || "").trim();
    contents.push(res.candidates?.[0]?.content ?? { role: "model", parts: calls.map((functionCall) => ({ functionCall })) });
    const parts = [];
    for (const fc of calls) {
      let response: any;
      try {
        response = await opts.run(fc.name || "", fc.args || {});
      } catch (e) {
        response = { ok: false, error: String((e as any)?.message || e) };
      }
      parts.push({ functionResponse: { id: fc.id, name: fc.name, response } });
    }
    contents.push({ role: "user", parts });
  }
  return "";
}

/** Gemini text-to-speech in Bunny's voice. Returns the 24 kHz PCM, or null. */
export async function synthesize(key: string, text: string, voice = "Kore"): Promise<ArrayBuffer | null> {
  const res = await makeClient(key).models.generateContent({
    model: TTS_MODEL,
    contents: [{ role: "user", parts: [{ text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });
  const b64 = res.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data)?.inlineData?.data;
  return b64 ? base64ToArrayBuffer(b64) : null;
}

/** Speak `text` through an AudioStreamer (so the avatar lip-syncs). Resolves when playback ends. */
export async function speak(key: string, text: string, audio: AudioStreamer, isCancelled = () => false): Promise<void> {
  const pcm = await synthesize(key, text);
  if (!pcm || isCancelled()) return;
  const seconds = audio.playPcm(pcm, 24000);
  const until = Date.now() + seconds * 1000 + 300;
  while (!isCancelled() && Date.now() < until && audio.isPlaying()) await new Promise((r) => setTimeout(r, 100));
}

/* ─────────────── Fact & scam check ─────────────── */

export type Verdict = "Likely true" | "Misleading" | "Likely false" | "Likely scam" | "Unverified";
export interface FactCheckResult {
  verdict: Verdict;
  summary: string;
  reasons: string[];
  safety: string;
  sources: { title: string; uri: string }[];
}

const VERDICTS: Verdict[] = ["Likely true", "Misleading", "Likely false", "Likely scam", "Unverified"];

export function parseFactCheck(text: string): Omit<FactCheckResult, "sources"> {
  const line = (k: string) => text.match(new RegExp(`^\\s*\\**${k}\\**\\s*:\\s*(.+)$`, "im"))?.[1]?.trim().replace(/\*+/g, "") || "";
  const v = line("VERDICT").toLowerCase();
  const verdict = VERDICTS.find((x) => v.startsWith(x.toLowerCase())) || VERDICTS.find((x) => v.includes(x.split(" ").pop()!.toLowerCase())) || "Unverified";
  const reasons = [...text.matchAll(/^\s*[-•*]\s+(.+)$/gm)].map((m) => m[1].replace(/\*+/g, "").trim()).filter(Boolean).slice(0, 5);
  return { verdict, summary: line("SUMMARY"), reasons, safety: line("SAFETY") };
}

export async function factCheck(key: string, claim: string, languageId = "english"): Promise<FactCheckResult> {
  const lang = getLanguage(languageId);
  const res = await makeClient(key).models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: "user", parts: [{ text: `Check this message:\n"""\n${claim.slice(0, 6000)}\n"""` }] }],
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction: `You are a careful fact-checker for Indian internet users. Use Google Search to check the claim, forward, SMS or link the user gives you. Judge only from evidence you find; if you cannot find good evidence, say Unverified. Write the explanation in ${lang.id === "hinglish" ? "simple English" : lang.name}, but keep the field labels in English.
Reply in exactly this format and nothing else:
VERDICT: <Likely true | Misleading | Likely false | Likely scam | Unverified>
SUMMARY: <one or two plain sentences>
- <reason 1>
- <reason 2>
- <reason 3, optional>
SAFETY: <one sentence of practical advice>`,
    },
  });
  const text = res.text || "";
  const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set<string>();
  const sources = chunks
    .map((c: any) => ({ title: c?.web?.title || c?.web?.uri || "", uri: c?.web?.uri || "" }))
    .filter((s) => s.uri && !seen.has(s.uri) && seen.add(s.uri))
    .slice(0, 5);
  return { ...parseFactCheck(text), sources };
}

/* ─────────────── Study helper ─────────────── */

export interface StudySource {
  file?: { data: string; mimeType: string; name: string }; // base64
  text?: string;
}
export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

function sourceParts(src: StudySource) {
  const parts: any[] = [];
  if (src.file) parts.push({ inlineData: { data: src.file.data, mimeType: src.file.mimeType } });
  if (src.text?.trim()) parts.push({ text: `Notes:\n${src.text.slice(0, 60_000)}` });
  return parts;
}

const studyLang = (id: string) => (id === "hinglish" ? "simple English (Hinglish is fine for explanations)" : getLanguage(id).name);

export async function studySummary(key: string, src: StudySource, languageId: string): Promise<string> {
  const res = await makeClient(key).models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: "user", parts: [...sourceParts(src), { text: "Summarise this for revision." }] }],
    config: {
      systemInstruction: `You are a friendly study helper for an Indian college student. Write in ${studyLang(languageId)}. Use plain text only (no markdown symbols except "- " bullets). Format:
KEY POINTS
- 5 to 8 short bullets
KEY TERMS
- term: one-line meaning (3 to 6 terms)
LIKELY EXAM QUESTIONS
- 3 questions
Only use what is in the material; if it is unreadable or empty, say so.`,
    },
  });
  return (res.text || "").trim();
}

export async function studyAnswer(key: string, src: StudySource, question: string, languageId: string): Promise<string> {
  const res = await makeClient(key).models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: "user", parts: [...sourceParts(src), { text: `Question: ${question}` }] }],
    config: {
      systemInstruction: `Answer the student's question using the study material provided, in ${studyLang(languageId)}, in under 150 words, plain text. If the material doesn't cover it, say so and give a short general explanation clearly marked as general knowledge.`,
    },
  });
  return (res.text || "").trim();
}

export async function studyQuiz(key: string, src: StudySource, languageId: string, count = 5): Promise<QuizQuestion[]> {
  const res = await makeClient(key).models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: "user", parts: [...sourceParts(src), { text: `Make ${count} multiple-choice questions from this material.` }] }],
    config: {
      systemInstruction: `You write fair exam-style multiple-choice questions in ${studyLang(languageId)} from the given study material only. Exactly 4 options each, one correct. "answer" is the 0-based index of the correct option. Keep explanations to one sentence.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            answer: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
          },
          required: ["question", "options", "answer", "explanation"],
        },
      },
    },
  });
  return validQuiz(JSON.parse(res.text || "[]"));
}

/** Drop malformed questions the model might return. */
export function validQuiz(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (q: any) =>
      q &&
      typeof q.question === "string" &&
      Array.isArray(q.options) &&
      q.options.length >= 2 &&
      q.options.every((o: unknown) => typeof o === "string") &&
      Number.isInteger(q.answer) &&
      q.answer >= 0 &&
      q.answer < q.options.length
  );
}
