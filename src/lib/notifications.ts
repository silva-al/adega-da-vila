/**
 * Utilitários compartilhados de alerta sonoro (Web Audio API) e notificação do navegador/SW
 * para loja (/), separação (/pedidos) e entregador (/motoboy).
 */

let activeAudioCtx: AudioContext | null = null;
let activeAudioCloseTimer: number | null = null;

function closeAudioContext(ctx: AudioContext | null | undefined): void {
  if (!ctx) return;
  try {
    if (ctx.state !== "closed" && typeof ctx.close === "function") {
      void Promise.resolve(ctx.close()).catch(() => undefined);
    }
  } catch {
    // ignore close errors
  }
}

export function playOrderAlertSound(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (activeAudioCloseTimer !== null) {
      window.clearTimeout(activeAudioCloseTimer);
      activeAudioCloseTimer = null;
    }
    if (activeAudioCtx) {
      closeAudioContext(activeAudioCtx);
      activeAudioCtx = null;
    }

    const ctx = new AudioCtx();
    activeAudioCtx = ctx;

    try {
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        void Promise.resolve(ctx.resume()).catch(() => undefined);
      }

      const baseTime = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      const playTone = (freq: number, startOffset: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, baseTime + startOffset);
        gain.gain.setValueAtTime(0.001, baseTime + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.18, baseTime + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, baseTime + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(baseTime + startOffset);
        osc.stop(baseTime + startOffset + duration);
      };
      playTone(880, 0, 0.18);
      playTone(1174.66, 0.2, 0.28);
    } catch {
      if (activeAudioCtx === ctx) activeAudioCtx = null;
      closeAudioContext(ctx);
      return;
    }

    activeAudioCloseTimer = window.setTimeout(() => {
      activeAudioCloseTimer = null;
      if (activeAudioCtx === ctx) activeAudioCtx = null;
      closeAudioContext(ctx);
    }, 650);
  } catch {
    // ignore audio autoplay restrictions
  }
}

function showDirectBrowserNotification(title: string, options: NotificationOptions): void {
  try {
    new window.Notification(title, options);
  } catch {
    // ignore Notification constructor errors
  }
}

export function sendBrowserNotification(title: string, body: string, tag: string): void {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    window.Notification.permission !== "granted"
  ) {
    return;
  }
  const options: NotificationOptions = { body, tag };
  const sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
  if (sw && typeof sw.getRegistration === "function") {
    void sw
      .getRegistration()
      .then((reg) => {
        if (reg?.active && typeof reg.showNotification === "function") {
          return reg.showNotification(title, options);
        }
        showDirectBrowserNotification(title, options);
        return undefined;
      })
      .catch(() => {
        showDirectBrowserNotification(title, options);
      });
    return;
  }
  if (sw && sw.ready) {
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      showDirectBrowserNotification(title, options);
    }, 1500);
    void Promise.resolve(sw.ready)
      .then((reg) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        if (reg && typeof reg.showNotification === "function") {
          return reg.showNotification(title, options);
        }
        showDirectBrowserNotification(title, options);
        return undefined;
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        showDirectBrowserNotification(title, options);
      });
    return;
  }
  showDirectBrowserNotification(title, options);
}
