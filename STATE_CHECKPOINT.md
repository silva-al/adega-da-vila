# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 00:24 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- Remoção do card/banner da marca (Spaten "DESDE 1397 NO SEU HAPPY HOUR") em `src/routes/index.tsx`.
- Adição do botão de lixeira (`Trash2`) em cada item da sacola para excluir o produto diretamente.
- Adição do botão **"Esvaziar carrinho"** no topo da sacola para limpar todos os itens de uma vez.
- Integração de busca por **CEP** via ViaCEP (`https://viacep.com.br/ws/{cep}/json/`) começando pelo campo CEP, preenchendo automaticamente rua, bairro e cidade/UF com campos de número e complemento, tanto no modal de localização do cabeçalho quanto na etapa "1. Dados para Entrega" do carrinho.

## Arquivos alterados nesta etapa
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
