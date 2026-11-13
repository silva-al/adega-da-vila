# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 01:56 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Tela exclusiva do Motoboy em link separado (`/motoboy`)** em `src/routes/motoboy.tsx`, `src/lib/store.ts`, `src/routes/index.tsx` e `src/routeTree.gen.ts`:
  - Quando o cliente informa o CEP/endereço e finaliza o pedido, ele entra com status `PENDENTE` ("Aguardando motoboy") e cai automaticamente no App do Motoboy (`/motoboy`) com sincronização entre abas (`storage` event).
  - Abas **Novos**, **Em Rota** e **Entregues** com contadores em tempo real.
  - Botões **Aceitar Corrida** e **Aceitar e Abrir Maps**, que aceita a entrega e já abre o Google Maps do celular do motoboy com a rota traçada diretamente para o endereço/CEP do cliente (sem precisar pesquisar manualmente).
  - Controles **Abrir Rota no Maps (GPS)**, **WhatsApp Cliente**, **Chegando (<500m)** e **Confirmar Entrega (Entregue)**.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx` (novo)
- `src/routeTree.gen.ts`
- `src/lib/store.ts`
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
