# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:02 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Botão "Cancelar Entrega" no App do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx`, `src/lib/store.ts` e `src/routes/index.tsx`:
  - Adicionado status `CANCELADO` e função `cancelOrderDelivery(orderId)` em `src/lib/store.ts`.
  - Adicionado botão **Cancelar Entrega** nos cards das abas **Novos** e **Em Rota** em `/motoboy`, com confirmação rápida em 2 toques (`Confirmar cancelamento?` → `Sim, cancelar` / `Não`).
  - Atualizado status no modal **Meus Pedidos** do cliente para exibir `"Entrega cancelada"` quando cancelado.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `src/lib/store.ts`
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
