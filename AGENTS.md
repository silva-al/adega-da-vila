# Adega da Vila — Diretrizes do Repositório (Vercel + Supabase)

- **Hospedagem e Banco:** deploy contínuo na Vercel + PostgreSQL/Realtime no Supabase (sem integração Lovable).
- **Segredos:** nunca comitar `.env`, `.env.local` ou chaves privadas. Configurar `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SESSION_SECRET`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` e PINs de equipe diretamente nas Environment Variables da Vercel.
- **Segurança de dados (RLS):**
  - `public.product_overrides`: leitura pública (`SELECT`), escrita exclusiva pelo servidor em `/api/catalog/overrides` (sessão `admin` + `SUPABASE_SERVICE_ROLE_KEY`).
  - `public.orders`: RLS fechado para chave `anon`; leitura e mutações passam por `/api/orders/*` e `/api/mercadopago/*` com validação de sessão staff ou cookie assinado do cliente.
- **Arquivos gerados:** não editar `src/routeTree.gen.ts` manualmente.
