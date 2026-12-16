/**
 * Utilitários compartilhados de alerta sonoro (Web Audio API) e notificação do navegador/SW
 * para loja (/), separação (/pedidos) e entregador (/motoboy).
 */

export function playOrderAlertSound(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };
    playTone(880, 0, 0.18);
    playTone(1174.66, 0.2, 0.28);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 650);
  } catch {
    // ignore audio autoplay restrictions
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
  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(title, options))
      .catch(() => {
        try {
          new window.Notification(title, options);
        } catch {
          // ignore
        }
      });
  } else {
    try {
      new window.Notification(title, options);
    } catch {
      // ignore
    }
  }
}
