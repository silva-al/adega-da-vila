import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ADEGA_ORIGIN, haversineMeters } from "@/lib/routeOrder";

/**
 * Cadastro de motoboys + inteligência de divisão automática de rotas.
 *
 * Persistência multi-dispositivo (sem exigir migração SQL manual):
 * - Cada motoboy é sincronizado como registro de sistema `id = "__driver__:<id>"` e `status = "__DRIVER__"`
 *   na tabela `public.orders` (que já possui RLS público + Supabase Realtime ativo).
 * - `store.ts` ignora registros `__DRIVER__` na lista de pedidos e repassa eventos Realtime para cá.
 */
export interface Motoboy {
  id: string;
  slot: number;
  nome: string;
  ativo: boolean;
  lastSeen?: string;
  lastAssignedAt?: string;
  lat?: number;
  lng?: number;
}

export interface DispatchDecision {
  motoboy: Motoboy;
  reason: "unico_ativo" | "mesma_rota" | "na_loja_livre" | "menos_entregas" | "mais_proximo";
  reasonLabel: string;
}

export const SYSTEM_DRIVER_STATUS = "__DRIVER__";
export const SYSTEM_DRIVER_ID_PREFIX = "__driver__:";

const ROSTER_KEY = "adega_motoboys_v2";
const LEGACY_ROSTER_KEY = "adega_motoboys_v1";
const ME_KEY = "adega_motoboy_me_v1";
export const MOTOBOY_ONLINE_WINDOW_MS = 3 * 60_000;
const STORE_RADIUS_METERS = 220;

let roster: Motoboy[] = [];
let loadedFromStorage = false;
const listeners = new Set<() => void>();

const driverSyncChannel: BroadcastChannel | null =
  typeof window !== "undefined" && "BroadcastChannel" in window
    ? new window.BroadcastChannel("adega_motoboys_sync")
    : null;

export function isSystemDriverOrderRow(row: { id?: string | null; status?: string | null }): boolean {
  if (!row) return false;
  return (
    row.status === SYSTEM_DRIVER_STATUS ||
    (typeof row.id === "string" && row.id.startsWith(SYSTEM_DRIVER_ID_PREFIX))
  );
}

function normalizeMotoboy(raw: Partial<Motoboy>, fallbackSlot: number): Motoboy | null {
  if (!raw || typeof raw.id !== "string" || !raw.id.trim()) return null;
  const cleanId = raw.id.startsWith(SYSTEM_DRIVER_ID_PREFIX)
    ? raw.id.slice(SYSTEM_DRIVER_ID_PREFIX.length)
    : raw.id.trim();
  if (!cleanId) return null;
  const slot =
    typeof raw.slot === "number" && Number.isFinite(raw.slot) && raw.slot >= 1
      ? Math.round(raw.slot)
      : fallbackSlot;
  return {
    id: cleanId,
    slot,
    nome: typeof raw.nome === "string" ? raw.nome.trim().slice(0, 40) : "",
    ativo: raw.ativo !== false,
    ...(typeof raw.lastSeen === "string" && raw.lastSeen ? { lastSeen: raw.lastSeen } : {}),
    ...(typeof raw.lastAssignedAt === "string" && raw.lastAssignedAt
      ? { lastAssignedAt: raw.lastAssignedAt }
      : {}),
    ...(typeof raw.lat === "number" && Number.isFinite(raw.lat) ? { lat: raw.lat } : {}),
    ...(typeof raw.lng === "number" && Number.isFinite(raw.lng) ? { lng: raw.lng } : {}),
  };
}

function sortRoster(list: Motoboy[]): Motoboy[] {
  return [...list].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id));
}

function persistRosterToStorage() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
  } catch {
    // ignore storage errors
  }
}

function emit(broadcast = true) {
  roster = sortRoster(roster);
  persistRosterToStorage();
  if (broadcast) {
    try {
      driverSyncChannel?.postMessage({ updatedAt: Date.now() });
    } catch {
      // ignore
    }
  }
  listeners.forEach((l) => l());
}

