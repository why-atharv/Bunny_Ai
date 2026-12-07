// Unit tests for Bunny's pure logic. Run: npm test
import assert from "node:assert/strict";

// Minimal browser globals for the localStorage-backed stores
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => mem.set(k, String(v)),
  removeItem: (k: string) => mem.delete(k),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
};
(globalThis as any).window = { addEventListener() {} };

const { dedupTranscript, extractName } = await import("../src/lib/utils");
const life = await import("../src/lib/life");
const { scamFlags } = await import("../src/lib/scam");
const { parseFactCheck, validQuiz, friendlyError } = await import("../src/lib/ai");
const { OUTFITS, resolveOutfit } = await import("../src/lib/outfits");
const { BACKGROUND_THEMES } = await import("../src/lib/themes");
const { getLanguage, LANGUAGES } = await import("../src/lib/languages");
const { buildSystemPrompt } = await import("../src/lib/api");

let passed = 0;
const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e: any) {
    failures.push(`✗ ${name}\n    ${e.message.split("\n").join("\n    ")}`);
  }
}

/* ── names & transcripts ── */
test("extractName: clear introductions", () => {
  assert.equal(extractName("my name is Rahul"), "Rahul");
  assert.equal(extractName("call me Dev"), "Dev");
  assert.equal(extractName("Hi, I'm Neha"), "Neha");
});
test("extractName: ignores feelings and filler", () => {
  for (const s of ["I'm tired", "thanks", "I am going", "my name is bunny"]) assert.equal(extractName(s), null, s);
});
test("dedupTranscript joins streamed chunks", () => {
  assert.equal(dedupTranscript("Hel", "lo"), "Hello");
  assert.equal(dedupTranscript("Kal ka weather sunny", "weather sunny rahega"), "Kal ka weather sunny rahega");
});

/* ── reminders ── */
const NOW = new Date(2026, 11, 8, 10, 0).getTime();
test("parseDue: minutes from now", () => assert.equal(life.parseDue(undefined, 20, NOW), NOW + 20 * 60_000));
test("parseDue: local date-time", () => assert.equal(life.parseDue("2026-12-08T18:30", undefined, NOW), new Date(2026, 11, 8, 18, 30).getTime()));
test("parseDue: space separator and junk", () => {
  assert.equal(life.parseDue("2026-12-08 18:30", undefined, NOW), new Date(2026, 11, 8, 18, 30).getTime());
  assert.equal(life.parseDue("tomorrow-ish", undefined, NOW), undefined);
  assert.equal(life.parseDue(undefined, -5, NOW), undefined);
});
test("tasks: add, complete by words, delete", () => {
  life.tasks.reset();
  const t = life.addTask("Submit MCA report", NOW + 3600_000);
  life.addTask("Buy milk");
  assert.equal(life.tasks.get().length, 2);
  assert.equal(life.completeTaskByText("mca report")?.id, t.id);
  assert.equal(life.tasks.get().find((x) => x.id === t.id)?.done, true);
  assert.equal(life.completeTaskByText("something else"), null);
  life.deleteTask(t.id);
  assert.equal(life.tasks.get().length, 1);
});
test("formatDue says today / tomorrow", () => {
  assert.match(life.formatDue(NOW + 3600_000, NOW), /^today /);
  assert.match(life.formatDue(NOW + 86_400_000, NOW), /^tomorrow /);
});

/* ── expenses ── */
test("normaliseCategory maps everyday words", () => {
  assert.equal(life.normaliseCategory("Swiggy dinner"), "food");
  assert.equal(life.normaliseCategory("uber"), "travel");
  assert.equal(life.normaliseCategory("Netflix"), "fun");
  assert.equal(life.normaliseCategory("education"), "education");
  assert.equal(life.normaliseCategory("???"), "other");
});
test("addExpense rejects bad amounts", () => {
  for (const a of [0, -10, NaN, Infinity, 1e9]) assert.equal(life.addExpense(a, "food"), null, String(a));
});
test("spendingSummary totals by period and category", () => {
  life.expenses.reset();
  const today = Date.now();
  life.addExpense(120, "food", "chai", today);
  life.addExpense(80.5, "travel", "metro", today);
  life.addExpense(1000, "bills", "rent", today - 40 * 86_400_000); // outside this month
  const s = life.spendingSummary("today");
  assert.equal(s.total, 200.5);
  assert.equal(s.count, 2);
  assert.deepEqual(s.byCategory, { food: 120, travel: 80.5 });
});

