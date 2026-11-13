# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 02:27 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Botão "Entregar todas as rotas" + ordenação a partir da Adega + limpeza reforçada de complemento no Maps (`/motoboy`)** em `src/routes/motoboy.tsx`:
  - Adicionado botão principal **Entregar todas as rotas** no topo da aba **Em Rota**, traçando todas as paradas no Google Maps da mais próxima da Adega (`ADEGA_ORIGIN`) até a mais distante.
  - Reforçado `stripComplementForMaps` para remover complementos entre parênteses (`(Casa)`, `(Apto ...)`) e também após vírgula/traço (`- Casa`, `, Apto ...`, `Bloco`, `Fundos`, etc.) antes de abrir o Maps.
  - Ao confirmar uma entrega, o app atualiza automaticamente para a próxima rota da fila e já abre o Maps.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `src/routes/motoboy.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
