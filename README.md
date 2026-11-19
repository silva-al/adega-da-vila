# Adega da Vila • Plataforma Completa de Delivery de Bebidas (+18)

**Domínio Oficial:** [https://adegadavila19.com.br](https://adegadavila19.com.br)  
**Endereço Base:** R. Agnaldo Roberto Zanre, 550 - Parque São Miguel, Hortolândia - SP, CEP 13184-662

---

## 1. Arquitetura dos 4 Links / Aplicativos Integrados

| Link | Público-Alvo | Função Principal |
|---|---|---|
| [`/`](https://adegadavila19.com.br/) | **App do Cliente** | Cardápio completo (+18), combos VIP, cálculo automático de frete por km/horário/chuva, checkout transparente Mercado Pago (Pix, Crédito, Débito) + Pagar na Entrega e rastreio ao vivo estilo Uber. |
| [`/pedidos`](https://adegadavila19.com.br/pedidos) | **Painel da Adega (Separação)** | Painel exclusivo para a dona da adega ver os itens do pedido pago e o endereço, marcar o checklist da geladeira e clicar em **Enviar para o Motoboy**. |
| [`/motoboy`](https://adegadavila19.com.br/motoboy) | **App do Motoboy** | Recebe apenas pedidos já pagos e já separados pela Adega (`PREPARANDO`), ordena automaticamente da entrega mais próxima para a mais distante, gera rota multi-paradas no Google Maps e transmite GPS ao vivo com alerta automático de `< 500m`. |
| [`/admin`](https://adegadavila19.com.br/admin) | **Painel Admin de Catálogo** | Permite alterar foto (com compressão automática em canvas), título e preço de qualquer produto em tempo real no Supabase. |

---

## 2. Stack Tecnológica & Escalabilidade

- **Linguagem & Tipagem:** TypeScript 5.8 (`strict`, validação de schemas com `Zod`).
- **Frontend & SSR:** React 19 + TanStack Start / TanStack Router + Vite 8 + Tailwind CSS v4 (Design System escuro Black & Gold com carregamento sob demanda via `React.lazy` e `Suspense`).
- **Banco de Dados & Tempo Real:** Supabase (PostgreSQL gerenciado com colunas `JSONB`, índices B-Tree + GIN e sincronização WebSocket via `supabase_realtime` + `BroadcastChannel` + `keepaliveFetch`).
- **Hospedagem & Edge:** Vercel Serverless / Edge Network com TLS/HTTPS automático, HSTS e compressão Brotli.
- **Gateway de Pagamento:** Mercado Pago API v1 (`/v1/payments`, `/v1/orders`, CardPayment Brick v2, Pix dinâmico com QR Code + Copia e Cola + Webhook + Estorno automático em caso de cancelamento).
- **Mapas & Geolocalização:** Leaflet + OpenStreetMap + OSRM (traçado real pelas ruas em verde estilo Uber), ViaCEP, Nominatim estruturado e Google Maps Universal Dir URLs (`A -> B -> C`).

---

## 3. Segurança & Hardening (`007` + `api-security-best-practices`)

- **Zero Segredos no Cliente:** `MP_ACCESS_TOKEN` existe exclusivamente no servidor; o cliente utiliza apenas `VITE_MP_PUBLIC_KEY` para tokenização criptografada PCI-DSS via Mercado Pago Brick.
- **Validação Estrita com Zod & Rate Limiting:** Todos os endpoints `/api/mercadopago/*` validam schema com `Zod`, aplicam rate limiting por IP (`429 Too Many Requests`), sanitizam `orderId`/`paymentId`, usam `X-Idempotency-Key` e possuem `AbortController` com timeout de 10s–15s.
- **Blindagem Financeira Anti-Fraude:** Nenhum pedido online entra em `/pedidos` (separação) nem em `/motoboy` sem consulta direta de confirmação na API do Mercado Pago (`status === "approved"`).
- **Headers HTTP de Segurança:** `Strict-Transport-Security (HSTS)`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy` e `Permissions-Policy`.

---

## 4. Como Rodar Localmente

```bash
npm install
npm run dev
```

Para validar tipagem e testes automatizados:

```bash
npx tsc --noEmit
npm test
```
