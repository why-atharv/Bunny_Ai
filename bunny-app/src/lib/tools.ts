import { Type, type FunctionDeclaration } from "@google/genai";
import { factCheck, friendlyError } from "./ai";
import { buildBriefing, briefingText } from "./briefing";
import {
  addExpense,
  addTask,
  completeTaskByText,
  formatDue,
  parseDue,
  rupees,
  spendingSummary,
  startFocus,
  stopFocus,
  tasks,
} from "./life";
import { ensureNotifyPermission } from "./notify";
import { scamFlags } from "./scam";

/**
 * Everything Bunny can *do*. The same declarations and runner serve the
 * Live voice session, typed chat and TTS mode.
 */
const S = (description: string) => ({ type: Type.STRING, description });
const N = (description: string) => ({ type: Type.NUMBER, description });

export const TOOL_DECLS: FunctionDeclaration[] = [
  {
    name: "openWebsite",
    description: "Open a website in a new browser tab. Use when the user asks to visit, open, or show a webpage.",
    parameters: { type: Type.OBJECT, properties: { url: S("Full URL including https://") }, required: ["url"] },
  },
  {
    name: "closeTab",
    description: "Close a tab Bunny opened earlier (like 'youtube' or 'google').",
    parameters: { type: Type.OBJECT, properties: { targetName: S("Name or domain of the tab, e.g. 'youtube'") }, required: ["targetName"] },
  },
  {
    name: "playYouTubeVideo",
    description: "Search YouTube and open the results for a song or video.",
    parameters: { type: Type.OBJECT, properties: { searchQuery: S("Song or video to search for") }, required: ["searchQuery"] },
  },
  {
    name: "searchWeb",
    description: "Open a Google search results tab for the user. You do not receive the page contents.",
    parameters: { type: Type.OBJECT, properties: { query: S("The search query") }, required: ["query"] },
  },
  {
    name: "addTask",
    description: "Add a to-do. Give dueAt or inMinutes to also set a reminder notification at that time.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: S("What to do, short"),
        dueAt: S("Local date-time 'YYYY-MM-DDTHH:mm' for the reminder (optional)"),
        inMinutes: N("Remind after this many minutes from now (optional)"),
      },
      required: ["text"],
    },
  },
  { name: "listTasks", description: "List the user's open to-dos with due times." },
  {
    name: "completeTask",
    description: "Mark a to-do as done.",
    parameters: { type: Type.OBJECT, properties: { text: S("The task, or words from it") }, required: ["text"] },
  },
  {
    name: "logExpense",
    description: "Record money the user spent, in rupees. Logging only: never pays or transfers money.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        amount: N("Amount in rupees"),
        category: S("food, travel, shopping, bills, fun, education, health or other"),
        note: S("What it was for"),
      },
      required: ["amount"],
    },
  },
  {
    name: "getSpending",
    description: "Total spending for today, the last 7 days or this month, with a breakdown by category.",
    parameters: { type: Type.OBJECT, properties: { period: S("today, week or month") } },
  },
  {
    name: "startFocusTimer",
    description: "Start a Pomodoro focus session; a notification fires when it ends, then a break starts.",
    parameters: { type: Type.OBJECT, properties: { minutes: N("Focus minutes, default 25"), breakMinutes: N("Break minutes, default 5") } },
  },
  { name: "stopFocusTimer", description: "Stop the current focus session or break." },
  { name: "getDailyBriefing", description: "Today's weather, tasks due, spending and top Indian headlines." },
  {
    name: "checkFact",
    description: "Check a claim, WhatsApp forward, SMS or link for fake news or scams using live Google Search.",
    parameters: { type: Type.OBJECT, properties: { text: S("The claim or message to check") }, required: ["text"] },
  },
];

/** The Live API takes the same declarations wrapped in a tools list. */
export const LIVE_TOOLS = [{ functionDeclarations: TOOL_DECLS }];

/* ─────────────── tabs Bunny opens ─────────────── */

const openedWindows = new Map<string, Window>();

/** Open a tab we can close later. `noopener` would make window.open return null. */
function openTab(key: string, url: string): boolean {
  const win = window.open(url, "_blank");
  if (!win) return false;
  try {
    win.opener = null;
  } catch {}
  openedWindows.set(key, win);
  return true;
}

const POPUP_BLOCKED = {
  ok: false,
  error: "The browser blocked the popup. Ask the user to allow pop-ups for this site, then try again.",
};

export interface ToolContext {
  apiKey: string;
  language: string;
  toast: (msg: string) => void;
}

