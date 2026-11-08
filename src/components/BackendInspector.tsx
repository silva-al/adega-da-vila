import { Database, Server, Shield, FileCode, Layers } from "lucide-react";
import { useStore, brl } from "@/lib/store";

const PRISMA_SCHEMA_CODE = `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Usuario {
  id            String    @id @default(uuid())
  nome          String
  email         String    @unique
  telefone      String
  dataNasc      DateTime
  pedidos       Pedido[]
  criadoEm      DateTime  @default(now())
}

model Entregador {
  id            String    @id @default(uuid())
  nome          String
  cnh           String    @unique
  veiculo       String
  placa         String
  pedidos       Pedido[]
  disponivel    Boolean   @default(true)
}

model Pedido {
  id            String      @id @default(uuid())
  clienteId     String
  cliente       Usuario     @relation(fields: [clienteId], references: [id])
  entregadorId  String?
  entregador    Entregador? @relation(fields: [entregadorId], references: [id])
  status        String      @default("PENDENTE")
  total         Float
  metodoPgto    String
  criadoEm      DateTime    @default(now())
}`;

const WHATSAPP_WORKER_CODE = `import { Pool } from 'pg';
import Redis from 'ioredis';
import axios from 'axios';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export async function checkGeofenceAndNotify(
  orderId: string,
  driverLat: number,
  driverLng: number
) {
  const cacheKey = \`geofence_notified:\${orderId}\`;
  const alreadyNotified = await redis.get(cacheKey);
  if (alreadyNotified) return;

  const query = \`
    SELECT u.telefone, u.nome
    FROM "Pedido" p
    JOIN "Usuario" u ON u.id = p."clienteId"
    WHERE p.id = $1
      AND ST_DWithin(
        u.localizacao::geography,
        ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
        500
      )
  \`;

  const res = await db.query(query, [orderId, driverLng, driverLat]);
  if (res.rows.length > 0) {
    const { telefone, nome } = res.rows[0];
    await redis.set(cacheKey, 'true', 'EX', 86400);

    await axios.post(process.env.WHATSAPP_API_URL!, {
      number: telefone,
      text: \`🍺 Olá, \${nome}! Seu entregador está a menos de 500 metros com suas bebidas geladas!\`
    });
  }
}`;

const DOCKER_COMPOSE_CODE = `version: '3.8'

services:
  postgres:
    image: postgis/postgis:15-3.3
    container_name: bebidas_db
    environment:
      POSTGRES_USER: root
      POSTGRES_PASSWORD: secretpassword
      POSTGRES_DB: bebidas_db
    ports:
      - 5432:5432

  redis:
    image: redis:7-alpine
    container_name: bebidas_redis
    ports:
      - 6379:6379`;

export default function BackendInspector() {
  const { orders, driver, redisCache } = useStore();

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 space-y-8">
      {/* Architecture Pillars */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border bg-card p-5">
          <Shield className="mb-2 h-6 w-6 text-primary" />
          <h3 className="font-display font-bold">Segurança & LGPD</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Criptografia TLS 1.3, trava compulsória +18, anonimização LGPD no celular do entregador e validação anti-GPS Fake.
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <Database className="mb-2 h-6 w-6 text-emerald-400" />
          <h3 className="font-display font-bold">PostgreSQL + PostGIS</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Consultas espaciais ultrarrápidas (`ST_DWithin`) para cálculo de raio de entrega e geofencing de 500 metros.
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <Layers className="mb-2 h-6 w-6 text-amber-400" />
          <h3 className="font-display font-bold">Redis 7 Pub/Sub & Cache</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Cache de rastreamento em tempo real e controle de idempotência (`EX 86400`) dos disparos de WhatsApp.
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <Server className="mb-2 h-6 w-6 text-sky-400" />
          <h3 className="font-display font-bold">Checkout & Mobile</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Pix QR Code dinâmico em tempo real, Cartão de Crédito e Background Geolocation homologado iOS/Android.
          </p>
        </div>
      </div>

      {/* Live Database Records Table */}
      <div className="rounded-3xl border bg-card p-6">
        <h3 className="font-display text-xl font-extrabold">
          Registros Ativos ( Tabelas Prisma: Pedido, Usuario, Entregador )
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="pb-3 font-bold">Pedido ID</th>
                <th className="pb-3 font-bold">Cliente (Usuario)</th>
                <th className="pb-3 font-bold">Entregador</th>
                <th className="pb-3 font-bold">Status</th>
                <th className="pb-3 font-bold">Distância</th>
                <th className="pb-3 font-bold">Pgto</th>
                <th className="pb-3 font-bold">Total</th>
                <th className="pb-3 font-bold">Redis Geofence Key</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 font-mono font-bold text-primary">
                    {o.codigo}
                  </td>
                  <td className="py-3">
                    <div className="font-semibold">{o.cliente.nome}</div>
                    <div className="text-muted-foreground">{o.cliente.endereco}</div>
                  </td>
                  <td className="py-3">
                    <div>{o.entregador?.nome ?? driver.nome}</div>
                    <div className="font-mono text-muted-foreground">
                      {o.entregador?.placa ?? driver.placa}
                    </div>
                  </td>
                  <td className="py-3">
                    <span className="rounded-full bg-primary/15 px-2.5 py-1 font-bold text-primary">
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 font-mono">{o.distanciaMetros}m</td>
                  <td className="py-3 font-semibold">{o.metodoPgto}</td>
                  <td className="py-3 font-bold">{brl(o.total)}</td>
                  <td className="py-3 font-mono">
                    {redisCache[`geofence_notified:${o.id}`] ? (
                      <span className="text-accent">
                        true (EX 86400s)
                      </span>
                    ) : (
                      <span className="text-muted-foreground">null</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Code Reference Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border bg-card p-6">
          <div className="mb-3 flex items-center gap-2">
            <FileCode className="h-5 w-5 text-primary" />
            <h4 className="font-display font-bold">
              src/workers/whatsappWorker.ts (Geofence 500m)
            </h4>
          </div>
          <pre className="overflow-x-auto rounded-2xl bg-background p-4 font-mono text-xs leading-relaxed text-zinc-300">
            {WHATSAPP_WORKER_CODE}
          </pre>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border bg-card p-6">
            <div className="mb-3 flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-400" />
              <h4 className="font-display font-bold">prisma/schema.prisma</h4>
            </div>
            <pre className="max-h-72 overflow-auto rounded-2xl bg-background p-4 font-mono text-xs leading-relaxed text-zinc-300">
              {PRISMA_SCHEMA_CODE}
            </pre>
          </div>

          <div className="rounded-3xl border bg-card p-6">
            <div className="mb-3 flex items-center gap-2">
              <Server className="h-5 w-5 text-sky-400" />
              <h4 className="font-display font-bold">docker-compose.yml (PostGIS + Redis)</h4>
            </div>
            <pre className="overflow-x-auto rounded-2xl bg-background p-4 font-mono text-xs leading-relaxed text-zinc-300">
              {DOCKER_COMPOSE_CODE}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