function loadFromStorage(force = false) {
  if ((loadedFromStorage && !force) || typeof window === "undefined") return;
  loadedFromStorage = true;
  try {
    const raw =
      window.localStorage.getItem(ROSTER_KEY) ?? window.localStorage.getItem(LEGACY_ROSTER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      const normalized: Motoboy[] = [];
      parsed.forEach((item, idx) => {
        const m = normalizeMotoboy(item as Partial<Motoboy>, idx + 1);
        if (m && m.nome) normalized.push(m);
      });
      roster = sortRoster(normalized);
    }
  } catch {
    // ignore
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === ROSTER_KEY || e.key === LEGACY_ROSTER_KEY) {
      loadFromStorage(true);
      listeners.forEach((l) => l());
    }
  });
  driverSyncChannel?.addEventListener("message", () => {
    loadFromStorage(true);
    listeners.forEach((l) => l());
  });
}

function toSystemOrderRow(m: Motoboy) {
  const nowIso = new Date().toISOString();
  return {
    id: `${SYSTEM_DRIVER_ID_PREFIX}${m.id}`,
    codigo: `MB${m.slot}`,
    status: SYSTEM_DRIVER_STATUS,
    metodo_pgto: "WHATSAPP",
    subtotal: 0,
    frete: 0,
    total: 0,
    distancia_metros: 0,
    notificado_geofence: false,
    criado_em: nowIso,
    cliente: {
      id: "__system_driver__",
      nome: m.nome,
      slot: m.slot,
      ativo: m.ativo,
    },
    itens: [],
    entregador: {
      id: m.id,
      slot: m.slot,
      nome: m.nome,
      ativo: m.ativo,
      ...(m.lastSeen ? { lastSeen: m.lastSeen } : {}),
      ...(m.lastAssignedAt ? { lastAssignedAt: m.lastAssignedAt } : {}),
      ...(typeof m.lat === "number" ? { lat: m.lat } : {}),
      ...(typeof m.lng === "number" ? { lng: m.lng } : {}),
    },
    updated_at: nowIso,
  };
}

function parseSystemOrderRow(row: {
  id?: string;
  codigo?: string;
  cliente?: Record<string, unknown> | null;
  entregador?: Record<string, unknown> | null;
}): Motoboy | null {
  if (!row || typeof row.id !== "string") return null;
  const ent = (row.entregador ?? {}) as Record<string, unknown>;
  const cli = (row.cliente ?? {}) as Record<string, unknown>;
  const slotFromCode =
    typeof row.codigo === "string" && /^MB(\d+)$/.test(row.codigo)
      ? Number(row.codigo.slice(2))
      : undefined;
  const slot =
    typeof ent["slot"] === "number"
      ? (ent["slot"] as number)
      : typeof cli["slot"] === "number"
        ? (cli["slot"] as number)
        : (slotFromCode ?? 1);

  return normalizeMotoboy(
    {
      id: typeof ent["id"] === "string" ? (ent["id"] as string) : row.id,
      slot,
      nome:
        typeof ent["nome"] === "string"
          ? (ent["nome"] as string)
          : typeof cli["nome"] === "string"
            ? (cli["nome"] as string)
            : "",
      ativo:
        typeof ent["ativo"] === "boolean"
          ? (ent["ativo"] as boolean)
          : typeof cli["ativo"] === "boolean"
            ? (cli["ativo"] as boolean)
            : true,
      ...(typeof ent["lastSeen"] === "string" ? { lastSeen: ent["lastSeen"] as string } : {}),
      ...(typeof ent["lastAssignedAt"] === "string"
        ? { lastAssignedAt: ent["lastAssignedAt"] as string }
        : {}),
      ...(typeof ent["lat"] === "number" ? { lat: ent["lat"] as number } : {}),
      ...(typeof ent["lng"] === "number" ? { lng: ent["lng"] as number } : {}),
    },
    slot,
  );
}

async function syncMotoboyUpsert(m: Motoboy): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from("orders")
    .upsert(toSystemOrderRow(m), { onConflict: "id" });
  if (error) {
    console.error("Erro ao sincronizar motoboy no Supabase:", error.message);
  }
}

async function syncMotoboyDelete(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from("orders")
    .delete()
    .eq("id", `${SYSTEM_DRIVER_ID_PREFIX}${id}`);
  if (error) {
    console.error("Erro ao remover motoboy no Supabase:", error.message);
  }
}

/** Recebe atualizações instantâneas vindas do canal Realtime de `public.orders`. */
export function ingestRemoteDriverRow(row: {
  id?: string;
  codigo?: string;
  cliente?: Record<string, unknown> | null;
  entregador?: Record<string, unknown> | null;
}) {
  loadFromStorage();
  const parsed = parseSystemOrderRow(row);
  if (!parsed || !parsed.nome) return;
  const exists = roster.some((m) => m.id === parsed.id);
  const next = exists
    ? roster.map((m) => (m.id === parsed.id ? { ...m, ...parsed } : m))
    : [...roster, parsed];
  if (JSON.stringify(sortRoster(next)) === JSON.stringify(roster)) return;
  roster = next;
  emit(false);
}

