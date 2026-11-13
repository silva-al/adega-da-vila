# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:17 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Múltiplas corridas + Rota Otimizada por GPS (mais perto → mais longe) em `/motoboy`** em `src/routes/motoboy.tsx`:
  - Clicar em **Aceitar Corrida** mantém o motoboy na aba **Novos** para aceitar quantos pedidos quiser, exibindo um banner com a contagem na rota e atalhos **Ver Rota** e **Abrir Maps**.
  - `navigator.geolocation.watchPosition` acompanha o GPS do aparelho em tempo real (com fallback para a posição base) e `sortOrdersNearestToFarthest` ordena as paradas da mais próxima para a mais distante (`1ª Parada • Mais próxima`, `2ª Parada`, etc.), além de gerar rota completa com múltiplas paradas (`buildMultiStopMapsUrl`) sem complemento no endereço.
  - Ao clicar em **Confirmar Entregue e Iniciar Próxima Rota**, o sistema mantém na aba **Em Rota** e já abre automaticamente a rota do próximo pedido mais próximo no Google Maps até finalizar todas as paradas.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
