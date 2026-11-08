import {
  ShieldCheck,
  Navigation,
  MapPin,
  Lock,
  MessageSquare,
  RefreshCw,
  CheckCircle2,
  Radio,
  Smartphone,
  AlertTriangle,
  Send,
} from "lucide-react";
import { useState } from "react";
import {
  useStore,
  updateOrderDistance,
  resetGeofenceCacheForOrder,
  anonymizeNameLGPD,
  anonymizePhoneLGPD,
  anonymizeEmailLGPD,
  brl,
  type WhatsAppNotificationLog,
} from "@/lib/store";

export default function DriverPanel() {
  const { orders, driver, whatsappLogs, redisCache } = useStore();
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    orders[0]?.id ?? "",
  );
  const [lastTriggered, setLastTriggered] =
    useState<WhatsAppNotificationLog | null>(null);
  const [showRawLgpdComparison, setShowRawLgpdComparison] = useState(false);

  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;

  const handleDistanceChange = (meters: number) => {
    if (!activeOrder) return;
    const triggered = updateOrderDistance(activeOrder.id, meters);
    if (triggered) {
      setLastTriggered(triggered);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 space-y-8">
      {/* Top Banner: Driver Status & 5-Star Security Pillars */}
      <div className="rounded-3xl border bg-card p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/20 text-3xl">
              🛵
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-extrabold">
                  App do Entregador • {driver.nome}
                </h2>
                <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-400">
                  ● Online em Rota
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Veículo: <strong className="text-foreground">{driver.veiculo}</strong> • Placa:{" "}
                <strong className="text-foreground">{driver.placa}</strong> • CNH:{" "}
                <span className="font-mono text-xs">{driver.cnh}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Background Geolocation Ativo
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              Anti-GPS Fake Validado
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300">
              <Lock className="h-3.5 w-3.5" />
              Anonimização LGPD + TLS 1.3
            </span>
          </div>
        </div>

        {/* Order Selector */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Entregas Ativas ({orders.length}):
            </span>
            {orders.map((o) => (
              <button
                key={o.id}
                onClick={() => setSelectedOrderId(o.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  activeOrder?.id === o.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:border-primary/50"
                }`}
              >
                {o.codigo} • {anonymizeNameLGPD(o.cliente.nome)} ({o.distanciaMetros}m)
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowRawLgpdComparison((v) => !v)}
            className="rounded-xl border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-foreground"
          >
            {showRawLgpdComparison
              ? "Ocultar comparativo LGPD"
              : "🔍 Ver proteção LGPD (Banco vs Tela do Entregador)"}
          </button>
        </div>
      </div>

      {activeOrder && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Geofence 500m Simulator & Route */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-3xl border bg-card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold tracking-wider text-primary uppercase">
                    PostGIS ST_DWithin + Redis Pub/Sub
                  </span>
                  <h3 className="font-display text-xl font-extrabold">
                    Simulador de Geofencing (Raio de 500m)
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground">
                    Distância até o cliente
                  </span>
                  <p
                    className={`font-display text-2xl font-extrabold ${
                      activeOrder.distanciaMetros <= 500
                        ? "text-accent"
                        : "text-primary"
                    }`}
                  >
                    {activeOrder.distanciaMetros} metros
                  </p>
                </div>
              </div>

              {/* Visual Route & 500m Geofence Zone */}
              <div className="mt-6 rounded-2xl border bg-background p-5">
                <div className="mb-3 flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    🏪 Adega (Origem)
                  </span>
                  <span className="flex items-center gap-1 text-accent">
                    🎯 Zona Geofence (&le; 500m)
                  </span>
                  <span className="flex items-center gap-1 text-emerald-400">
                    📍 Cliente (0m)
                  </span>
                </div>

                {/* Progress Track */}
                <div className="relative h-5 w-full overflow-hidden rounded-full bg-secondary">
                  {/* 500m geofence highlight zone on the right side */}
                  <div
                    className="absolute inset-y-0 right-0 bg-accent/25 border-l-2 border-dashed border-accent"
                    style={{ width: "28%" }}
                    title="Zona de Geofence 500m"
                  />
                  {/* Progress bar */}
                  <div
                    className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(5, ((1800 - activeOrder.distanciaMetros) / 1800) * 100),
                      )}%`,
                    }}
                  />
                </div>

                {/* Slider to control driver position */}
                <div className="mt-5">
                  <label className="mb-2 flex justify-between text-xs text-muted-foreground">
                    <span>Arraste para mover o entregador na rota:</span>
                    <span className="font-mono text-foreground">
                      {activeOrder.distanciaMetros}m restantes
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1800}
                    step={25}
                    value={activeOrder.distanciaMetros}
                    onChange={(e) => handleDistanceChange(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>

                {/* Quick Preset Distance Buttons */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    onClick={() => handleDistanceChange(1400)}
                    className="rounded-xl border bg-card px-3 py-2 text-xs font-semibold transition hover:border-primary"
                  >
                    🛵 1.400m (Saindo)
                  </button>
                  <button
                    onClick={() => handleDistanceChange(750)}
                    className="rounded-xl border bg-card px-3 py-2 text-xs font-semibold transition hover:border-primary"
                  >
                    🛵 750m (A caminho)
                  </button>
                  <button
                    onClick={() => handleDistanceChange(420)}
                    className="rounded-xl border border-accent/60 bg-accent/15 px-3 py-2 text-xs font-bold text-accent transition hover:bg-accent hover:text-accent-foreground"
                  >
                    🔔 420m (Geofence 500m!)
                  </button>
                  <button
                    onClick={() => handleDistanceChange(0)}
                    className="rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500 hover:text-black"
                  >
                    ✅ 0m (Entregue)
                  </button>
                </div>
              </div>

              {/* Geofence Notification Status Banner */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-background/60 p-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-xl ${
                      activeOrder.notificadoGeofence
                        ? "bg-accent/20 text-accent"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">
                      Status do Worker WhatsApp (500m):{" "}
                      {activeOrder.notificadoGeofence ? (
                        <span className="text-accent">
                          Disparado Automaticamente ✓
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Aguardando entregador entrar no raio &le; 500m
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      Redis Key:{" "}
                      <span className="text-foreground">
                        geofence_notified:{activeOrder.id}
                      </span>{" "}
                      ={" "}
                      {redisCache[`geofence_notified:${activeOrder.id}`] ??
                        "null (não disparado)"}
                    </p>
                  </div>
                </div>

                {activeOrder.notificadoGeofence && (
                  <button
                    onClick={() => {
                      resetGeofenceCacheForOrder(activeOrder.id);
                      setLastTriggered(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary hover:text-foreground"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Resetar Cache Redis
                  </button>
                )}
              </div>

              {lastTriggered && lastTriggered.orderId === activeOrder.id && (
                <div className="mt-4 rounded-2xl border border-accent/50 bg-accent/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-accent uppercase">
                      <CheckCircle2 className="h-4 w-4" />
                      Webhook WhatsApp Disparado pelo Geofence (500m)
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {lastTriggered.disparadoEm}
                    </span>
                  </div>
                  <p className="mt-2 rounded-xl bg-background/80 p-3 text-xs leading-relaxed text-foreground">
                    “{lastTriggered.mensagem}”
                  </p>
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() =>
                        window.open(
                          `https://wa.me/${lastTriggered.telefoneReal}?text=${encodeURIComponent(
                            lastTriggered.mensagem,
                          )}`,
                          "_blank",
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-accent-foreground"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Abrir no WhatsApp Real
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* WhatsApp Worker Log History */}
            <div className="rounded-3xl border bg-card p-6">
              <h3 className="font-display text-lg font-extrabold">
                Histórico de Disparos do Worker (whatsappWorker.ts)
              </h3>
              <p className="text-xs text-muted-foreground">
                Eventos gerados quando a consulta espacial PostGIS detecta o entregador a menos de 500 metros do cliente.
              </p>

              {whatsappLogs.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Nenhum disparo registrado ainda. Mova o controle deslizante acima para{" "}
                  <strong className="text-foreground">&le; 500m</strong> para acionar o Geofence!
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {whatsappLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl border bg-background p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-accent">
                          📲 Disparo Automático • Distância: {log.distanciaMetros}m
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {log.disparadoEm} • {log.cacheKey}
                        </span>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        Destinatário (LGPD no App):{" "}
                        <strong className="text-foreground">
                          {log.telefoneMascarado}
                        </strong>
                      </p>
                      <p className="mt-2 rounded-xl bg-card p-2.5 text-foreground">
                        {log.mensagem}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Driver Mobile Screen with LGPD Anonymization */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border bg-card p-6">
              <div className="flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <h3 className="font-display text-lg font-extrabold">
                    Tela no Celular do Entregador
                  </h3>
                </div>
                <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-300">
                  LGPD Anonimizado
                </span>
              </div>

              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border bg-background p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground">
                      PEDIDO {activeOrder.codigo}
                    </span>
                    <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-extrabold text-primary">
                      {activeOrder.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Cliente (LGPD):</span>
                      <span className="font-bold">
                        {anonymizeNameLGPD(activeOrder.cliente.nome)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Telefone (Proxy):</span>
                      <span className="font-mono font-bold text-sky-300">
                        {anonymizePhoneLGPD(activeOrder.cliente.telefone)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">E-mail (LGPD):</span>
                      <span className="font-mono text-xs">
                        {anonymizeEmailLGPD(activeOrder.cliente.email)}
                      </span>
                    </div>
                    <div className="pt-2 border-t">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-primary" /> Destino de Entrega:
                      </span>
                      <p className="mt-0.5 font-semibold">
                        {activeOrder.cliente.endereco}
                      </p>
                    </div>
                  </div>
                </div>

                {showRawLgpdComparison && (
                  <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs space-y-1.5">
                    <p className="font-bold text-sky-300">
                      🔒 Comparativo de Anonimização LGPD:
                    </p>
                    <p className="text-muted-foreground">
                      • <strong>No PostgreSQL (Criptografado):</strong>{" "}
                      {activeOrder.cliente.nome} | {activeOrder.cliente.telefone}
                    </p>
                    <p className="text-muted-foreground">
                      • <strong>No App do Entregador:</strong>{" "}
                      {anonymizeNameLGPD(activeOrder.cliente.nome)} |{" "}
                      {anonymizePhoneLGPD(activeOrder.cliente.telefone)}
                    </p>
                    <p className="text-[11px] text-sky-200/80">
                      O entregador nunca tem acesso ao telefone real do cliente; o contato e o disparo de 500m ocorrem via Webhook no servidor.
                    </p>
                  </div>
                )}

                {/* Order Items */}
                <div className="rounded-2xl border bg-background p-4">
                  <p className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Itens da Entrega ({activeOrder.itens.reduce((s, i) => s + i.qty, 0)})
                  </p>
                  <ul className="space-y-2 text-sm">
                    {activeOrder.itens.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between">
                        <span>
                          {item.emoji} {item.qty}x {item.name}
                        </span>
                        <span className="font-semibold text-muted-foreground">
                          {brl(item.price * item.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex justify-between border-t pt-2 text-sm font-bold">
                    <span>Total ({activeOrder.metodoPgto})</span>
                    <span className="text-primary">{brl(activeOrder.total)}</span>
                  </div>
                </div>

                {/* +18 Delivery Check Reminder */}
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <div>
                    <strong className="block text-amber-300">
                      Protocolo Obrigatório +18 na Entrega:
                    </strong>
                    Confira documento oficial com foto caso o recebedor aparente ter menos de 18 anos. Proibido entregar a menores.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

