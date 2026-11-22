import { Link } from "@tanstack/react-router";
import { Loader2, Lock, LogOut, ShieldCheck, Store } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

export type PanelRole = "admin" | "pedidos" | "motoboy";

interface StaffAuthGateProps {
  role: PanelRole;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export default function StaffAuthGate({
  role,
  title,
  subtitle,
  children,
}: StaffAuthGateProps) {
  const [status, setStatus] = useState<"loading" | "locked" | "open" | "error">("loading");
  const [authConfigured, setAuthConfigured] = useState(true);
  const [sessionRetryCount, setSessionRetryCount] = useState(0);
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    setStatus("loading");

    void fetch(`/api/auth/session?role=${encodeURIComponent(role)}`, {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(
        (data: { authConfigured?: boolean; authenticated?: boolean }) => {
          if (cancelled) return;
          const configured = Boolean(data.authConfigured);
          setAuthConfigured(configured);
          setStatus(data.authenticated ? "open" : "locked");
        },
      )
      .catch(() => {
        if (cancelled) return;
        // Fail-secure: nunca libera painel restrito quando a verificação de sessão falha
        setStatus("error");
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [role, sessionRetryCount]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || !pin.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, pin: pin.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "PIN incorreto. Tente novamente.");
        return;
      }
      setPin("");
      setStatus("open");
    } catch {
      setError("Erro de conexão ao validar o acesso. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // ignore
    }
    if (authConfigured) {
      setStatus("locked");
    }
  };

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="flex items-center gap-2.5 rounded-2xl border bg-card px-5 py-4 text-xs font-bold text-muted-foreground shadow-lg">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Verificando sessão segura...</span>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
        <div className="w-full max-w-sm rounded-3xl border border-destructive/35 bg-card p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-destructive/15 text-destructive ring-1 ring-destructive/40">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Não foi possível validar o acesso seguro agora. Verifique sua conexão e tente novamente.
          </p>
          <button
            type="button"
            onClick={() => setSessionRetryCount((c) => c + 1)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-lg transition hover:brightness-110"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Tentar novamente</span>
          </button>
          <div className="mt-4 border-t pt-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition hover:text-primary"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Voltar para a Loja</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
        <div className="w-full max-w-sm rounded-3xl border border-primary/35 bg-card p-6 shadow-2xl">
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/40">
              <Lock className="h-7 w-7" />
            </div>
            <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor={`staff-pin-${role}`} className="text-xs font-bold text-muted-foreground">
                PIN de Acesso Restrito
              </label>
              <input
                id={`staff-pin-${role}`}
                type="password"
                autoComplete="current-password"
                inputMode="text"
                maxLength={64}
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                placeholder="Digite o PIN da equipe"
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-base font-bold tracking-widest outline-none focus:border-primary sm:text-sm"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !pin.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Validando...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Desbloquear Painel</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-4 border-t pt-3 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition hover:text-primary"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Voltar para a Loja</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {authConfigured && (
        <div className="border-b border-emerald-500/25 bg-emerald-500/10 px-4 py-1.5 text-[11px] font-semibold text-emerald-300">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Sessão segura ativa ({role})
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-background/60 px-2.5 py-0.5 text-[10px] font-extrabold text-foreground transition hover:border-destructive hover:text-destructive"
            >
              <LogOut className="h-3 w-3" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
