# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 00:30 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Persistência de tela ao atualizar + suporte ao botão/gesto Voltar do celular** em `src/routes/index.tsx`:
  - Sincronização de categoria, marca, busca, produto aberto, sacola, pedidos e modal de endereço com os parâmetros da URL (`history.pushState` / `replaceState`) e evento `popstate` (botão Voltar e gesto de arrastar para o lado no celular).
  - Persistência da sacola (`adega_cart_v1`) e endereço/CEP (`adega_address_v1`) em `localStorage`, além da posição de rolagem em `sessionStorage`.
- **Modal de detalhes do produto compacto e com Voltar/X fixo**:
  - Barra superior fixa (`sticky top-0`) com botão **Voltar** e botão **X** sempre visíveis.
  - Layout lado a lado compacto no celular (`w-24` para a imagem) para caber na tela sem precisar rolar para alcançar o botão de fechar ou as recomendações.

## Arquivos alterados nesta etapa
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
