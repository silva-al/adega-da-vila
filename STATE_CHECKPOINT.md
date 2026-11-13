# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-13 00:05 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `1c76040`

## Últimas Alterações Entregues
1. **Restauração das Imagens Nítidas (SVG) no Celular**:
   - Removidos os recortes `.png` ampliados de baixa resolução que ficavam borrados no celular.
   - Restaurados todos os caminhos em `src/lib/store.ts` para os vetores `.svg` nítidos em `public/brands/` e `public/products/` (incluindo `spaten-330.svg`, `spaten-600.svg` e `spaten-banner.svg`).
   - Mantidos os cards compactos, 2 fileiras de categorias com rolagem lateral, prateleiras sem repetição com revezamento ao voltar para o início e recomendações na sacola/pagamento.

## Arquivos Alterados
- `public/products/spaten-330.svg`, `spaten-600.svg` (adicionados)
- `public/products/*.png`, `public/brands/*.png` (removidos)
- `src/lib/store.ts` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)