export function removeRemoteDriverRow(systemRowId: string) {
  loadFromStorage();
  const cleanId = systemRowId.startsWith(SYSTEM_DRIVER_ID_PREFIX)
    ? systemRowId.slice(SYSTEM_DRIVER_ID_PREFIX.length)
    : systemRowId;
  if (!roster.some((m) => m.id === cleanId)) return;
  roster = roster.filter((m) => m.id !== cleanId);
  emit(false);
}

export function getMotoboysSnapshot(): Motoboy[] {
  loadFromStorage();
  return roster;
}

/** Motoboys ativos com nome preenchido — elegíveis para receber rotas automaticamente. */
export function getActiveMotoboys(list: Motoboy[] = getMotoboysSnapshot()): Motoboy[] {
  return list.filter((m) => m.ativo && m.nome.trim().length > 0);
}

export function formatMotoboyLabel(m: Pick<Motoboy, "slot" | "nome">): string {
  return `Motoboy ${m.slot} (${m.nome})`;
}

export async function refreshMotoboys(): Promise<void> {
  loadFromStorage();
  if (!supabase) return;
  const { data, error } = await supabase
    .from("orders")
    .select("id,codigo,cliente,entregador")
    .eq("status", SYSTEM_DRIVER_STATUS)
    .limit(30);
  if (error || !Array.isArray(data)) return;
  const remote: Motoboy[] = [];
  for (const r of data) {
    const parsed = parseSystemOrderRow(
      r as {
        id?: string;
        codigo?: string;
        cliente?: Record<string, unknown> | null;
        entregador?: Record<string, unknown> | null;
      },
    );
    if (parsed && parsed.nome) remote.push(parsed);
  }
  const sortedRemote = sortRoster(remote);
  if (JSON.stringify(sortedRemote) === JSON.stringify(roster)) return;
  roster = sortedRemote;
  emit(false);
}

/** Indica se o motoboy está com a tela `/motoboy` aberta enviando sinal recentemente. */
export function isMotoboyAppOpen(m: Motoboy, now = Date.now()): boolean {
  if (!m.ativo || !m.lastSeen) return false;
  const t = Date.parse(m.lastSeen);
  return Number.isFinite(t) && now - t <= MOTOBOY_ONLINE_WINDOW_MS;
}

// Mantido como alias para compatibilidade
export const isMotoboyOnline = isMotoboyAppOpen;

function getNextAvailableSlot(): number {
  const used = new Set(roster.map((m) => m.slot));
  let s = 1;
  while (used.has(s)) s += 1;
  return s;
}

/**
 * Salva ou atualiza o nome de um slot específico (ex.: Motoboy 1 = "João", Motoboy 2 = "Pedro").
 * Se o nome for apagado em branco, remove aquele slot.
 */
export async function upsertMotoboySlot(slot: number, nome: string): Promise<Motoboy | null> {
  loadFromStorage();
  const clean = nome.trim().slice(0, 40);
  const existing = roster.find((m) => m.slot === slot);
  if (!clean) {
    if (existing) {
      await removeMotoboy(existing.id);
    }
    return null;
  }
  const duplicateOther = roster.find(
    (m) => m.slot !== slot && m.nome.toLowerCase() === clean.toLowerCase(),
  );
  if (duplicateOther) return null;

  if (existing) {
    const updated: Motoboy = { ...existing, nome: clean, ativo: true };
    roster = roster.map((m) => (m.id === existing.id ? updated : m));
    emit();
    await syncMotoboyUpsert(updated);
    return updated;
  }

  const created: Motoboy = {
    id: `mb-slot-${slot}-${
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 6)
        : Date.now().toString(36)
    }`,
    slot,
    nome: clean,
    ativo: true,
  };
  roster = [...roster, created];
  emit();
  await syncMotoboyUpsert(created);
  return created;
}

export async function addMotoboy(nome: string, preferredSlot?: number): Promise<Motoboy | null> {
  loadFromStorage();
  const clean = nome.trim().slice(0, 40);
  if (!clean) return null;
  if (roster.some((m) => m.nome.toLowerCase() === clean.toLowerCase())) return null;
  const slot = preferredSlot ?? getNextAvailableSlot();
  return upsertMotoboySlot(slot, clean);
}

