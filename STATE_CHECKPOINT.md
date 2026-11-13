# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:15 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`:
  - Criado `stripComplementForMaps` dentro de `buildMapsDirectionsUrl(order)` para remover complementos entre parênteses (ex.: `(Casa)`, `(Apto 42)`) e normalizar separadores `•` antes de enviar o destino ao Google Maps.
  - O complemento continua visível normalmente no card do pedido em `/motoboy`, na loja (`/`) e na mensagem do WhatsApp para o motoboy/cliente saber se é casa ou apartamento.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
