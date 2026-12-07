import { advanceFocus, focus, tasks } from "./life";
import { chime, notify } from "./notify";

/**
 * Fires due reminders and focus-timer alerts while Bunny is open (in a tab
 * or as an installed app). shortcut: browsers suspend closed apps, so a
 * reminder is late if Bunny wasn't open at its time; true background
 * reminders need Web Push from a server.
 */
export function startScheduler(onAlert: (msg: string) => void): () => void {
  const check = () => {
    const now = Date.now();
    const due = tasks.get().filter((t) => !t.done && t.dueAt && !t.notified && t.dueAt <= now);
    if (due.length) {
      tasks.set((all) => all.map((t) => (due.some((d) => d.id === t.id) ? { ...t, notified: true } : t)));
      for (const t of due) {
        const late = now - t.dueAt! > 5 * 60_000;
        notify("⏰ Reminder from Bunny", late ? `${t.text} (was due earlier)` : t.text, `task-${t.id}`);
        onAlert(`⏰ ${t.text}`);
      }
      chime();
    }
    const finished = advanceFocus(now);
    if (finished === "focus") {
      const f = focus.get();
      notify("🎯 Focus session done!", `Great work, Sir! Take a ${f.breakMin}-minute break: stretch, drink water, rest your eyes.`, "focus");
      onAlert("🎯 Focus done! Break time ☕");
      chime();
    } else if (finished === "break") {
      notify("☕ Break's over", "Ready for another focus session?", "focus");
      onAlert("☕ Break's over, Sir!");
      chime();
    }
  };
  check();
  const id = setInterval(check, 5_000);
  const onVisible = () => document.visibilityState === "visible" && check();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
