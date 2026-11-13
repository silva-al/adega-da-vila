# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-13 00:12 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `dd9628b`

## Últimas Alterações Entregues
1. **90 Fotos Reais em Alta Resolução (400×400) para Todos os Produtos**:
   - Substituídos todos os desenhos `.svg` de `public/products/` por **90 fotos reais de estúdio em 400×400 (`.jpg`)** em fundo branco, incluindo cervejas, packs, destilados, vinhos, energéticos, refris, drinks prontos, salgadinhos, chocolates, água, gelo e carvão.
   - Atualizados os caminhos em `src/lib/store.ts` e padronizado o fundo branco (`bg-white object-contain`) em `src/routes/index.tsx` para cards, categorias e modal do produto.

## Arquivos Alterados
- `public/products/*.jpg` (90 fotos reais em 400×400)
- `public/products/*.svg` (removidos)
- `src/lib/store.ts` (modificado)
- `src/routes/index.tsx` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)