export async function removeMotoboy(id: string): Promise<void> {
  loadFromStorage();
  roster = roster.filter((m) => m.id !== id);
  emit();
  await syncMotoboyDelete(id);
}

export async function setMotoboyActive(id: string, ativo: boolean): Promise<void> {
  loadFromStorage();
  let updatedItem: Motoboy | undefined;
  roster = roster.map((m) => {
    if (m.id !== id) return m;
    updatedItem = { ...m, ativo };
    return updatedItem;
  });
  emit();
  if (updatedItem) await syncMotoboyUpsert(updatedItem);
}

export function markMotoboyAssigned(id: string, assignedAtIso = new Date().toISOString()) {
  loadFromStorage();
  let updatedItem: Motoboy | undefined;
  roster = roster.map((m) => {
    if (m.id !== id) return m;
    updatedItem = { ...m, lastAssignedAt: assignedAtIso };
    return updatedItem;
  });
  emit();
  if (updatedItem) void syncMotoboyUpsert(updatedItem);
}

/** Chamado pelo celular do motoboy: confirma presença no app e envia posição GPS atual. */
export async function heartbeatMotoboy(id: string, lat?: number, lng?: number): Promise<void> {
  loadFromStorage();
  const nowIso = new Date().toISOString();
  let updatedItem: Motoboy | undefined;
  roster = roster.map((m) => {
    if (m.id !== id) return m;
    updatedItem = {
      ...m,
      lastSeen: nowIso,
      ...(typeof lat === "number" &&
      Number.isFinite(lat) &&
      typeof lng === "number" &&
      Number.isFinite(lng)
        ? { lat, lng }
        : {}),
    };
    return updatedItem;
  });
  emit();
  if (updatedItem) await syncMotoboyUpsert(updatedItem);
}

export function getSavedMotoboyId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ME_KEY);
  } catch {
    return null;
  }
}

export function saveMotoboyId(id: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (id) window.localStorage.setItem(ME_KEY, id);
    else window.localStorage.removeItem(ME_KEY);
  } catch {
    // ignore
  }
}

export function useMotoboys(pollMs = 8_000): Motoboy[] {
  const [list, setList] = useState<Motoboy[]>([]);
  useEffect(() => {
    const sync = () => setList(getMotoboysSnapshot());
    listeners.add(sync);
    sync();
    void refreshMotoboys();
    const timer = window.setInterval(() => void refreshMotoboys(), pollMs);
    return () => {
      listeners.delete(sync);
      window.clearInterval(timer);
    };
  }, [pollMs]);
  return list;
}

export interface LoadOrder {
  id?: string;
  status: string;
  entregador?: { id?: string; lat?: number; lng?: number; gpsAtualizadoEm?: string };
  cliente: { lat: number; lng: number; endereco?: string };
}

const OPEN_STATUSES = new Set(["PREPARANDO", "EM_ROTA", "PROXIMO_500M"]);
const STREET_STATUSES = new Set(["EM_ROTA", "PROXIMO_500M"]);

export function countMotoboyLoad(orders: LoadOrder[], motoboyId: string): number {
  return orders.filter((o) => OPEN_STATUSES.has(o.status) && o.entregador?.id === motoboyId).length;
}

function isCoordValidAwayFromStoreFallback(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, lat, lng) > 40;
}

function isMotoboyOutOnStreet(m: Motoboy, driverOrders: LoadOrder[]): boolean {
  const hasStreetStatus = driverOrders.some((o) => STREET_STATUSES.has(o.status));
  if (!hasStreetStatus) return false;

  // Verifica pelo GPS mais recente (do perfil ou da corrida ativa) se já se afastou > 220m da Adega
  if (typeof m.lat === "number" && typeof m.lng === "number") {
    return haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, m.lat, m.lng) > STORE_RADIUS_METERS;
  }
  const orderWithGps = driverOrders.find(
    (o) =>
      STREET_STATUSES.has(o.status) &&
      typeof o.entregador?.lat === "number" &&
      typeof o.entregador?.lng === "number" &&
      Boolean(o.entregador?.gpsAtualizadoEm),
  );
  if (orderWithGps?.entregador) {
    return (
      haversineMeters(
        ADEGA_ORIGIN.lat,
        ADEGA_ORIGIN.lng,
        orderWithGps.entregador.lat!,
        orderWithGps.entregador.lng!,
      ) > STORE_RADIUS_METERS
    );
  }
  // Se já clicou em Aceitar Corrida (EM_ROTA) e não há GPS na loja, assume em rota na rua
  return true;
}

