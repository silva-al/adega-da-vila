import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const isVitestRuntime =
  import.meta.env["MODE"] === "test" || Boolean(import.meta.env["VITEST"]);

const supabaseUrl = isVitestRuntime ? undefined : import.meta.env["VITE_SUPABASE_URL"]?.trim();
const supabaseAnonKey = isVitestRuntime
  ? undefined
  : import.meta.env["VITE_SUPABASE_ANON_KEY"]?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const utf8Encoder = new TextEncoder();

const keepaliveFetch: typeof fetch = async (input, init) => {
  const method = (
    init?.method ??
    (input instanceof Request ? input.method : "GET")
  ).toUpperCase();
  const isMutation =
    method === "PATCH" || method === "DELETE" || method === "POST" || method === "PUT";
  const bodyByteSize =
    typeof init?.body === "string"
      ? utf8Encoder.encode(init.body).byteLength
      : Number.POSITIVE_INFINITY;

  // Usa keepalive apenas para strings UTF-8 < 32 KiB (margem segura abaixo do limite global de 64 KiB)
  if (isMutation && bodyByteSize < 32_000) {
    try {
      return await fetch(input, { ...init, keepalive: true });
    } catch (err) {
      if (err instanceof TypeError) {
        return fetch(input, init);
      }
      throw err;
    }
  }
  return fetch(input, init);
};

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: keepaliveFetch } })
    : null;
