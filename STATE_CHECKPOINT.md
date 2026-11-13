# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-13 00:01 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `73ac56b`

## Últimas Alterações Entregues
1. **Nitidez das Imagens no Celular**:
   - Aplicado filtro `UnsharpMask` + ajuste de contraste e cor em todas as fotos `.png` de `public/products/` e `public/brands/` para melhorar a definição em telas móveis.
2. **Zero Produtos Repetidos + Revezamento na Página Inicial**:
   - `sectionMap` em `src/routes/index.tsx` agora garante que nenhum produto se repita entre as prateleiras (incluindo `Ofertas & Black Friday` totalmente distinta de `Retornáveis no Precinho`).
   - `orderedSections` + `homeRotation` alternam a sequência das prateleiras sempre que o cliente volta para a página inicial.
3. **Recomendações na Página de Pagamento (Sacola)**:
   - Adicionado o carrossel horizontal **"Suas mais pedidas & mesmo nicho"** (`checkoutRecommendations`) dentro da Sacola/Pagamento com botão `+` rápido, priorizando marcas/categorias que o cliente consome e itens de pedidos anteriores.

## Arquivos Alterados
- `public/products/*.png` e `public/brands/*.png` (nitidez reforçada)
- `src/routes/index.tsx` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)
