import { persisted } from "./store";

/** Installable app: service worker + the browser's "Add to home screen" prompt. */

let deferred: any = null;
export const installState = persisted<"unknown" | "available" | "installed">("bunny.install.v1", "unknown");

export function initPwa() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("service worker", e));
    });
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own Install button in Settings
    deferred = e;
    installState.set("available");
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installState.set("installed");
  });
  if (isStandalone()) installState.set("installed");
}

export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  if (outcome === "accepted") installState.set("installed");
  return outcome === "accepted";
}

export const canPromptInstall = () => !!deferred;
