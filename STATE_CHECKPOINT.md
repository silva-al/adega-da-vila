# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-12 23:50 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `8918d5b`

## Últimas Alterações Entregues
1. **Cards Pequenos + Fotos Ampliadas e Nítidas**:
   - Recortados os 9 cards reais de **Grandes Marcas** (`public/brands/*.png`) e todas as fotos reais dos produtos (`public/products/*.png`) com auto-trim + redimensionamento para preencher ~88% do quadro (`240x240`), eliminando imagens minúsculas.
   - Banner **Spaten** substituído por `public/brands/spaten-banner.svg` em alta definição (sem pixelização).
   - Cards compactos (`w-[136px] sm:w-[152px]`, imagem `h-28 sm:h-32`) em `src/routes/index.tsx`.
2. **Indicação de Bebidas Padrão Abaixo**:
   - Sempre exibida a prateleira horizontal **"Indicações de Bebidas para Você"** logo abaixo dos resultados de marca/categoria, seguida pelas demais categorias horizontais.

## Arquivos Alterados
- `public/brands/*.png` e `public/brands/spaten-banner.svg`
- `public/products/*.png` (58 fotos reais extraídas e ampliadas)
- `src/lib/store.ts` (modificado)
- `src/routes/index.tsx` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)
