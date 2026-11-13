# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:06 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`:
  - Adicionadas as funções `deleteOrder(orderId)` e `clearCancelledOrders()` em `src/lib/store.ts`.
  - Na aba **Entregues** de `/motoboy`, cada pedido cancelado ganhou botão individual **Excluir** (`Trash2`) e, quando há pedidos cancelados, aparece uma barra no topo com o botão **Limpar cancelados** para remover todos de uma vez da tela.
- **Botão "Cancelar Entrega"** com confirmação rápida em `/motoboy`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `src/lib/store.ts`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
