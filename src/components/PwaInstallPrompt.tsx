import { Download, ExternalLink, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  clearDeferredInstallPrompt,
  getDeferredInstallPrompt,
  initPwaInstallListener,
  isRunningInInstalledPwaWindow,
  subscribePwaInstallPrompt,
  type BeforeInstallPromptEvent,
} from "@/lib/pwaInstall";

interface PwaInstallPromptProps {
  appKey: "pedidos" | "motoboy";
  bannerText: string;
  modalTitle: string;
  modalSubtitle?: string;
}

export default function PwaInstallPrompt({
  appKey,
  bannerText,
  modalTitle,
  modalSubtitle = "Acesso em 1 toque na tela inicial",
}: PwaInstallPromptProps) {
  const installedStorageKey = `adega_pwa_app_installed_v1_${appKey}`;
  const dismissedStorageKey = `adega_pwa_install_dismissed_v1_${appKey}`;

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(true);
  const [isInsideAnotherPwa, setIsInsideAnotherPwa] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [isTopBannerInView, setIsTopBannerInView] = useState(true);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const topBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    initPwaInstallListener();

    const runningAsApp = isRunningInInstalledPwaWindow();
    const launchedThisApp =
      new URLSearchParams(window.location.search).get("source") === "pwa";

    let persistedInstalled = false;
    try {
      persistedInstalled = window.localStorage.getItem(installedStorageKey) === "1";
      if (runningAsApp && launchedThisApp && !persistedInstalled) {
        window.localStorage.setItem(installedStorageKey, "1");
        persistedInstalled = true;
      }
    } catch {
      // ignore storage errors
    }

    const existingPrompt = getDeferredInstallPrompt();
    const isThisAppInstalled = Boolean(
      (runningAsApp && launchedThisApp) || (persistedInstalled && !existingPrompt),
    );
    setIsInsideAnotherPwa(runningAsApp && !isThisAppInstalled);
    setIsAppInstalled(isThisAppInstalled);
    setDeferredPrompt(existingPrompt);
    setIsIosDevice(/iPad|iPhone|iPod/i.test(window.navigator.userAgent || ""));

    let dismissedInSession = false;
    try {
      if (window.sessionStorage.getItem(dismissedStorageKey) === "1") {
        dismissedInSession = true;
        setDismissed(true);
      }
    } catch {
      // ignore
    }

    if (!isThisAppInstalled && !dismissedInSession) {
      setToastOpen(true);
    }

    const syncFromGlobal = () => {
      const nextPrompt = getDeferredInstallPrompt();
      if (nextPrompt) {
        try {
          window.localStorage.removeItem(installedStorageKey);
        } catch {
          // ignore
        }
        setIsAppInstalled(false);
        setIsInsideAnotherPwa(false);
        setDeferredPrompt(nextPrompt);
        if (!dismissedInSession) {
          setDismissed(false);
          setToastOpen(true);
        }
      } else {
        setDeferredPrompt(null);
      }
    };

    const handleAppInstalled = () => {
      try {
        window.localStorage.setItem(installedStorageKey, "1");
      } catch {
        // ignore
      }
      setIsAppInstalled(true);
      setDeferredPrompt(null);
      setToastOpen(false);
      setGuideModalOpen(false);
    };

    const unsubscribe = subscribePwaInstallPrompt(syncFromGlobal);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      unsubscribe();
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [dismissedStorageKey, installedStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined" || isAppInstalled) return;
    const updateTopVisibility = () => {
      const el = topBannerRef.current;
      if (!el) {
        setIsTopBannerInView(window.scrollY < 180);
        return;
      }
      const rect = el.getBoundingClientRect();
      setIsTopBannerInView(rect.bottom > 56 && window.scrollY < 220);
    };
    updateTopVisibility();
    window.addEventListener("scroll", updateTopVisibility, { passive: true });
    window.addEventListener("resize", updateTopVisibility, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateTopVisibility);
      window.removeEventListener("resize", updateTopVisibility);
    };
  }, [isAppInstalled, dismissed]);

  const handleInstallClick = async () => {
    setToastOpen(false);
    const promptToUse = deferredPrompt ?? getDeferredInstallPrompt();
    if (promptToUse) {
      try {
        await promptToUse.prompt();
        const choice = await promptToUse.userChoice;
        if (choice.outcome === "accepted") {
          try {
            window.localStorage.setItem(installedStorageKey, "1");
          } catch {
            // ignore
          }
          setIsAppInstalled(true);
          setDeferredPrompt(null);
          clearDeferredInstallPrompt();
        }
      } catch {
        setGuideModalOpen(true);
      }
      return;
    }
    setGuideModalOpen(true);
  };

  const handleDismiss = () => {
    setDismissed(true);
    setToastOpen(false);
    try {
      window.sessionStorage.setItem(dismissedStorageKey, "1");
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Notificação flutuante quando o usuário rolar para longe do card do topo */}
      {!isAppInstalled && toastOpen && !guideModalOpen && (!isTopBannerInView || dismissed) && (
        <div className="fixed right-3 left-3 top-3 z-[45] mx-auto max-w-md animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-primary/70 bg-gradient-to-r from-[#2c210e] via-[#1d160b] to-[#141008] px-3 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="relative h-9 w-9 shrink-0">
                <img
                  src="/logo.png"
                  alt={modalTitle}
                  className="h-9 w-9 rounded-full border border-primary/60 object-cover shadow-md"
                />
                <span className="absolute -right-0.5 -bottom-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-black shadow">
                  <Smartphone className="h-2.5 w-2.5" />
                </span>
              </div>
              <p className="min-w-0 flex-1 text-[11px] font-black leading-tight text-white sm:text-xs">
                {bannerText}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black shadow-md"
              >
                <Download className="h-3 w-3 shrink-0" />
                <span>Baixar App</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Fechar notificação do app"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card compacto no topo do painel */}
      {!isAppInstalled && !dismissed && (
        <div
          ref={topBannerRef}
          className="flex items-center justify-between gap-2.5 rounded-2xl border border-primary/50 bg-gradient-to-r from-primary/20 via-[#1d160b] to-[#141008] px-3 py-2 shadow-lg"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="relative h-9 w-9 shrink-0">
              <img
                src="/logo.png"
                alt={modalTitle}
                className="h-9 w-9 rounded-full border border-primary/60 object-cover shadow-md"
              />
              <span className="absolute -right-0.5 -bottom-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-black shadow">
                <Smartphone className="h-2.5 w-2.5" />
              </span>
            </div>
            <p className="min-w-0 flex-1 text-[11px] font-black leading-tight text-white sm:text-xs">
              {bannerText}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="adega-btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black shadow-md"
            >
              <Download className="h-3 w-3 shrink-0" />
              <span>Baixar App</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Fechar aviso do app"
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Modal guia rápido de instalação (iPhone / Android fallback) */}
      {guideModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setGuideModalOpen(false)}
        >
          <div
            className="adega-card-premium w-full max-w-sm rounded-3xl border-primary/45 p-6 text-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt={modalTitle}
                  className="h-10 w-10 rounded-xl border border-primary/60 object-cover shadow"
                />
                <div>
                  <h3 className="font-display text-base font-black text-white">{modalTitle}</h3>
                  <p className="text-[11px] font-semibold text-primary">{modalSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isInsideAnotherPwa && (
              <div className="mt-4 space-y-2 rounded-2xl border border-primary/35 bg-primary/10 p-3 text-xs text-white/90">
                <p className="font-bold text-primary">
                  Você abriu este link por dentro de outro App da Adega.
                </p>
                <p className="text-[11px] leading-relaxed text-white/80">
                  Abra no navegador para baixar este painel como um aplicativo separado na tela inicial:
                </p>
                <a
                  href={`/${appKey}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="adega-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-black"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir no navegador</span>
                </a>
              </div>
            )}

            <div className="mt-4 space-y-3 text-xs font-semibold text-white/95">
              {isIosDevice ? (
                <>
                  <p className="font-bold text-amber-300">No iPhone / Safari:</p>
                  <ol className="list-decimal space-y-2 pl-4">
                    <li>
                      Toque no botão <strong className="text-primary">Compartilhar</strong> (ícone
                      de quadrado com seta para cima na barra do Safari).
                    </li>
                    <li>
                      Role para baixo e toque em{" "}
                      <strong className="text-primary">Adicionar à Tela de Início</strong>.
                    </li>
                    <li>
                      Confirme em <strong className="text-primary">Adicionar</strong> no canto
                      superior direito.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-bold text-amber-300">No Android / Chrome:</p>
                  <ol className="list-decimal space-y-2 pl-4">
                    <li>
                      Toque nos <strong className="text-primary">3 pontinhos (⋮)</strong> no canto
                      superior direito do navegador.
                    </li>
                    <li>
                      Toque em <strong className="text-primary">Instalar aplicativo</strong> ou{" "}
                      <strong className="text-primary">Adicionar à tela inicial</strong>.
                    </li>
                    <li>
                      Confirme em <strong className="text-primary">Instalar</strong> e pronto!
                    </li>
                  </ol>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setGuideModalOpen(false)}
              className="adega-btn-primary mt-5 w-full rounded-2xl py-3 text-xs font-black"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
