# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-11 17:46 (-03:00)
- **Branch**: `main`

## Últimas Alterações Entregues
1. **Remoção do Módulo Backend/PostGIS**:
   - Removido o componente `src/components/BackendInspector.tsx`.
   - Removida a aba e importação `⚙️ Backend & PostGIS` de `src/routes/index.tsx`.
2. **Reformulação Mobile-First (Estilo App Nativo)**:
   - **App Bar Compacta**: Header limpo no topo focado em logo, trava `+18` e badge do carrinho.
   - **Seletor de Endereço Compacto**: Barra de entrega direta com tempo estimado visível no mobile.
   - **Hero Otimizado**: Compactado no mobile para que o cardápio apareça imediatamente ao abrir o app.
   - **Carrossel de Categorias**: Pills com rolagem horizontal (`overflow-x-auto scrollbar-none`) e busca em destaque para digitação rápida com o polegar.
   - **Cards de Produto Touch-Friendly**: Botões maiores (`h-9 w-9` e botão de adicionar em largura total no mobile) com feedback tátil (`active:scale-95`).
   - **Bottom Navigation Bar**: Barra fixa inferior no celular (`Cardápio`, `Entregador`, `Carrinho`).
   - **Checkout Bottom Sheet**: Gaveta do carrinho/pagamento sobe pela base da tela no celular (com indicador visual de drag handle) e mantém formato lateral no desktop.

## Arquivos Alterados
- `src/routes/index.tsx` (modificado)
- `src/styles.css` (modificado — adicionada utility `scrollbar-none`)
- `src/components/BackendInspector.tsx` (removido)
- `STATE_CHECKPOINT.md` (criado/atualizado)

## Pendências / Próximos Passos
- Diagnosticar e corrigir o ambiente local de dependências (`node_modules` / `zod` / `vite`) para rodar `npm run dev` no Windows.
