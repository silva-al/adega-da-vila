# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 13:52 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Disparo automático de 500m por GPS no `/motoboy`** em `src/routes/motoboy.tsx`:
  - Adicionado `navigator.geolocation.watchPosition` enquanto há pedidos em `emRota`: ao se aproximar `<= 500m` das coordenadas do endereço do cliente, dispara `updateOrderDistance` automaticamente (atualizando o Supabase Realtime e notificando o celular do cliente sem precisar clicar em **Chegando (<500m)**).
  - Mantida a origem fixa da Adega (`ADEGA_ORIGIN.address`) nos links do Google Maps e o botão manual **Chegando (<500m)** como fallback.
- **Configuração concluída no Supabase + Vercel (`adega-da-vila`)**:
  - Tabela `public.orders` e Realtime ativados no projeto Supabase (`ofuvrfpkwxwrvaekosvh`).
  - Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configuradas na Vercel (`Production and Preview`) e localmente em `.env.local` (ignorado pelo `.gitignore`).
- **Sincronização em tempo real com Supabase (pronto para Vercel e múltiplos celulares)** em `src/lib/supabase.ts`, `src/lib/store.ts`, `supabase/schema.sql` e `.env.example`.
  - Instalado `@supabase/supabase-js`.
  - Criado `src/lib/supabase.ts` usando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (com fallback seguro para modo local caso ainda não configurado).
  - Criado `supabase/schema.sql` com a tabela `public.orders`, políticas RLS e ativação do `supabase_realtime`.
  - Conectadas todas as ações (`createNewOrder`, `acceptOrderForDelivery`, `updateOrderDistance`, `cancelOrderDelivery`, `deleteOrder`, `clearCancelledOrders`, `resetGeofenceCacheForOrder`) e listener `postgres_changes` em tempo real em `src/lib/store.ts`.
- **Texto do aviso de notificação atualizado** em `src/routes/index.tsx`: `"Ative a notificação para ficar atento na sua entrega!"`.
- **Alertas de 500m sem API externa (Notificação do Navegador + Alerta Visual, Som e Vibração + Sync em tempo real entre abas)** em `src/routes/index.tsx` e `src/lib/store.ts`.
- **Endereço completo da Adega com CEP (`R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, Hortolândia - SP, 13184-662`)** atualizado em `ADEGA_ORIGIN.address` (`src/routes/motoboy.tsx`).
- **Cálculo real em km a partir da Adega para cada entrega (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Endereço da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Visão geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Deploy automático na Vercel em `https://adega-da-vila.vercel.app` (aguardando build do push mais recente).