function bearingRadFromAdega(lat: number, lng: number): number {
  const dLat = (lat - ADEGA_ORIGIN.lat) * 111_320;
  const dLng = (lng - ADEGA_ORIGIN.lng) * 111_320 * Math.cos((ADEGA_ORIGIN.lat * Math.PI) / 180);
  return Math.atan2(dLng, dLat);
}

function angleDiffDeg(radA: number, radB: number): number {
  let diff = Math.abs(radA - radB) * (180 / Math.PI);
  if (diff > 180) diff = 360 - diff;
  return diff;
}

/**
 * Inteligência de divisão automática de rotas entre 1, 2 ou mais motoboys ativos:
 * 1) Só considera motoboys ATIVOS no turno (`ativo === true` e nome preenchido).
 *    Funciona mesmo enquanto o motoboy está com o Google Maps em primeiro plano!
 * 2) Agrupa entregas da MESMA ROTA / BAIRRO no mesmo motoboy quando há volume de entregas,
 *    evitando mandar 2 motoboys para a mesma rua/região enquanto há pedidos para outro lado.
 * 3) Prioriza motoboy que está NA LOJA / LIVRE quando o outro já saiu para a rua em entrega.
 * 4) Balanceia a quantidade de entregas para nenhum motoboy ficar sobrecarregado sozinho.
 */
