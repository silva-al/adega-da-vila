import { ShieldAlert, CheckCircle2, Ban } from "lucide-react";
import { useState } from "react";

interface AgeVerificationModalProps {
  onConfirm: () => void;
}

export default function AgeVerificationModal({ onConfirm }: AgeVerificationModalProps) {
  const [denied, setDenied] = useState(false);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0F12]/95 p-4 backdrop-blur-md"
    >
      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/10 bg-[#16161D] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-[#E74C3C]/20 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#E74C3C] uppercase ring-1 ring-[#E74C3C]/40">
          <ShieldAlert className="h-4 w-4" />
          +18 ANOS OBRIGATÓRIO
        </div>

        <img
          src="/logo.png"
          alt="Adega da Vila"
          className="mx-auto mb-3 h-24 w-24 rounded-full border border-primary/40 object-cover shadow-lg"
        />

        <h2 id="age-gate-title" className="font-display text-3xl font-extrabold text-white">
          Bebidas Alcoólicas
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          De acordo com a legislação brasileira vigente (Lei nº 13.106/2015), este aplicativo e
          e-commerce são exclusivos para maiores de <strong className="text-white">18 anos</strong>.
          Você confirma ter idade legal para comprar e consumir bebidas alcoólicas?
        </p>

        {denied && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[#E74C3C]/40 bg-[#E74C3C]/15 p-3 text-left text-xs font-medium text-[#ff8b7e]"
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
            type="button"
            onClick={onConfirm}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-4 text-sm font-extrabold tracking-wide text-white shadow-lg shadow-[#FF6B00]/25 transition hover:bg-[#ff7b1a] active:scale-[0.99]"
          >
            <CheckCircle2 className="h-5 w-5" />
            SIM, TENHO 18 ANOS OU MAIS
          </button>

          <button
            type="button"
            onClick={() => setDenied(true)}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-xs font-semibold text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            NÃO TENHO 18 ANOS
          </button>
        </div>
      </div>
    </div>
  );
}
