# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 00:48 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Zero repetição de produtos entre indicações e prateleiras** em `src/routes/index.tsx`:
  - Criado `indicationProducts` e `dedupedSectionProducts` com controle global de IDs já exibidos (`shownIds`).
  - Quando uma categoria, marca ou busca está ativa, **Indicações de Bebidas para Você** nunca repete itens do resultado nem da prateleira seguinte (**Recomendados para Você**), e nenhuma prateleira abaixo repete qualquer produto já exibido na tela.

## Arquivos alterados nesta etapa
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