export function pickSmartMotoboy(
  orders: LoadOrder[],
  motoboys: Motoboy[],
  target: { lat: number; lng: number },
  options?: {
    excludeId?: string | undefined;
    pendingStoreCount?: number | undefined;
  },
): DispatchDecision | undefined {
  const candidates = getActiveMotoboys(motoboys).filter((m) => m.id !== options?.excludeId);
  if (candidates.length === 0) return undefined;

  if (candidates.length === 1) {
    return {
      motoboy: candidates[0]!,
      reason: "unico_ativo",
      reasonLabel: "único motoboy ativo",
    };
  }

  const targetHasGeo = isCoordValidAwayFromStoreFallback(target.lat, target.lng);
  const targetBearing = targetHasGeo ? bearingRadFromAdega(target.lat, target.lng) : 0;

  const stats = candidates.map((m) => {
    const myOpen = orders.filter((o) => OPEN_STATUSES.has(o.status) && o.entregador?.id === m.id);
    const outOnStreet = isMotoboyOutOnStreet(m, myOpen);
    // Paradas do lote atual na loja (que sairão juntas na mesma viagem)
    const bagStops = outOnStreet
      ? myOpen.filter((o) => o.status === "PREPARANDO")
      : myOpen;
    const streetStopsCount = outOnStreet
      ? myOpen.filter((o) => STREET_STATUSES.has(o.status)).length
      : 0;

    let minStopDist = Number.POSITIVE_INFINITY;
    let minAngleDiff = Number.POSITIVE_INFINITY;
    if (targetHasGeo) {
      const referenceStops = bagStops.length > 0 ? bagStops : myOpen;
      for (const stop of referenceStops) {
        if (!isCoordValidAwayFromStoreFallback(stop.cliente.lat, stop.cliente.lng)) continue;
        const d = haversineMeters(target.lat, target.lng, stop.cliente.lat, stop.cliente.lng);
        if (d < minStopDist) minStopDist = d;
        const ang = angleDiffDeg(
          targetBearing,
          bearingRadFromAdega(stop.cliente.lat, stop.cliente.lng),
        );
        if (ang < minAngleDiff) minAngleDiff = ang;
      }
    }

    const distDriverToStore =
      typeof m.lat === "number" && typeof m.lng === "number"
        ? haversineMeters(ADEGA_ORIGIN.lat, ADEGA_ORIGIN.lng, m.lat, m.lng)
        : STORE_RADIUS_METERS;

    const lastAssignedMs = m.lastAssignedAt ? Date.parse(m.lastAssignedAt) : 0;

    return {
      m,
      totalLoad: myOpen.length,
      bagCount: bagStops.length,
      streetStopsCount,
      outOnStreet,
      minStopDist,
      minAngleDiff,
      distDriverToStore,
      lastAssignedMs: Number.isFinite(lastAssignedMs) ? lastAssignedMs : 0,
    };
  });

  const minTotalLoad = Math.min(...stats.map((s) => s.totalLoad));
  const totalActiveDeliveries = stats.reduce((acc, s) => acc + s.totalLoad, 0);
  const pendingQueue = options?.pendingStoreCount ?? 0;
  // Volume alto = há outros pedidos na fila para separar OU mais de 1 entrega já rodando
  const hasBatchVolume = pendingQueue > 0 || totalActiveDeliveries >= 2;

  let best = stats[0]!;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestReason: DispatchDecision["reason"] = "menos_entregas";

  for (const s of stats) {
    let reason: DispatchDecision["reason"] = "menos_entregas";

    // Penalidade base por entrega: equilibra a quantidade entre os motoboys
    let score = s.bagCount * 2_200 + s.streetStopsCount * 3_400;

    // Se este motoboy já está na rua longe da loja e há outro na loja, penaliza para não atrasar a saída
    if (s.outOnStreet) {
      score += 1_800;
    } else if (stats.some((other) => other.m.id !== s.m.id && other.outOnStreet)) {
      reason = "na_loja_livre";
    }

    // Teto anti-sobrecarga: se já tem 2+ entregas a mais que o colega na loja, evita empilhar tudo em um só
    const storePeerHasLess = stats.some(
      (other) => !other.outOnStreet && s.totalLoad - other.totalLoad >= 2,
    );
    if (storePeerHasLess) {
      score += 5_000;
    }

    // Inteligência de agrupamento geográfico (mesmo bairro / mesma direção de rota)
    if (targetHasGeo && Number.isFinite(s.minStopDist) && !s.outOnStreet) {
      const canClusterWithIdlePeer =
        hasBatchVolume || s.minStopDist <= 350 || minTotalLoad > 0;

      if (
        canClusterWithIdlePeer &&
        s.totalLoad - minTotalLoad <= 1 &&
        (s.minStopDist <= 1_600 || (s.minStopDist <= 2_600 && s.minAngleDiff <= 32))
      ) {
        // Bônus proporcional à proximidade da parada que já está na bag deste motoboy
        const proximityBonus = Math.max(900, 2_900 - s.minStopDist * 0.9);
        score -= proximityBonus;
        reason = "mesma_rota";
      } else if (s.minStopDist > 3_000 && s.minAngleDiff > 75) {
        // Direção oposta da cidade: deixa para o outro motoboy!
        score += 1_400;
      }
    }

    // Desempate suave: quem recebeu corrida há mais tempo (alternância Motoboy 1 <-> Motoboy 2) + mais perto da Adega
    const recencyOrder = stats.filter((o) => o.lastAssignedMs < s.lastAssignedMs).length;
    score += recencyOrder * 45 + Math.min(200, s.distDriverToStore * 0.05) + s.m.slot * 2;

    if (
      reason === "menos_entregas" &&
      s.totalLoad === minTotalLoad &&
      stats.filter((o) => o.totalLoad === minTotalLoad).length > 1 &&
      stats.some((o) => o.m.id !== s.m.id && s.distDriverToStore + 80 < o.distDriverToStore)
    ) {
      reason = "mais_proximo";
    }

    if (score < bestScore) {
      bestScore = score;
      best = s;
      bestReason = reason;
    }
  }

  const reasonLabel =
    bestReason === "mesma_rota"
      ? "mesma região / rota agrupada"
      : bestReason === "na_loja_livre"
        ? "disponível na Adega agora"
        : bestReason === "mais_proximo"
          ? "mais próximo"
          : "balanceamento automático de entregas";

  return {
    motoboy: best.m,
    reason: bestReason,
    reasonLabel,
  };
}

export function pickMotoboy(
  orders: LoadOrder[],
  motoboys: Motoboy[],
  target: { lat: number; lng: number },
  excludeId?: string,
  pendingStoreCount?: number,
): Motoboy | undefined {
  return pickSmartMotoboy(orders, motoboys, target, {
    ...(excludeId ? { excludeId } : {}),
    ...(pendingStoreCount !== undefined ? { pendingStoreCount } : {}),
  })?.motoboy;
}

export function resetDriversForTests() {
  roster = [];
  loadedFromStorage = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(ROSTER_KEY);
      window.localStorage.removeItem(LEGACY_ROSTER_KEY);
      window.localStorage.removeItem(ME_KEY);
    } catch {
      // ignore
    }
  }
  listeners.forEach((l) => l());
}
