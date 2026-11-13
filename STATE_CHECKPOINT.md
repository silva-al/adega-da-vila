# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:41 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Cálculo real em km a partir da Adega para cada entrega (`/motoboy`)** em `src/routes/motoboy.tsx`:
  - Adicionada geocodificação automática via Nominatim (`geocodedCoords`) para converter o endereço de entrega de cada pedido em coordenadas reais, com fallback para `order.distanciaMetros` (nunca exibindo `0 m` / zerado).
  - Exibida a quilometragem (`X.X km`) ao lado de **Entrega 1**, **Entrega 2**, etc. na visão geral **Ordem das entregas** e nos cards individuais (`Distância da Adega: X.X km`).
- **Endereço da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Visão geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
