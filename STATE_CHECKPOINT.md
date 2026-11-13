# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:39 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Endereço da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`:
  - `buildMapsDirectionsUrl` e `buildMultiStopMapsUrl` agora sempre enviam `origin=Rua Agnaldo Roberto Zanre, 550, Parque São Miguel, Hortolândia - SP` (removendo o GPS do celular como ponto de partida).
  - Removido `navigator.geolocation.watchPosition` / `driverGps`; todas as distâncias exibidas nos cards e na visão geral usam a Adega como base (`Distância da Adega`).
  - Destacadas em vermelho (`bg-red-500` / `border-red-500`) as paradas a partir da **Entrega 2** na lista de visão geral e nos cards da aba `Em Rota`.
- **Visão geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
