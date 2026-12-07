import { newId, persisted } from "./store";

/* ─────────────── Tasks & reminders ─────────────── */

export interface Task {
  id: string;
  text: string;
  done: boolean;
  dueAt?: number; // epoch ms; a reminder fires at this time
  notified?: boolean;
  createdAt?: number;
}

// Same key as the old to-do list, so existing tasks carry over.
export const tasks = persisted<Task[]>("bunny.todo.v1", []);

export function addTask(text: string, dueAt?: number): Task {
  const t: Task = { id: newId(), text: text.trim(), done: false, dueAt, createdAt: Date.now() };
  tasks.set((all) => [t, ...all]);
  return t;
}

export function toggleTask(id: string) {
  tasks.set((all) => all.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
}

export function deleteTask(id: string) {
  tasks.set((all) => all.filter((t) => t.id !== id));
}

/** Mark the open task that best matches `query` as done. */
export function completeTaskByText(query: string): Task | null {
  const q = query.toLowerCase().trim();
  const open = tasks.get().filter((t) => !t.done);
  const hit =
    open.find((t) => t.text.toLowerCase() === q) ||
    open.find((t) => t.text.toLowerCase().includes(q) || q.includes(t.text.toLowerCase()));
  if (!hit) return null;
  toggleTask(hit.id);
  return hit;
}

/**
 * Parse a due time from the model: "YYYY-MM-DDTHH:mm" (local time, no zone)
 * or a whole number of minutes from now. Returns epoch ms or undefined.
 */
export function parseDue(dueAt?: unknown, inMinutes?: unknown, now = Date.now()): number | undefined {
  const mins = Number(inMinutes);
  if (inMinutes != null && inMinutes !== "" && Number.isFinite(mins) && mins > 0) return now + Math.round(mins * 60_000);
  if (typeof dueAt === "string" && dueAt.trim()) {
    const t = new Date(dueAt.trim().replace(" ", "T")).getTime();
    if (Number.isFinite(t)) return t;
  }
  return undefined;
}

export const sameDay = (a: number, b = Date.now()) => new Date(a).toDateString() === new Date(b).toDateString();

export function formatDue(ms: number, now = Date.now()): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay(ms, now)) return `today ${time}`;
  if (sameDay(ms, now + 86_400_000)) return `tomorrow ${time}`;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${time}`;
}

/* ─────────────── Expenses ─────────────── */

export const EXPENSE_CATEGORIES = [
  { id: "food", label: "Food", emoji: "🍔" },
  { id: "travel", label: "Travel", emoji: "🚕" },
  { id: "shopping", label: "Shopping", emoji: "🛍️" },
  { id: "bills", label: "Bills", emoji: "💡" },
  { id: "fun", label: "Fun", emoji: "🎬" },
  { id: "education", label: "Study", emoji: "📚" },
  { id: "health", label: "Health", emoji: "💊" },
  { id: "other", label: "Other", emoji: "🧾" },
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["id"];

export interface Expense {
  id: string;
  amount: number; // rupees
  category: ExpenseCategory;
  note: string;
  at: number;
}

export const expenses = persisted<Expense[]>("bunny.expenses.v1", []);
export const monthlyBudget = persisted<number>("bunny.budget.v1", 0);

export function normaliseCategory(c: unknown): ExpenseCategory {
  const s = String(c || "").toLowerCase();
  const direct = EXPENSE_CATEGORIES.find((x) => x.id === s || x.label.toLowerCase() === s);
  if (direct) return direct.id;
  const words: [ExpenseCategory, RegExp][] = [
    ["food", /food|lunch|dinner|breakfast|snack|zomato|swiggy|chai|coffee|grocer/],
    ["travel", /travel|uber|ola|auto|cab|metro|bus|train|petrol|fuel|flight/],
    ["shopping", /shop|cloth|amazon|flipkart|myntra|shoe/],
    ["bills", /bill|rent|electric|recharge|wifi|internet|phone/],
    ["fun", /movie|game|netflix|spotify|party|fun|outing/],
    ["education", /book|course|fee|study|exam|college|stationery/],
    ["health", /medic|doctor|pharma|gym|health/],
  ];
  return words.find(([, re]) => re.test(s))?.[0] ?? "other";
}

export function addExpense(amount: number, category: unknown, note = "", at = Date.now()): Expense | null {
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(amt) || amt <= 0 || amt > 10_000_000) return null;
  const e: Expense = { id: newId(), amount: amt, category: normaliseCategory(category || note), note: note.trim(), at };
  expenses.set((all) => [e, ...all]);
  return e;
}

export function deleteExpense(id: string) {
  expenses.set((all) => all.filter((e) => e.id !== id));
}

export function spendingSummary(period: "today" | "week" | "month" = "month", now = Date.now()) {
  const d = new Date(now);
  const start =
    period === "today"
      ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      : period === "week"
      ? now - 7 * 86_400_000
      : new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const list = expenses.get().filter((e) => e.at >= start && e.at <= now);
  const byCategory: Record<string, number> = {};
  for (const e of list) byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  const total = list.reduce((s, e) => s + e.amount, 0);
  return { period, total: Math.round(total * 100) / 100, count: list.length, byCategory };
}

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

/* ─────────────── Focus (Pomodoro) ─────────────── */

export interface FocusState {
  phase: "idle" | "focus" | "break";
  paused: boolean;
  endsAt: number; // while running
  remainingMs: number; // while paused
  focusMin: number;
  breakMin: number;
  day: string; // for the daily session counter
  sessionsToday: number;
}

const today = () => new Date().toDateString();
export const focus = persisted<FocusState>("bunny.focus.v1", {
  phase: "idle",
  paused: false,
  endsAt: 0,
  remainingMs: 0,
  focusMin: 25,
  breakMin: 5,
  day: today(),
  sessionsToday: 0,
});

export function startFocus(focusMin?: number, breakMin?: number) {
  focus.set((f) => {
    const fm = clampMin(focusMin ?? f.focusMin, 1, 180);
    const bm = clampMin(breakMin ?? f.breakMin, 1, 60);
    return { ...rollDay(f), phase: "focus", paused: false, focusMin: fm, breakMin: bm, endsAt: Date.now() + fm * 60_000, remainingMs: 0 };
  });
}

export function pauseFocus() {
  focus.set((f) => (f.phase === "idle" || f.paused ? f : { ...f, paused: true, remainingMs: Math.max(0, f.endsAt - Date.now()) }));
}

export function resumeFocus() {
  focus.set((f) => (!f.paused ? f : { ...f, paused: false, endsAt: Date.now() + f.remainingMs, remainingMs: 0 }));
}

export function stopFocus() {
  focus.set((f) => ({ ...f, phase: "idle", paused: false, endsAt: 0, remainingMs: 0 }));
}

/** Called by the scheduler when a phase's time is up. Returns what just finished. */
export function advanceFocus(now = Date.now()): "focus" | "break" | null {
  const f = rollDay(focus.get());
  if (f.phase === "idle" || f.paused || now < f.endsAt) return null;
  if (f.phase === "focus") {
    focus.set({ ...f, phase: "break", sessionsToday: f.sessionsToday + 1, endsAt: now + f.breakMin * 60_000 });
    return "focus";
  }
  focus.set({ ...f, phase: "idle", endsAt: 0 });
  return "break";
}

function rollDay(f: FocusState): FocusState {
  return f.day === today() ? f : { ...f, day: today(), sessionsToday: 0 };
}
const clampMin = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(n) || lo)));

/* ─────────────── Wipe ─────────────── */

/** "Delete all my data" — every local store Bunny keeps. */
export function wipeLocalData() {
  tasks.reset();
  expenses.reset();
  monthlyBudget.reset();
  focus.reset();
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i) || "");
  for (const k of keys) if (k.startsWith("bunny")) localStorage.removeItem(k);
}
