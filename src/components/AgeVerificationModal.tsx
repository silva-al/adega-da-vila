import { ShieldAlert, CheckCircle2, Ban } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface AgeVerificationModalProps {
  onConfirm: () => void;
}

export default function AgeVerificationModal({ onConfirm }: AgeVerificationModalProps) {
  const [denied, setDenied] = useState(false);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const denyBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    confirmBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.key === "Tab") {
        const focusables = [confirmBtnRef.current, denyBtnRef.current].filter(
          (el): el is HTMLButtonElement => Boolean(el),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey) {
          if (document.activeElement === first || !focusables.includes(document.activeElement as HTMLButtonElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !focusables.includes(document.activeElement as HTMLButtonElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      aria-describedby="age-gate-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-xl"
    >
      <div className="adega-card-premium relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-7 text-center">
        <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-56 -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />

        <div className="relative mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-[#E74C3C]/15 px-4 py-1.5 text-[11px] font-extrabold tracking-widest text-[#ff8577] uppercase ring-1 ring-[#E74C3C]/40">
          <ShieldAlert className="h-4 w-4" />
          +18 ANOS OBRIGATÓRIO
        </div>

        <div className="relative mx-auto mb-4 w-fit">
          <div className="absolute -inset-1 rounded-full bg-primary/35 blur-md" />
          <img
            src="/logo.png"
            alt="Adega da Vila"
            className="relative h-24 w-24 rounded-full border-2 border-primary/50 object-cover shadow-xl"
          />
        </div>

        <h2 id="age-gate-title" className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Bebidas Alcoólicas
        </h2>

        <p id="age-gate-desc" className="mt-3 text-sm leading-relaxed text-muted-foreground">
          De acordo com a legislação brasileira vigente (Lei nº 13.106/2015), este aplicativo e
          e-commerce são exclusivos para maiores de <strong className="text-foreground">18 anos</strong>.
          Você confirma ter idade legal para comprar e consumir bebidas alcoólicas?
        </p>

        {denied && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#E74C3C]/40 bg-[#E74C3C]/15 p-3.5 text-left text-xs font-medium text-[#ff9b90]"
          >
            <Ban className="h-5 w-5 shrink-0 text-[#E74C3C]" />
            <span>
              Acesso restrito a maiores de 18 anos. A venda e entrega de bebidas alcoólicas para
              menores é proibida por lei.
            </span>
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-black tracking-wide"
          >
            <CheckCircle2 className="h-5 w-5" />
            SIM, TENHO 18 ANOS OU MAIS
          </button>

          <button
            ref={denyBtnRef}
            type="button"
            onClick={() => setDenied(true)}
            className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3 text-xs font-bold text-muted-foreground transition hover:border-white/20 hover:bg-white/[0.08] hover:text-foreground"
          >
            NÃO TENHO 18 ANOS
          </button>
        </div>
      </div>
    </div>
  );
}