export async function runTool(name: string, args: any, ctx: ToolContext): Promise<any> {
  const a = args || {};
  try {
    switch (name) {
      case "openWebsite": {
        let url = String(a.url || "").trim();
        if (!url) return { ok: false, error: "missing url" };
        if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
        let host = url;
        try {
          host = new URL(url).hostname.replace(/^www\./, "");
        } catch {
          return { ok: false, error: "invalid url" };
        }
        if (!openTab(host.toLowerCase(), url)) return blocked(ctx);
        return { ok: true, opened: url };
      }
      case "closeTab": {
        const target = String(a.targetName || "").toLowerCase().trim();
        let closed = 0;
        for (const [k, win] of openedWindows.entries()) {
          if (win.closed) {
            openedWindows.delete(k);
            continue;
          }
          if (!target || k.includes(target) || target.includes(k.split(".")[0])) {
            win.close();
            openedWindows.delete(k);
            closed++;
          }
        }
        return closed ? { ok: true, closed } : { ok: false, error: "No matching tab that Bunny opened." };
      }
      case "playYouTubeVideo": {
        const q = String(a.searchQuery || "").trim();
        if (!q) return { ok: false, error: "empty query" };
        if (!openTab("youtube", `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`)) return blocked(ctx);
        return { ok: true, note: `Opened YouTube results for "${q}".` };
      }
      case "searchWeb": {
        const q = String(a.query || "").trim();
        if (!q) return { ok: false, error: "empty query" };
        if (!openTab(`google:${q.slice(0, 20).toLowerCase()}`, `https://www.google.com/search?q=${encodeURIComponent(q)}`)) return blocked(ctx);
        return { ok: true, note: "Opened a Google results tab. You did not receive the page contents; answer only from what you confidently know." };
      }
      case "addTask": {
        const text = String(a.text || "").trim();
        if (!text) return { ok: false, error: "empty task" };
        const due = parseDue(a.dueAt, a.inMinutes);
        if (due && due < Date.now() - 60_000) return { ok: false, error: "That time is already in the past. Ask the user for a future time." };
        const t = addTask(text, due);
        let notifications = "not needed";
        if (due) notifications = (await ensureNotifyPermission()) ? "on" : "blocked — the reminder will only show inside the app";
        ctx.toast(due ? `⏰ Reminder set: ${text} · ${formatDue(due)}` : `📝 Added: ${text}`);
        return { ok: true, task: t.text, due: due ? formatDue(due) : null, notifications };
      }
      case "listTasks": {
        const open = tasks.get().filter((t) => !t.done);
        return { ok: true, count: open.length, tasks: open.slice(0, 15).map((t) => ({ text: t.text, due: t.dueAt ? formatDue(t.dueAt) : null })) };
      }
      case "completeTask": {
        const t = completeTaskByText(String(a.text || ""));
        if (t) ctx.toast(`✅ Done: ${t.text}`);
        return t ? { ok: true, completed: t.text } : { ok: false, error: "No open task matches that." };
      }
      case "logExpense": {
        const e = addExpense(Number(a.amount), a.category, String(a.note || ""));
        if (!e) return { ok: false, error: "Amount must be a positive number of rupees." };
        ctx.toast(`💸 Logged ${rupees(e.amount)} · ${e.category}`);
        return { ok: true, logged: rupees(e.amount), category: e.category, spentToday: rupees(spendingSummary("today").total) };
      }
      case "getSpending": {
        const p = ["today", "week", "month"].includes(a.period) ? a.period : "month";
        const s = spendingSummary(p);
        return { ok: true, period: p, total: rupees(s.total), entries: s.count, byCategory: Object.fromEntries(Object.entries(s.byCategory).map(([k, v]) => [k, rupees(v)])) };
      }
      case "startFocusTimer": {
        startFocus(a.minutes, a.breakMinutes);
        const notifications = (await ensureNotifyPermission()) ? "on" : "blocked";
        ctx.toast(`🎯 Focus started`);
        return { ok: true, minutes: Math.round(Number(a.minutes) || 25), notifications };
      }
      case "stopFocusTimer":
        stopFocus();
        return { ok: true };
      case "getDailyBriefing": {
        const b = await buildBriefing();
        return { ok: true, briefing: briefingText(b) };
      }
      case "checkFact": {
        const text = String(a.text || "").trim();
        if (!text) return { ok: false, error: "nothing to check" };
        const flags = scamFlags(text);
        try {
          const r = await factCheck(ctx.apiKey, text, ctx.language);
          return { ok: true, verdict: r.verdict, summary: r.summary, reasons: r.reasons, safety: r.safety, redFlags: flags, sources: r.sources.map((s) => s.title) };
        } catch (e) {
          return { ok: false, error: friendlyError(e), redFlags: flags };
        }
      }
    }
    return { ok: false, error: "unknown tool" };
  } catch (e: any) {
    return { ok: false, error: String(e?.message || e) };
  }
}

function blocked(ctx: ToolContext) {
  ctx.toast("Allow pop-ups so Bunny can open tabs 🪟");
  return POPUP_BLOCKED;
}
