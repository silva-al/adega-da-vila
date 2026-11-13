# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-12 21:15 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `a469e7b`

## Últimas Alterações Entregues
1. **Remoção do App Entregador da Loja do Cliente**:
   - Removido o alternador `🛒 Loja Cliente | 🛵 App Entregador (500m)` do cabeçalho, o botão da Hero e a aba `Entregador` do menu inferior mobile em `src/routes/index.tsx`.
   - Substituído por um modal simples de acompanhamento para o cliente (**Meus Pedidos**), sem expor controles internos de entregador.
2. **Novo Layout Estilo App de Delivery de Bebidas (Zé Delivery / iFood Bebidas)**:
   - Cabeçalho compacto com seletor de endereço, barra de busca integrada e botão de Sacola.
   - Banner promocional compacto, faixa horizontal de categorias com ícones, seção **Geladas em Destaque** e cards de produto com badge de temperatura (`-2°C`), selo de destaque, preço riscado e stepper `+` / `−`.
   - Navegação inferior mobile (`Início`, `Buscar`, `Pedidos`, `Sacola`).
3. **Imagens de Produtos Adicionadas (`public/products/`)**:
   - Adicionadas imagens reais e ilustrações vetoriais em `public/products/` para todos os 12 produtos do catálogo e vinculadas em `src/lib/store.ts`.

## Arquivos Alterados
- `src/routes/index.tsx` (reescrito)
- `src/lib/store.ts` (adicionados campos `image`, `originalPrice`, `badge`)
- `public/products/*` (12 imagens de produtos adicionadas)
- `STATE_CHECKPOINT.md` (atualizado)

## Pendências / Próximos Passos
- Ambiente local com `vite`/`vitest` (`rolldown` WASI no Windows) apresenta erro de resolução de `vite.config.ts` ao rodar `vite build` / `vitest run`.