/* ── focus timer ── */
test("focus: focus → break → idle, counting sessions", () => {
  life.focus.reset();
  life.startFocus(25, 5);
  const f = life.focus.get();
  assert.equal(f.phase, "focus");
  assert.equal(life.advanceFocus(f.endsAt - 1), null);
  assert.equal(life.advanceFocus(f.endsAt + 1), "focus");
  assert.equal(life.focus.get().phase, "break");
  assert.equal(life.focus.get().sessionsToday, 1);
  assert.equal(life.advanceFocus(life.focus.get().endsAt + 1), "break");
  assert.equal(life.focus.get().phase, "idle");
});
test("focus: pause keeps the remaining time", () => {
  life.startFocus(10, 2);
  life.pauseFocus();
  const p = life.focus.get();
  assert.equal(p.paused, true);
  assert.ok(p.remainingMs > 9.9 * 60_000 && p.remainingMs <= 10 * 60_000);
  assert.equal(life.advanceFocus(Date.now() + 3600_000), null, "paused timer must not finish");
  life.resumeFocus();
  assert.equal(life.focus.get().paused, false);
  life.stopFocus();
});
test("startFocus clamps silly durations", () => {
  life.startFocus(1000, 0);
  assert.equal(life.focus.get().focusMin, 180);
  assert.equal(life.focus.get().breakMin, 1);
  life.stopFocus();
});
test("wipeLocalData clears every Bunny store", () => {
  life.addTask("x");
  life.addExpense(5, "food");
  localStorage.setItem("bunny-language", "hindi");
  localStorage.setItem("other-app", "keep");
  life.wipeLocalData();
  assert.equal(life.tasks.get().length, 0);
  assert.equal(life.expenses.get().length, 0);
  assert.equal(localStorage.getItem("bunny-language"), null);
  assert.equal(localStorage.getItem("other-app"), "keep");
});

/* ── scam scanner ── */
test("scamFlags catches classic Indian scam messages", () => {
  assert.ok(scamFlags("Dear customer your SBI account will be blocked today. Update KYC at bit.ly/x2 and share OTP").length >= 3);
  assert.ok(scamFlags("Congratulations! You have won ₹25 lakh lottery").length >= 1);
  assert.ok(scamFlags("Part time job, earn ₹5000 per day, like and subscribe task").length >= 1);
  assert.ok(scamFlags("Your electricity will be disconnected tonight at 9.30 pm").length >= 1);
});
test("scamFlags stays quiet on normal messages", () => {
  for (const s of ["Meeting moved to 4 pm tomorrow", "Happy birthday bro, party tonight?", "Your Swiggy order is on the way"]) assert.deepEqual(scamFlags(s), [], s);
});

/* ── AI response parsing ── */
test("parseFactCheck reads the structured reply", () => {
  const r = parseFactCheck("VERDICT: Likely scam\nSUMMARY: Banks never ask for OTPs.\n- Link is shortened\n- Urgency pressure\nSAFETY: Delete it.");
  assert.equal(r.verdict, "Likely scam");
  assert.equal(r.summary, "Banks never ask for OTPs.");
  assert.deepEqual(r.reasons, ["Link is shortened", "Urgency pressure"]);
  assert.equal(r.safety, "Delete it.");
});
test("parseFactCheck tolerates markdown and unknown verdicts", () => {
  assert.equal(parseFactCheck("**VERDICT:** **Misleading**\nSUMMARY: x").verdict, "Misleading");
  assert.equal(parseFactCheck("no structure at all").verdict, "Unverified");
});
test("validQuiz drops malformed questions", () => {
  const good = { question: "2+2?", options: ["3", "4", "5", "6"], answer: 1, explanation: "Maths" };
  assert.equal(validQuiz([good, { ...good, answer: 9 }, { question: 1 }, null]).length, 1);
  assert.deepEqual(validQuiz("nope"), []);
});
test("friendlyError explains common failures", () => {
  assert.match(friendlyError(new Error("API key not valid. Please pass a valid API key.")), /key was rejected/);
  assert.match(friendlyError(new Error("429 RESOURCE_EXHAUSTED")), /limit/);
});

/* ── catalogues & prompt ── */
test("every theme resolves to a real outfit", () => {
  for (const t of BACKGROUND_THEMES) assert.ok(OUTFITS.includes(resolveOutfit("auto", t.id)), t.id);
});
test("languages: unknown id falls back to Hinglish; speech tags look valid", () => {
  assert.equal(getLanguage("klingon").id, "hinglish");
  for (const l of LANGUAGES) assert.match(l.speech, /^[a-z]{2}-IN$/);
});
test("system prompt carries persona, language and tools", () => {
  const p = buildSystemPrompt("balanced", "Atharv", "tamil");
  assert.match(p, /Cute Female Bunny/);
  assert.match(p, /Atharv Sir/);
  assert.match(p, /Speak in Tamil/);
  for (const tool of ["addTask", "logExpense", "startFocusTimer", "getDailyBriefing", "checkFact"]) assert.ok(p.includes(tool), tool);
  assert.match(buildSystemPrompt("low"), /Hinglish/);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log("\n" + failures.join("\n"));
  process.exit(1);
}
