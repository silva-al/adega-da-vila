import { Link } from "@tanstack/react-router";
import { Loader2, Lock, LogOut, ShieldCheck, Store } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

export type PanelRole = "admin" | "pedidos" | "motoboy";

export interface InitialStaffAuthState {
  authConfigured: boolean;
  authenticated: boolean;
}

interface StaffAuthGateProps {
  role: PanelRole;
  title: string;
  subtitle: string;
  initialAuth?: InitialStaffAuthState | null;
  children: ReactNode;
}

const SESSION_CACHE_KEY_PREFIX = "adega_staff_gate_cache_v1:";
const SESSION_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 horas

function readCachedAuthState(role: PanelRole): InitialStaffAuthState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_KEY_PREFIX}${role}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      authConfigured?: boolean;
      authenticated?: boolean;
      at?: number;
    };
    if (
      typeof parsed.authenticated !== "boolean" ||
      typeof parsed.authConfigured !== "boolean" ||
      typeof parsed.at !== "number" ||
      Date.now() - parsed.at > SESSION_CACHE_TTL_MS
    ) {
      return null;
    }
    return {
      authConfigured: parsed.authConfigured,
      authenticated: parsed.authenticated,
    };
  } catch {
    return null;
  }
}

function writeCachedAuthState(role: PanelRole, state: InitialStaffAuthState) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${SESSION_CACHE_KEY_PREFIX}${role}`,
      JSON.stringify({ ...state, at: Date.now() }),
    );
  } catch {
    // ignore storage errors
  }
}

function clearCachedAuthState(role?: PanelRole) {
  if (typeof window === "undefined") return;
  try {
    if (role) {
      window.sessionStorage.removeItem(`${SESSION_CACHE_KEY_PREFIX}${role}`);
      return;
    }
    for (const r of ["admin", "pedidos", "motoboy"] as const) {
      window.sessionStorage.removeItem(`${SESSION_CACHE_KEY_PREFIX}${r}`);
    }
  } catch {
    // ignore storage errors
  }
}

export async function fetchStaffSessionStatus(
  role: PanelRole,
  signal?: AbortSignal,
): Promise<InitialStaffAuthState> {
  const maxAttempts = 3;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const onParentAbort = () => controller.abort();
    signal?.addEventListener("abort", onParentAbort, { once: true });
    const timer =
      typeof window !== "undefined"
        ? window.setTimeout(() => controller.abort(), 5000)
        : setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`/api/auth/session?role=${encodeURIComponent(role)}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { authConfigured?: boolean; authenticated?: boolean };
      const result: InitialStaffAuthState = {
        authConfigured: Boolean(data.authConfigured),
        authenticated: Boolean(data.authenticated),
      };
      writeCachedAuthState(role, result);
      return result;
    } catch (err) {
      lastErr = err;
      if (signal?.aborted) throw err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 120 * attempt));
      }
    } finally {
      signal?.removeEventListener("abort", onParentAbort);
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Falha ao verificar sessão");
}

export default function StaffAuthGate({
  role,
  title,
  subtitle,
  initialAuth,
  children,
}: StaffAuthGateProps) {
  const [status, setStatus] = useState<"loading" | "locked" | "open" | "error">(() => {
    if (initialAuth) {
      return initialAuth.authenticated ? "open" : "locked";
    }
    return "loading";
  });
  const [authConfigured, setAuthConfigured] = useState<boolean>(() =>
    initialAuth ? initialAuth.authConfigured : true,
  );
  const [sessionRetryCount, setSessionRetryCount] = useState(0);
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAuth && sessionRetryCount === 0) {
      setAuthConfigured(initialAuth.authConfigured);
      setStatus(initialAuth.authenticated ? "open" : "locked");
      writeCachedAuthState(role, initialAuth);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const cached = sessionRetryCount === 0 ? readCachedAuthState(role) : null;
    if (cached && cached.authenticated) {
      setAuthConfigured(cached.authConfigured);
      setStatus("open");
    } else {
      setStatus("loading");
    }

    void fetchStaffSessionStatus(role, controller.signal)
      .then((data) => {
        if (cancelled) return;
        setAuthConfigured(data.authConfigured);
        setStatus(data.authenticated ? "open" : "locked");
      })
      .catch(() => {
        if (cancelled) return;
        // Se já havia cache válido na mesma aba e a rede oscilou momentaneamente, mantém aberto;
        // caso contrário, fail-secure (nunca libera painel restrito sem sessão confirmada).
        if (cached && cached.authenticated && !cached.authConfigured) {
          setAuthConfigured(false);
          setStatus("open");
          return;
        }
        clearCachedAuthState(role);
        setStatus("error");
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [role, initialAuth, sessionRetryCount]);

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
      writeCachedAuthState(role, { authConfigured: true, authenticated: true });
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
    clearCachedAuthState();
    if (authConfigured) {
      setStatus("locked");
    }
  };

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-foreground">
        <div className="adega-card flex items-center gap-2.5 rounded-2xl px-5 py-4 text-xs font-bold text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Verificando sessão segura...</span>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10 text-foreground">
        <div className="adega-card-premium w-full max-w-sm rounded-3xl p-6 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-destructive/15 text-destructive ring-1 ring-destructive/40">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Não foi possível validar o acesso seguro agora. Verifique sua conexão e tente novamente.
          </p>
          <button
            type="button"
            onClick={() => setSessionRetryCount((c) => c + 1)}
            className="adega-btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Tentar novamente</span>
          </button>
          <div className="mt-4 border-t border-white/[0.08] pt-3.5">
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
      <div className="flex min-h-screen items-center justify-center px-4 py-10 text-foreground">
        <div className="adega-card-premium w-full max-w-sm rounded-3xl p-6">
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
                className="adega-input w-full rounded-xl px-3.5 py-2.5 text-base font-bold tracking-widest outline-none sm:text-sm"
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
              className="adega-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black disabled:opacity-50"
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

          <div className="mt-4 border-t border-white/[0.08] pt-3.5 text-center">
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
