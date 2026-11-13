# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-12 23:43 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `3447e2b`

## Últimas Alterações Entregues
1. **Página/Banner da Marca Spaten com Fotos Reais das Capturas**:
   - Recortadas e centralizadas com Pillow as imagens reais enviadas pelo usuário: `public/brands/spaten-banner.png` ("DESDE 1397 NO SEU HAPPY HOUR"), `public/products/spaten-350.png`, `public/products/spaten-330.png` e `public/products/spaten-600.png`.
   - Adicionados os produtos `Spaten 330ml`, `Spaten 600ml | Vasilhame Incluso` e `Spaten 600ml | Apenas o Líquido` em `src/lib/store.ts`.
   - Ao clicar na marca **Spaten** (ou qualquer marca com `banner`), o topo exibe o breadcrumb `Página Inicial › Spaten`, o título e o banner oficial antes dos produtos em `src/routes/index.tsx`.

## Arquivos Alterados
- `public/brands/spaten-banner.png` (adicionado)
- `public/products/spaten-350.png`, `spaten-330.png`, `spaten-600.png` (adicionados)
- `src/lib/store.ts` (modificado)
- `src/routes/index.tsx` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)
