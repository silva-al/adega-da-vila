import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"]?.trim();
const supabaseAnonKey = import.meta.env["VITE_SUPABASE_ANON_KEY"]?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const keepaliveFetch: typeof fetch = (input, init) => {
  const method = (init?.method ?? "GET").toUpperCase();
  const isMutation =
    method === "PATCH" || method === "DELETE" || method === "POST" || method === "PUT";
  const bodySize = typeof init?.body === "string" ? init.body.length : 0;
  if (isMutation && bodySize < 60_000) {
    return fetch(input, { ...init, keepalive: true });
  }
  return fetch(input, init);
};

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: keepaliveFetch } })
    : null;

