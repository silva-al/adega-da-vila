# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:56 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Alertas de 500m sem API externa (Notificação do Navegador + Alerta Visual, Som e Vibração + Sync em tempo real entre abas)** em `src/routes/index.tsx` e `src/lib/store.ts`:
  - `src/lib/store.ts`: adicionado `BroadcastChannel("adega_da_vila_sync")` + listener `storage` para sincronizar mudanças de status entre `/motoboy` e `/` em tempo real sem backend.
  - `src/routes/index.tsx`: ao finalizar o pedido (ou pelo botão **Ativar** em *Meus Pedidos*), solicita `Notification.requestPermission()`. Quando o pedido entra em `PROXIMO_500M`, dispara alerta visual animado no topo, som via Web Audio API (`playProximityAlertSound`), vibração (`navigator.vibrate`) e notificação nativa do navegador (`new Notification(...)`).
- **Endereço completo da Adega com CEP (`R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, Hortolândia - SP, 13184-662`)** atualizado em `ADEGA_ORIGIN.address` (`src/routes/motoboy.tsx`).
- **Cálculo real em km a partir da Adega para cada entrega (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Endereço da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Visão geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/index.tsx`
- `src/lib/store.ts`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
