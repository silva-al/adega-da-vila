import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playOrderAlertSound, sendBrowserNotification } from "@/lib/notifications";

describe("notifications.ts", () => {
  const origAudioContext = window.AudioContext;
  const origNotification = window.Notification;
  const origServiceWorker = navigator.serviceWorker;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: origAudioContext,
    });
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: origNotification,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      writable: true,
      value: origServiceWorker,
    });
  });

  it("resumes suspended AudioContext, closes previous context on rapid calls, and handles non-promise close()", () => {
    const closeSpy = vi.fn(() => undefined);
    const resumeSpy = vi.fn(() => Promise.resolve());
    const startSpy = vi.fn();
    const stopSpy = vi.fn();

    class FakeAudioContext {
      state = "suspended";
      currentTime = 0;
      destination = {};
      resume = resumeSpy;
      close = closeSpy;
      createOscillator() {
        return {
          type: "sine",
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: startSpy,
          stop: stopSpy,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
    }

    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: FakeAudioContext,
    });

    playOrderAlertSound();
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).not.toHaveBeenCalled();

    // Segunda chamada rápida deve fechar o AudioContext anterior antes de abrir o novo
    playOrderAlertSound();
    expect(closeSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(650);
    expect(closeSpy).toHaveBeenCalledTimes(2);
  });

  it("closes AudioContext immediately if tone scheduling throws", () => {
    const closeSpy = vi.fn(() => Promise.resolve());

    class BrokenAudioContext {
      state = "running";
      currentTime = 0;
      destination = {};
      close = closeSpy;
      createOscillator() {
        throw new Error("oscillator failure");
      }
    }

    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: BrokenAudioContext,
    });

    expect(() => playOrderAlertSound()).not.toThrow();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to window.Notification immediately when no Service Worker is registered", async () => {
    const notificationSpy = vi.fn();
    Object.defineProperty(notificationSpy, "permission", {
      configurable: true,
      value: "granted",
    });
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: notificationSpy,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      writable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue(undefined),
        ready: new Promise(() => undefined), // nunca resolve sem SW registrado
      },
    });

    sendBrowserNotification("Novo pedido", "Cliente teste", "tag-1");
    await Promise.resolve();
    await Promise.resolve();

    expect(notificationSpy).toHaveBeenCalledWith("Novo pedido", {
      body: "Cliente teste",
      tag: "tag-1",
    });
  });

  it("uses active ServiceWorkerRegistration.showNotification when available", async () => {
    const notificationSpy = vi.fn();
    const showNotificationSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(notificationSpy, "permission", {
      configurable: true,
      value: "granted",
    });
    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: notificationSpy,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      writable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue({
          active: {},
          showNotification: showNotificationSpy,
        }),
      },
    });

    sendBrowserNotification("Pedido #0001", "R$ 50,00", "tag-2");
    await Promise.resolve();
    await Promise.resolve();

    expect(showNotificationSpy).toHaveBeenCalledWith("Pedido #0001", {
      body: "R$ 50,00",
      tag: "tag-2",
    });
    expect(notificationSpy).not.toHaveBeenCalled();
  });
});
