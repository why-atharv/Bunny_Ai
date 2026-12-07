/**
 * System notifications. Android Chrome only allows them through a service
 * worker registration (the `new Notification()` constructor throws there),
 * so we go through the worker whenever one is active.
 */

export const notifySupported = () => typeof window !== "undefined" && "Notification" in window;

export async function ensureNotifyPermission(): Promise<boolean> {
  if (!notifySupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    return (await Notification.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

export async function notify(title: string, body: string, tag?: string): Promise<boolean> {
  try {
    navigator.vibrate?.([120, 60, 120]);
  } catch {}
  if (!notifySupported() || Notification.permission !== "granted") return false;
  const options: NotificationOptions = { body, tag: tag || title, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

/** A short two-note chime, so reminders are noticed even with notifications off. */
export function chime() {
  try {
    const AC = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    const ctx = new AC();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = "sine";
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {}
}
