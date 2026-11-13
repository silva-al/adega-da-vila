# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 00:44 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Recomendações dentro da sacola priorizando Carvão e Gelo** em `src/routes/index.tsx`:
  - Em `checkoutRecommendations`, **Carvão Vegetal 4kg** (`id: 12`) e **Saco de Gelo 5kg** (`id: 11`) ficam sempre nos 2 primeiros lugares (quando não estão na sacola), seguidos pelas bebidas que o cliente já pediu (`pastOrderedIds`) e outras indicações do mesmo nicho/marca.
- **Ordenação e destaque de Conveniência, Gelo e Carvão** em `src/lib/store.ts` e `src/routes/index.tsx`.

## Arquivos alterados nesta etapa
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
