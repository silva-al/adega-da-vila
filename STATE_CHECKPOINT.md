# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 01:21 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Seção e fluxo completo de Garrafas & Combos ("Brindar com os Amigos")** em `src/lib/store.ts` e `src/routes/index.tsx`:
  - Nova categoria **Brindar & Combos** e prateleira **Brindar com os Amigos • Garrafas & Combos** na página inicial.
  - Cardápio de **Whisky** e **Gin / Vodka** com preços exatos de **Só a Garrafa** e **Combo**:
    - **Whisky:** Old Parr (`R$ 149,99` | Combo `R$ 199,99`), Jack Daniel's (`R$ 150,00` | Combo `R$ 199,99`), Red Label (`R$ 100,00` | Combo `R$ 130,00`), White Horse (`R$ 80,00` | Combo `R$ 120,00`), Ballantine's (`R$ 80,00` | Combo `R$ 100,00`), Passport (`R$ 60,00`).
    - **Gin / Vodka:** Absolut (`R$ 120,00` | Combo `R$ 150,00`), Beefeater (`R$ 100,00` | Combo `R$ 139,99`), Gin Gordon's (`R$ 80,00` | Combo `R$ 119,99`), Gin Rocks (`R$ 40,00` | Combo de Rocks `R$ 60,00`), Gin Dobber (`R$ 30,00` | Combo `R$ 60,00`), Gin Eternit (`R$ 30,00` | Combo `R$ 50,00`).
  - Seletor interativo no modal do produto: alternar entre **Só a Garrafa** e **Combo (4x Red Bull + 4x Gelos Saborizados)** com escolha dos 4 sabores de gelo (**Gelo de Coco**, **Melancia**, **Tropical**, **Morango**) e atalhos rápidos (`4x Coco`, `4x Melancia`, `1 de cada`).
  - Integração completa dos combos na sacola (`adega_combo_cart_v1`), no botão **Esvaziar carrinho**, na exclusão individual (`Trash2`), no checkout e na mensagem do WhatsApp.

## Arquivos alterados nesta etapa
- `src/lib/store.ts`
- `src/routes/index.tsx`
- `public/products/*.jpg` (9 imagens dos destilados)
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Nenhuma pendência aberta para esta solicitação.
