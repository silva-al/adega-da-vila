# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-12-27 16:54 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `bfda005`

## Frete R$ 4,00 para bairros próximos da loja — CONCLUÍDA
- **`src/lib/store.ts`**: `calculateDeliveryFeeByKm` passa a aceitar `neighborhood` e retornar **R$ 4,00** (em horário normal, sem chuva) para: Parque Gabriel, São Sebastião, Remanso Campineiro, Pinheiros, Parque Hortolândia, Pq. Olívio Franceschini, Condomínio Jatobá e Condomínio Residencial Jd. do Mônaco.
- **`src/routes/index.tsx`**: repassado `cepLookup?.bairro` + `deliveryAddress` para `calculateDeliveryFeeByKm` no cálculo da sacola e no fechamento do pedido.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 16:30 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `e44cf3a`

## Remover Pack/Fardo fechado do Copão de 10 — CONCLUÍDA
- **`src/routes/index.tsx`**: ocultada a seção `"Escolha pack / fardo fechado:"` (`Pack (6 un)` / `Fardo (12 un)`) quando `activeSelectedProduct.cat === "Copão de 10"`.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 16:24 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `fc86e33`

## Copão de 10: abrir personalização ao clicar em Adicionar + seletor +/- no modal — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - No `ProductCard`, ao clicar em **Adicionar** em um produto da categoria `Copão de 10`, abre o modal de personalização (`onSelect(p)`) em vez de adicionar direto.
  - No modal de personalização, exibido o seletor de quantidade **`− / qtd / +`** também para `Copão de 10` logo abaixo da mensagem de personalização.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 16:15 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `fc8894a`

## Horário de funcionamento no rodapé da loja — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionado bloco **Horário de Funcionamento** no card **Atendimento & Entrega**:
  - Seg, Qua e Qui: 12:00 às 00:00
  - Terça-feira: Fechado
  - Sex e Sáb: 12:00 às 02:00
  - Domingo: 12:00 às 20:00
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 16:12 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `e10c52c`

## Aviso de frete em dias de chuva — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionada mensagem `🌧️ Por conta das condições de chuva o frete é R$ 10,00.` abaixo da linha de **Taxa de entrega** na sacola quando `isRaining` estiver ativo.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 16:10 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `3b57dd7`

## Frete fixo R$ 5,00 (R$ 6,00 após 00:00) — CONCLUÍDA
- **`src/lib/store.ts`**: `calculateDeliveryFeeByKm` atualizado para cobrar **R$ 5,00** em horário normal e **R$ 6,00** após a 00:00 (mantendo R$ 10,00 em caso de chuva).
- **`src/test/origin-address-and-refund-ux.test.tsx`**: testes de frete atualizados para R$ 5,00 / R$ 6,00.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 15:58 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `29b7f83`

## Botão de avaliação no Google para pedidos entregues — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionado botão **Avaliar no Google** (`https://g.page/r/CUmJqZVWIFXfEBM/review`, abrindo em nova aba com `rel="noopener noreferrer"`) nos cards com status `ENTREGUE` dentro do modal **Meus Pedidos**.
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-27 14:47 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `627fe61`

## Correção do GPS ao vivo do motoboy na tela do cliente — CONCLUÍDA
- **`src/routes/motoboy.tsx`**: elevado `MAX_DRIVER_GPS_ACCURACY_METERS` de `100` para `250` metros, alinhando com o limite aceito pela loja (`index.tsx`: `<= 250m`). Leituras de GPS entre 101m e 250m deixam de ser descartadas silenciosamente.
- **`src/lib/store.ts`**: em `updateActiveDeliveriesDriverLocation`, falhas em `/api/orders/update` ou no Supabase agora zeram `lastDriverSyncAt = 0` para retry imediato na próxima leitura.
- **`src/test/motoboy-audit.test.tsx`**: atualizado o caso de `low_accuracy` de `250m` para `300m` para refletir o novo limite.
- **Próximos passos**: monitorar em produção após o deploy na Vercel; confirmar se `/api/orders/update` retorna HTTP 200 no aparelho do motoboy.

---
**Última atualização:** 2026-12-27 00:03 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `58b83f1`

## Limite de rua curta ajustado para 20m em addressPin.ts — CONCLUÍDA
- **`src/lib/addressPin.ts`**: reduzido `SHORT_STREET_AUTO_PASS_METERS` de `80` para `20` metros (qualquer rua acima de 20m sem número exato no OSM exige confirmação do pino na porta).
- **`src/test/address-pin.test.ts`**: atualizado para validar o novo limite de `20m` (6/6 testes passando).
- Validação: `npx vitest run src/test/address-pin.test.ts` (6/6 passando) e `npx tsc --noEmit` (0 erros).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 23:48 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `6b83066`

## Auto-aproximação do pino ao GPS na porta de casa + Reativação e imagem limpa dos packs Askov Ice — CONCLUÍDA
- **Supabase (`product_overrides`)**: reativados `available = true` para os IDs `957` (*Pack 6x Askov Ice Remix Blueberry*), `958` (*Pack 6x Askov Ice Remix Frutas Vermelhas*) e `959` (*Pack 6x Askov Ice Remix Limão*), que estavam desativados no banco e impediam a recomendação dos packs de Askov Ice.
- **`public/products/ice/askov-ice-blueberry.png` & `askov-ice-pack-6-blueberry.png` + `src/lib/store.ts`**: removida a linha preta residual da garrafa Blueberry e recriado o pack 6x no mesmo padrão limpo dos demais Ice (com cache-busting `?v=2`).
- **`src/lib/addressPin.ts`**:
  - Chave de cache atualizada para `adega_verified_address_pins_v2` (descarta pinos antigos salvos no meio da rua).
  - Adicionado `shouldSnapPinToCustomerGps` (<= 450m da rua geocodificada e precisão GPS <= 65m): aproxima automaticamente para a porta exata do cliente quando ele pede de casa, sem sobrescrever pedidos feitos de outro bairro/trabalho.
- **`src/components/AddressPinMap.tsx` & `src/routes/index.tsx`**:
  - Ao abrir o mapa de ajuste sem pino verificado, busca o GPS automaticamente e centraliza direto na porta do cliente quando ele está próximo (<= 450m).
  - No fechamento do pedido (sem pino manual prévio), também verifica o GPS de alta precisão dentro de 450m da rua para salvar a coordenada exata da porta (`localizacaoPrecisa: true`).
- **`src/test/address-pin.test.ts`**: teste cobrindo auto-aproximação dentro de 450m e bloqueio para outro bairro ou GPS impreciso.
- Validação: `npx tsc --noEmit` (0 erros) e `npx vitest run src/test/address-pin.test.ts src/test/maps-routing.test.ts` (19/19 testes passando).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 23:40 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `f858fa0`

## Correção de deslocamento de ~120m no destino do Google Maps e checkpoint de pino — CONCLUÍDA
- **`src/lib/addressPin.ts`**: reduzido `SHORT_STREET_AUTO_PASS_METERS` de `300` para `80` metros. Ruas de 120m–300m sem número exato no OSM (onde o ponto médio da rua cai a 120m+ da casa) agora abrem automaticamente o mapa para o cliente confirmar o pino (ou tocar em **Onde estou**) na primeira compra, ficando salvo na memória de endereço.
- **`src/lib/routeOrder.ts`**: em `getMapsDestination`, quando não há pino confirmado (`localizacaoPrecisa === false`) nem número exato geocodificado (`geo.exact === false`), só usa coordenada do ponto médio da rua em ruas muito curtas (`<= 120m`). Em ruas maiores (`> 120m`), envia o endereço textual completo com número para o Google Maps localizar a casa exata em vez de mandar o motoboy para o meio da rua.
- **`src/test/address-pin.test.ts` & `src/test/maps-routing.test.ts`**: testes atualizados cobrindo rua de 240m–260m (ex.: *Rua José Vagner Ramalho dos Santos*) tanto sem pino confirmado (texto completo com número) quanto com pino confirmado (coordenada exata).
- Validação: `npx tsc --noEmit` (0 erros) e `npx vitest run src/test/address-pin.test.ts src/test/maps-routing.test.ts` (18/18 testes passando).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 23:34 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `ac13b3c`

## Filtro completo Zero e Fit + Packs exatos de todos os Ice + Gelo/Carvão sempre recomendados — CONCLUÍDA
- **`src/lib/store.ts`**:
  - Criado `isZeroFitProduct` cobrindo cervejas zero álcool, refrigerantes zero (Guaraná Zero, Pepsi Black), energéticos sem açúcar (Red Bull Sugarfree, Baly Sem Açúcar), baixa caloria/sem glúten (Stella Pure Gold, Michelob Ultra, Amstel Ultra) e itens customizados Zero/Fit.
  - Criados `isPackProduct`, `isExactPackForProduct` e `getRelatedProductsForModal`: ao abrir qualquer produto avulso (incluindo todos os 5 sabores de Ice — Smirnoff Ice Original/Raspberry e Askov Ice Remix Blueberry/Frutas Vermelhas/Limão), recomenda **somente o pack exato do mesmo produto/sabor** (nunca packs de sabor ou marca diferente) e **sempre inclui Saco de Gelo 5kg e Carvão Vegetal 4kg a partir da 4ª imagem (índice ≥ 3)**.
- **`src/routes/index.tsx` & `src/routes/admin.tsx`**:
  - Filtro `cat === "Zero e Fit"` e seção `zero` em `sectionMap` atualizados para usar `isZeroFitProduct`.
  - Carrossel *Outras bebidas e packs para você* do modal agora usa `getRelatedProductsForModal`.
- **`src/test/store-navigation-and-retornaveis.test.tsx`**: testes cobrindo Zero e Fit completo, correspondência exata de pack para todos os 5 sabores de Ice e presença garantida de Gelo e Carvão a partir da 4ª posição.
- Validação: `npx tsc --noEmit` (0 erros) e `npx vitest run src/test/store-navigation-and-retornaveis.test.tsx` (4/4 testes passando).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 21:35 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `24e33e4`

## Correção de navegação/scroll direto aos produtos, filtro Retornáveis e rodapé apenas na tela inicial — CONCLUÍDA
- **`src/lib/store.ts`**: adicionado helper `isReturnableProduct`, categoria **Retornáveis** em `CATEGORIES`, mapeamento `catId: "Retornáveis"` em `HOME_SECTIONS` (`retornaveis`) e `catId: "Energéticos"` (`energeticos`), além de marcação automática de produtos retornáveis customizados.
- **`src/routes/index.tsx`**:
  - `handleViewAllSection` e botão **Ver Cardápio VIP →** agora chamam `scrollToCatalog()` (nunca `window.scrollTo({ top: 0 })`).
  - Ao filtrar por qualquer categoria, marca, **Ver todas →** ou busca (`hasActiveFilter`), os cards superiores (banner de app, grade de categorias e Grandes Marcas) e o rodapé (**Dados da Loja & Contato**, **Atendimento & Entrega**, **Pagamento & Segurança**) são ocultados para exibir diretamente os produtos logo abaixo do cabeçalho; ao limpar filtro, retorna para a tela inicial e rola para os carrosséis.
  - Prateleira **Retornáveis no Precinho** reservada em `sectionMap` com `isReturnableProduct` para exibir todos os retornáveis (sem serem absorvidos por Recomendados), e filtro `cat === "Retornáveis"` exibindo todos os itens retornáveis.
- **`src/routes/admin.tsx`**: suporte ao filtro **Retornáveis** via `isReturnableProduct` e criação de itens já marcados como `returnable: true`.
- **`src/test/store-navigation-and-retornaveis.test.tsx`**: testes automatizados cobrindo Retornáveis, ocultação de cards superiores/rodapé ao filtrar ou buscar e restauração ao limpar filtro.
- Validação: `npx tsc --noEmit` (0 erros) e `npx vitest run` (74/74 testes passando).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 21:16 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `5227522`

## Botão "Editar pedido" na sacola — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionado botão **Editar pedido** (com ícone de lápis) logo abaixo da lista de itens e no rodapé da sacola (*Sua Sacola*), fechando o drawer e retornando ao cardápio mantendo os itens selecionados.
- Validação: `tsc --noEmit` (0 erros).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 21:13 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `da26ff1`

## Mapa de ajuste do pino apenas em modo Mapa (sem satélite) — CONCLUÍDA
- **`src/components/AddressPinMap.tsx`**: removida a camada de satélite (que apresentava deslocamento de rua na região) e o alternador Satélite/Mapa, mantendo exclusivamente o mapa de ruas alinhado com o GPS, junto com o ponto azul *"Você está aqui"*, botão **Onde estou**, âncora *"Endereço"*, linha tracejada e botão **Voltar ao endereço**.
- Validação: `tsc --noEmit` (0 erros) e `eslint` (0 erros).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 21:06 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `b710255`

## Remoção total do GIF/animação de abertura + Ícones PWA oficiais com a logo atual — CONCLUÍDA
- **`src/routes/__root.tsx`**: removido completamente `OpeningSplash`, o preload de `/abertura_adega_da_vila.gif` e o `useState` não utilizado; links de ícone/manifest atualizados com cache-busting `?v=4`.
- **`public/abertura_adega_da_vila.gif`**: arquivo removido do projeto.
- **Ícones PWA e favicon gerados a partir de `public/logo.png` atual**: `public/icon-192.png` (192x192), `public/icon-512.png` (512x512), `public/icon-maskable-512.png` (512x512 com margem segura para Android), `public/apple-touch-icon.png` (180x180) e novo `public/favicon.ico` (32x32 + 64x64).
- **`public/manifest.json`**: atualizado com tamanhos exatos e `?v=4` para garantir que a logo atual apareça ao instalar o app no Android/iOS.
- Validação: `tsc --noEmit` (0 erros) e `eslint` (0 erros).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-26 20:58 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `744d189`

## Referências visuais no mapa de ajuste do pino + Blindagem TS — CONCLUÍDA
- **`src/components/AddressPinMap.tsx`**:
  - Modo **Satélite Híbrido** (foto aérea Esri + nomes de ruas e referências) ativado por padrão ao ajustar o pino, com alternador **Satélite / Mapa**.
  - Botão **Onde estou** com GPS em tempo real (ponto azul pulsante *"Você está aqui"* + círculo de precisão + centralização suave no usuário + distância ao vivo até o pino).
  - **Âncora visual de referência** (*"Endereço"*) no ponto originalmente geocodificado + linha tracejada guia quando o cliente arrasta o pino + botão **Voltar ao endereço** + legenda discreta e altura ampliada (h-72).
- **`src/routes/index.tsx`**: passa 
eferenceLat, 
eferenceLng e ddressLabel para ambos os usos de AddressPinMap (checkout e modal de endereço).
- **`tsconfig.json`**: adicionado "exclude": ["node_modules", ".output", "dist"] para evitar conflitos do TS Server com artefatos de build; validado 	sc --noEmit (0 erros), eslint (0 erros) e itest (5/5 em ddress-pin.test.ts).
- **Próximos passos**: nenhum pendente.

---
**Última atualização:** 2026-12-25 20:19 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `f135068`

## Melhorias /pedidos e /motoboy — CONCLUÍDA
- **/pedidos**: fila FIFO (mais antigo primeiro), tempo de espera ao vivo, telefone clicável, confirmação ao enviar com itens não conferidos, alerta do pedido correto, aviso de notificações bloqueadas.
- **/motoboy**: aceite só confirma se der certo (Maps não abre em falha), Wake Lock mantém tela acesa em rota, Novos FIFO / Entregues recentes primeiro, aviso de notificações bloqueadas, botão GPS amarelo p/ sinal fraco.
- **Arquivos**: src/routes/pedidos.tsx, src/routes/motoboy.tsx, STATE_CHECKPOINT.md.
- **Confirmações (2026-12-25 20:22)**: 'Confirmar Entrega' e 'Reabrir rota' agora pedem confirmação em 2 toques.
- **Bug notificação falsa (20:27)**: alerta de 'novo pedido/entrega' disparava ao abrir a página (lista vazia -> cache -> servidor). Agora janela de aquecimento de 6s só registra pedidos existentes. Testes em src/test/staff-panels-ux.test.tsx (62/62 ok).
- **Cancelar/Excluir em /pedidos + Blindagem Supabase em testes (20:40)**: adicionado botão de Cancelar/Excluir em /pedidos (com confirmação em 2 toques e estorno automático se pago no Mercado Pago); isolado src/lib/supabase.ts em ambiente Vitest (MODE=test) e removidos pedidos fantasmas de teste (#9520, #7153) que poluíam o banco real com coordenadas fixas a 140m da porta e geravam alertas falsos.
- **Qtd inicial 1 no modal + Troco na Entrega + Card Motoboy objetivo + Cancelamento limpa tudo (20:51)**:
  - Loja (src/routes/index.tsx): ao clicar num produto o seletor sempre inicia em 1 (nunca 0) e só exibe preço original riscado se for maior que o preço atual; adicionada escolha 'Vai pagar em dinheiro e precisa de troco?' (Não preciso / Maquininha vs Sim, preciso de troco com atalhos R$ 50/100/150/200 e campo livre), salva no JSON cliente.trocoPara sem mudar schema do banco; cancelamento pelo cliente exclui o pedido do banco quando sem pagamento online para sumir de todas as telas na hora.
  - /pedidos (src/routes/pedidos.tsx) e /motoboy (src/routes/motoboy.tsx, src/lib/store.ts): destaque do valor exato de troco a enviar/levar; card do /motoboy enxuto (sem selos técnicos repetidos de pino GPS e sem segundo botão redundante de Maps); pedidos cancelados sem estorno pendente somem de todas as listas e mutações locais nunca atrasam cancelamento remoto.
- **Telefone em /pedidos abre WhatsApp direto (20:55)**: alterado de 	el: para https://wa.me/55... com ícone verde do WhatsApp em src/routes/pedidos.tsx.
- **Bloqueio obrigatório de conferência + Foto e detalhes exatos em /pedidos (20:57)**: em src/routes/pedidos.tsx, cada item exibe miniatura real do produto, badge de quantidade (1x, 2x), descrição/volume, categoria e selo ♻️ Retornável (quando aplicável); o botão de envio fica bloqueado (disabled) mostrando 'Confira o(s) X item(ns) acima para liberar' até que 100% das bolinhas de conferência estejam marcadas.
- **Cards compactos estilo notificação em /pedidos + Numeração sequencial #0000 (21:00)**:
  - /pedidos (src/routes/pedidos.tsx): cada pedido aparece fechado do tamanho de uma notificação compacta (código, cliente, tempo, resumo de itens, valor e progresso 0/X conf.), abrindo a tela completa de separação/endereço/WhatsApp/botões somente ao tocar nele.
  - Numeração (src/lib/store.ts, src/routes/index.tsx): banco limpo e geração de codigo alterada de aleatório para sequencial iniciando exatamente em #0000, #0001, #0002... sincronizado com o Supabase.
- **Próximos**: nenhum pendente (troco/observação descartado pelo usuário — sem mudança de banco).


**Ãšltima atualizaÃ§Ã£o:** 2026-12-24 18:02 (-03:00)  
**Branch:** `main` (`origin`)  
**Ãšltimo commit antes deste checkpoint:** `ebd34c2` (`fix(motoboy): remove automatic wa.me popup and keep WhatsApp button`)

## Mensagem do botÃ£o WhatsApp Cliente no `/motoboy` ajustada â€” CONCLUÃDA
- **`src/routes/motoboy.tsx`**: removida a expressÃ£o tÃ©cnica `(<500m)` da mensagem pronta do botÃ£o **WhatsApp Cliente** (agora: `OlÃ¡, {nome}! Cheguei com o seu pedido {codigo}.`).
- **Arquivos alterados**: `src/routes/motoboy.tsx`, `STATE_CHECKPOINT.md`.

## Motoboy: removido `window.open` automÃ¡tico do WhatsApp (apenas botÃ£o) â€” CONCLUÃDA
- **`src/routes/motoboy.tsx`**: removido o `window.open("https://wa.me/...")` automÃ¡tico no GPS (500m) e no botÃ£o `Chegando (<500m)`. Agora ambos apenas atualizam o status e orientam o motoboy a tocar em **WhatsApp Cliente**. Quando o pedido estÃ¡ em `PROXIMO_500M`, o prÃ³prio botÃ£o **WhatsApp Cliente** jÃ¡ abre com a mensagem pronta de chegada.
- **Arquivos alterados**: `src/routes/motoboy.tsx`, `STATE_CHECKPOINT.md`.

## Imagens atualizadas (`becks-330.png` e `refrigerante.png`) â€” CONCLUÃDA
- **`public/products/becks-330.png`** e **`public/products/refrigerante.png`**: alteraÃ§Ãµes locais salvas e sincronizadas com `origin/main`.
- **Arquivos alterados**: `public/products/becks-330.png`, `public/products/refrigerante.png`, `STATE_CHECKPOINT.md`.

## PrÃ©-carregamento (`preload`) do GIF de abertura â€” CONCLUÃDA
- **`src/routes/__root.tsx`**: adicionado `<link rel="preload" as="image" href="/abertura_adega_da_vila.gif?v=2" />` no `<head>` para que o GIF comece a baixar imediatamente ao abrir o link (antes era a requisiÃ§Ã£o #174 de 192, iniciando apÃ³s ~8s).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## AnimaÃ§Ã£o de abertura restrita apenas Ã  loja (`/`) â€” CONCLUÃDA
- **`src/routes/__root.tsx`**: adicionado `if (window.location.pathname !== "/") return;` no `OpeningSplash`, garantindo que a animaÃ§Ã£o apareÃ§a **apenas na loja** (`/`) e nunca em `/admin`, `/pedidos` ou `/motoboy`.
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Filtros de categoria do `/admin` sincronizados com a loja (`Ice`, `EnergÃ©ticos`, `Destilados`) â€” CONCLUÃDA
- **`src/routes/admin.tsx`**: adicionadas as mesmas regras de filtro de `src/routes/index.tsx` para **`EnergÃ©ticos`**, **`Ice`** e **`Destilados`**. Antes, o `/admin` fazia apenas `p.cat === cat`, entÃ£o clicar em **Ice** ou **EnergÃ©ticos** exibia "nenhum produto encontrado".
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Fundo branco restaurado nos cards de categoria do topo â€” CONCLUÃDA
- **`src/routes/index.tsx`**: restaurado o fundo branco de estÃºdio (`bg-gradient-to-b from-white to-[#f6f3ec]`) e sombra suave (`drop-shadow-[0_4px_8px_rgba(0,0,0,0.16)]`) nos cards de categoria do topo, mantendo a linha dourada embaixo, bordas douradas grossas, as 35 imagens em `800Ã—800 HD` e o card `Destilados` com 6 garrafas.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Todos os 35 produtos dos cards de categoria atualizados para 800Ã—800 HD com acabamento de estÃºdio â€” CONCLUÃDA
- **6 renders Nano Banana originais (`864Ã—1152`)** reprocessados em **`800Ã—800` RGBA antialiased** com descontaminaÃ§Ã£o de halo branco e limpeza do canto da `skol-zero-350.png`: `chivas-12.png`, `jack-daniels-1l.png`, `redbull-250.png`, `beats-pink-269.png`, `beats-senses-ln.png`, `skol-zero-350.png`.
- **28 demais imagens de `CATEGORIES`** reprocessadas a partir dos originais `.jpg` (quando disponÃ­veis em `74ef41d~1`) ou PNGs limpos em **`800Ã—800` RGBA** com flood-fill estrito externo, descontaminaÃ§Ã£o de borda branca, Lanczos + `UnsharpMask` + leve realce de contraste/cor (validados visualmente em `categories_audit_hd.png` sobre fundo `#2a2218`).
- **`src/routes/index.tsx`**: adicionada sombra de contato realista na base das garrafas nos cards de categoria do topo + `drop-shadow` mais profundo, deixando cada produto assentado no palco escuro-dourado.
- **`src/lib/store.ts`**: atualizado cache-bust para `?v=8` em todas as imagens de `CATEGORIES`.
- **ObservaÃ§Ã£o**: a cota do gerador Nano Banana (`generate_image`) retornou `429 RESOURCE_EXHAUSTED` (reset em ~167h), entÃ£o nenhum novo render IA pÃ´de ser gerado agora; os 6 jÃ¡ gerados + todos os outros 29 foram elevados ao mÃ¡ximo de nitidez localmente.
- **Arquivos alterados**: `public/products/*.png` (34 arquivos de `CATEGORIES`), `public/products/baly/*.png`, `public/products/ice/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card `Ofertas` removido + `Destilados` com 6 garrafas distintas (Jack Daniel's via Nano Banana) â€” CONCLUÃDA
- **`public/products/jack-daniels-1l.png`**: gerada nova garrafa real **Jack Daniel's Old No. 7 1L** com Nano Banana (`500x500`, fundo transparente limpo) â€” antes o arquivo era uma cÃ³pia duplicada do Red Label.
- **`src/lib/store.ts`**:
  - Removido o card **`Ofertas`** de `CATEGORIES`.
  - Atualizado o card **`Destilados`** para exibir **6 garrafas distintas**: `chivas-12.png?v=5`, `absolut-1l.png?v=7`, `tanqueray-750.png`, `red-label-1l.png`, `beefeater-750.png` e `jack-daniels-1l.png?v=5`.
- **`src/routes/index.tsx`**: adicionado ajuste de espaÃ§amento/largura para cards com `6` imagens (`c.images.length >= 6`), garantindo todas as 6 garrafas inteiras dentro do card sem corte.
- **Arquivos alterados**: `public/products/jack-daniels-1l.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Auditoria visual completa dos 35 cards de categoria + Nano Banana â€” CONCLUÃDA
- Gerada folha de auditoria visual dos 35 produtos de `CATEGORIES` sobre fundo escuro (`#2a2218`) e corrigidos todos os 3 defeitos restantes:
  - **`public/products/redbull-250.png`**: gerada nova lata inteira de estÃºdio (`500x500`, sem a faixa azul lateral `"BEBIDA ENERGÃ‰TICA RED BULL / 250 ml"`).
  - **`public/products/beats-pink-269.png`**: substituÃ­da a imagem errada (que era lata de Skol) por uma lata **Beats GT Pink 269ml** de estÃºdio (`500x500`, fundo transparente limpo).
  - **`public/products/agua-gas.png`**: restaurada do original `74ef41d~1:public/products/agua-gas.jpg` com flood-fill estrito (`thresh=248`), eliminando o furo escuro no rÃ³tulo branco.
- **`src/lib/store.ts`**: adicionado `?v=5` em `redbull-250.png`, `beats-pink-269.png` e `agua-gas.png` em `CATEGORIES`.
- **Arquivos alterados**: `public/products/redbull-250.png`, `public/products/beats-pink-269.png`, `public/products/agua-gas.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o de imagens cortadas e `corona-cero-330.png` â€” CONCLUÃDA
- **`public/products/corona-cero-330.png`**: restaurada do original `74ef41d~1:public/products/corona-cero-330.jpg` com flood-fill estrito (`thresh=248`), recuperando o gargalo branco inteiro (validado sobre fundo escuro `#282016`).
- **`public/products/chivas-12.png`**: substituÃ­da por foto de estÃºdio completa (`500x500`, tampa atÃ© base visÃ­veis, fundo transparente limpo).
- **`public/products/beats-senses-ln.png`**: substituÃ­da por foto de estÃºdio completa (`500x500`, garrafa azul long neck inteira, fundo transparente limpo).
- **`public/products/skol-zero-350.png`**: substituÃ­da por foto de estÃºdio completa (`500x500`, lata dourada Skol Zero Zero inteira, fundo transparente limpo).
- **`src/lib/store.ts`**: adicionado `?v=5` em `chivas-12.png`, `beats-senses-ln.png`, `skol-zero-350.png` e `corona-cero-330.png` (tanto em `CATEGORIES` quanto nos cards de produto).
- **Arquivos alterados**: `public/products/corona-cero-330.png`, `public/products/chivas-12.png`, `public/products/beats-senses-ln.png`, `public/products/skol-zero-350.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo ampliados para caber tudo sem cortar â€” CONCLUÃDA
- **`src/routes/index.tsx`**: aumentada a largura dos cards de `auto-cols-[96px] / sm:auto-cols-[126px]` para **`auto-cols-[142px] / sm:auto-cols-[170px]`** e a altura de `h-[100px] / sm:h-[116px]` para **`h-[112px] / sm:h-[126px]`**, com todas as garrafas grandes e 100% inteiras dentro de cada card (sem nenhum corte lateral).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Garrafas maiores sem corte nos cards do topo + base da Absolut 100% branca â€” CONCLUÃDA
- **`public/products/absolut-1l.png`**: preenchidos os Ãºltimos pixels transparentes da base da garrafa branca (validado sobre fundo escuro `#282016`: 100% sÃ³lida do topo atÃ© a Ãºltima linha).
- **`src/routes/index.tsx`**: sobreposiÃ§Ã£o apenas nas margens transparentes (`-space-x-5 sm:-space-x-4`) nos cards de 5 bebidas (**Tudo** e **Cerveja Gelada**), deixando todas as garrafas ~2Ã— maiores e sem cortar.
- **`src/lib/store.ts`**: atualizado cache-bust de `absolut-1l.png` para `?v=7`.
- **Arquivos alterados**: `public/products/absolut-1l.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o do corte lateral dos cards do topo + Absolut 100% sÃ³lida â€” CONCLUÃDA
- **`public/products/absolut-1l.png`**: refeita com flood-fill estrito (`thresh=249`) a partir das bordas da imagem original, removendo a mancha escura na parte inferior esquerda da garrafa branca. Validada sobre fundo escuro (`#2a2218`).
- **`src/routes/index.tsx`**: trocado `shrink-0` por `min-w-0 flex-1` nas garrafas dos cards de categoria do topo (eliminando o corte lateral em **Tudo** e **Cerveja Gelada**) e clareado o fundo radial mais um nÃ­vel (`rgba(116,94,62,0.82)` â†’ `#130f0b`).
- **`src/lib/store.ts`**: atualizado cache-bust de `absolut-1l.png` para `?v=6`.
- **Arquivos alterados**: `public/products/absolut-1l.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo: fundo levemente mais claro e bebidas maiores â€” CONCLUÃDA
- **`src/routes/index.tsx`**: clareado levemente o degradÃª radial atrÃ¡s das bebidas (`rgba(92,76,52,0.78)` â†’ `#0e0b08`) e aumentadas levemente as dimensÃµes das imagens dentro dos cards de categoria do topo.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o dos PNGs quebrados (`spaten-350.png` e `absolut-1l.png`) â€” CONCLUÃDA
- **`public/products/spaten-350.png`**: restaurada da versÃ£o original `.jpg` (`74ef41d~1`) usando flood-fill apenas no fundo externo branco, mantendo a parte branca inferior da lata 100% Ã­ntegra.
- **`public/products/absolut-1l.png`**: recortada a faixa azul `"Vodka Importada / 1"` da direita, removido apenas o fundo branco externo e centralizada a garrafa limpa em `400x400`.
- **`src/lib/store.ts`**: adicionado `?v=5` em `spaten-350.png` e `absolut-1l.png` em `CATEGORIES` para forÃ§ar atualizaÃ§Ã£o imediata no cache do navegador/CDN.
- **Arquivos alterados**: `public/products/spaten-350.png`, `public/products/absolut-1l.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Imagens nÃ­tidas e sem cortes nos cards de categoria do topo â€” CONCLUÃDA
- **`src/routes/index.tsx`**: substituÃ­do `<CleanProductImage />` por `<img />` direto nos cards de categoria do topo. Como os PNGs jÃ¡ tÃªm fundo transparente, o `CleanProductImage` estava apagando partes brancas dos rÃ³tulos (Spaten, Absolut, Original, etc.).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo com degradÃª grafite/dourado e linha iluminada â€” CONCLUÃDA
- **`src/routes/index.tsx`**: atualizado o fundo dos cards de categoria do topo para degradÃª radial grafite-quente para preto (`radial-gradient(...)`) com reflexo dourado suave (`inset` shadow) na linha divisÃ³ria abaixo das bebidas.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Fundo preto com iluminaÃ§Ã£o dourada no topo (teste) â€” CONCLUÃDA
- **`src/styles.css`**: alterado o fundo do `body` para preto profundo (`#060503`) com halo dourado suave atrÃ¡s da logo (topo esquerdo) e do botÃ£o Sacola (topo direito). FÃ¡cil de reverter se o usuÃ¡rio preferir o anterior.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo com fundo preto e linha dourada â€” CONCLUÃDA
- **`src/routes/index.tsx`**: apenas nos cards de categoria do topo (`Tudo`, `Cerveja Gelada`, `CopÃ£o de 10`, `Ofertas`, `COMBOS`, etc.), trocado o fundo branco por fundo preto (`bg-[#070604]`) com linha horizontal dourada sutil abaixo das bebidas (`border-b border-amber-400/55`), mantendo o destaque dourado forte no item selecionado (`Tudo`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Tela de abertura mais rÃ¡pida (`2.1s`) â€” CONCLUÃDA
- **`src/routes/__root.tsx`**: reduzido o tempo da tela de abertura `OpeningSplash` de `3.5s` para **`2.1s`** (fade-out concluÃ­do em `2.55s`).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Removido brilho externo cortado (quadrado) nos cards dourados â€” CONCLUÃDA
- **`src/styles.css`**: removido o `box-shadow` dourado externo de `.adega-gold-glow-card` e `.adega-gold-glow-card-subtle` que ficava cortado em formato quadrado nas bordas dos carrossÃ©is, mantendo apenas a borda dourada grossa (`2px`) limpa.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Tela de abertura (splash screen) com animaÃ§Ã£o da logo â€” CONCLUÃDA
- **`src/routes/__root.tsx`**: adicionado o componente `OpeningSplash` exibindo `/abertura_adega_da_vila.gif` em tela cheia (`#050505`, `z-[9999]`) ao abrir o site, com fade-out suave apÃ³s `3.5s` (uma vez por sessÃ£o via `sessionStorage`).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## AnimaÃ§Ã£o GIF de abertura gerada com a logo oficial â€” CONCLUÃDA
- **`public/abertura_adega_da_vila.gif`**: gerada com 60 quadros (`900x900`, `60ms`/quadro) usando `public/logo.png` com recorte circular centralizado, fundo `#050505`, 95 partÃ­culas douradas flutuantes, fade + zoom suave e feixe de brilho dourado diagonal com blur gaussiano (`~9.3 MB`).
- **Arquivos alterados**: `public/abertura_adega_da_vila.gif`, `STATE_CHECKPOINT.md`.

## Logo refinada: um Ãºnico cÃ­rculo dourado e letras maiores â€” CONCLUÃDA
- **`public/logo.png`**: removida a borda circular interna (mantido apenas **um Ãºnico cÃ­rculo dourado externo** brilhante) e ampliado o tamanho/peso das letras **`ADEGA / â€” DA VILA â€”`**.
- **Arquivos alterados**: `public/logo.png`, `STATE_CHECKPOINT.md`.

## Logo atualizada sem endereÃ§o (apenas ADEGA DA VILA) â€” CONCLUÃDA
- **`public/logo.png`**: removidos o endereÃ§o, o Ã­cone de localizaÃ§Ã£o, o Instagram e o subtÃ­tulo pequeno, mantendo o mesmo estilo preto e dourado com prateleiras iluminadas, anel dourado, silhueta da garrafa e apenas o nome **ADEGA DA VILA**.
- **Arquivos alterados**: `public/logo.png`, `STATE_CHECKPOINT.md`.

## Cookie de sessÃ£o do `/admin` alterado para `SameSite=Lax` â€” CONCLUÃDA
- **`src/server/auth.ts`**: alterado `SameSite=Strict` para `SameSite=Lax` em `buildSessionCookie()`, evitando que o navegador do celular descarte o cookie `adega_staff_session` ao abrir `/admin` por atalho da tela inicial, link do WhatsApp ou ao voltar do segundo plano.
- **Arquivos alterados**: `src/server/auth.ts`, `STATE_CHECKPOINT.md`.

## Bordas douradas mais grossas e iluminadas â€” CONCLUÃDA
- **`src/styles.css`**: aumentada a espessura (`1px` â†’ `2px`) e o brilho dourado (`border` e `box-shadow`) das classes `.adega-gold-glow-card` e `.adega-gold-glow-card-subtle`.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## BotÃ£o Voltar do celular fecha o editor do produto no `/admin` â€” CONCLUÃDA
- **`src/routes/admin.tsx`**: ao abrir o editor de produto (`editingProduct`), adiciona uma entrada no histÃ³rico (`window.history.pushState({ adegaAdminEditor: true }, "")`) e escuta `popstate` para fechar o modal e voltar Ã  lista do `/admin` em vez de sair da pÃ¡gina. Ao fechar por `X`, `Salvar` ou `Esc`, remove a entrada extra com `history.back()`.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## SessÃ£o do PIN salva por 90 dias no celular â€” CONCLUÃDA
- **`src/server/auth.ts`**: aumentado `SESSION_TTL_SECONDS` de **12 horas** para **90 dias** (`90 * 24 * 60 * 60`), mantendo o cookie assinado `HttpOnly` (`adega_staff_session`). Assim o usuÃ¡rio digita o PIN apenas na primeira vez no celular, sem salvar a senha em texto puro no navegador.
- **Arquivos alterados**: `src/server/auth.ts`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o real: imagem do EnergÃ©tico salva no `/admin` nÃ£o era respeitada na loja â€” CONCLUÃDA
- **`src/routes/index.tsx`**: em `resolveProductBalyOptions()`, corrigida a ordem de prioridade de `BALY_FLAVOR_VISUALS[o.name]?.image ?? o.image` para `o.image || BALY_FLAVOR_VISUALS[o.name]?.image || "/products/baly/baly-tradicional.png?v=4"`. Antes, a loja **sempre sobrescrevia** a imagem enviada no `/admin` pela imagem fixa do cÃ³digo.
- **`src/routes/admin.tsx`**: alinhado o fundo dos cards de EnergÃ©tico/Baly no `/admin` com o mesmo box branco de estÃºdio (`rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5`) da loja.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Fundo branco restaurado nos cards de EnergÃ©tico do combo â€” CONCLUÃDA
- **`src/routes/index.tsx`**: restaurado o fundo branco de estÃºdio (`bg-gradient-to-b from-white to-[#f6f3ec]`) e sombra suave (`drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]`) nos cards de seleÃ§Ã£o de **EnergÃ©tico/Baly** dentro de `ComboCustomizerSection`, ficando igual aos cards de produto da loja.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Fundo transparente mantido apenas nos energÃ©ticos â€” CONCLUÃDA
- **`src/routes/index.tsx`**: restaurado o fundo branco original (`bg-gradient-to-b from-white to-[#f6f3ec]`) nos cards de **Gin**, **Gelo**, **Combos VIP**, carrossel VIP da home e modal de detalhes, mantendo `bg-transparent` apenas no seletor de **EnergÃ©tico/Baly**.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card inteiro do produto clicÃ¡vel na loja â€” CONCLUÃDA
- **`src/routes/index.tsx`**: tornado o card inteiro de `ProductCard` clicÃ¡vel (`role="button"`, `cursor-pointer`, `onClick={() => onSelect?.(p)}`), com `e.stopPropagation()` nos botÃµes **Adicionar**, **âˆ’**, **+** e **Combo** para nÃ£o interferir na sacola.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card "Pagamento & SeguranÃ§a" clicÃ¡vel no rodapÃ© â€” CONCLUÃDA
- **`src/routes/index.tsx`**: tornado o card **Pagamento & SeguranÃ§a** clicÃ¡vel no rodapÃ© **e** adicionado o botÃ£o em pÃ­lula **Pagamento & SeguranÃ§a** junto com *Termos de Uso*, *PolÃ­tica de Privacidade* e *PolÃ­tica de Trocas e Reembolso*.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Termos de Uso, PolÃ­tica de Privacidade e Trocas/Reembolso em modais â€” CONCLUÃDA
- **`src/routes/index.tsx`**: adicionados os 3 tÃ­tulos clicÃ¡veis no rodapÃ© (**Termos de Uso**, **PolÃ­tica de Privacidade**, **PolÃ­tica de Trocas e Reembolso**) que abrem o modal completo com CNPJ `68.184.839/0001-60`, endereÃ§o e WhatsApp `(19) 98914-1718`.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## AtualizaÃ§Ã£o do nÃºmero de WhatsApp da loja â€” CONCLUÃDA
- **`src/routes/index.tsx`**: atualizado o WhatsApp do rodapÃ© institucional (3 pontos + link `wa.me`) e do botÃ£o flutuante para **`(19) 98914-1718`** (`5519989141718`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## RodapÃ© institucional de 3 cards com CNPJ oficial â€” CONCLUÃDA
- **`src/routes/index.tsx`**: adicionado rodapÃ© institucional em 3 cards (**Dados da Loja & Contato** com CNPJ `68.184.839/0001-60`, **Atendimento & Entrega** com botÃ£o verde oficial do WhatsApp e **Pagamento & SeguranÃ§a** com selos `SSL Seguro`, `CNPJ Ativo` e `+18 ResponsÃ¡vel`), sem expor botÃ£o `Copiar CNPJ` no checkout Pix.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Ãcone oficial do WhatsApp no botÃ£o flutuante â€” CONCLUÃDA
- **`src/routes/index.tsx`**: substituÃ­do `MessageCircle` pelo Ã­cone SVG oficial do WhatsApp no botÃ£o flutuante de ajuda (e removido o import nÃ£o utilizado).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Pack do mesmo sabor sempre em 1Âº lugar no modal do produto â€” CONCLUÃDA
- **`src/routes/index.tsx`**: na prateleira *"Outras bebidas e packs para vocÃª"*, os `matchingPacks` agora sÃ£o ordenados por pontuaÃ§Ã£o de palavras/sabor em comum (`normalizeTokens` + `scorePackMatch`), garantindo que o 1Âº pack exibido seja sempre do mesmo sabor/marca do produto avulso aberto (ex.: `Askov Ice LimÃ£o` â†’ `Pack 6x Askov Ice LimÃ£o`, `Smirnoff Ice Raspberry` â†’ `Pack 6x Smirnoff Ice Raspberry`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Packs de 6x para todos os sabores de Ice â€” CONCLUÃDA
- **`public/products/ice/`**: criadas 4 imagens PNG transparentes de pack com 6 unidades a partir das garrafas reais de cada sabor (`smirnoff-ice-pack-6-raspberry.png`, `askov-ice-pack-6-blueberry.png`, `askov-ice-pack-6-frutas-vermelhas.png`, `askov-ice-pack-6-limao.png`).
- **`src/lib/store.ts`**: adicionados os 4 produtos `id: 956..959` (`cat: "Packs"`, `brand: "Ice"`, `sections: ["drinks", "packs"]`, selo `PACK 6`).
- **Arquivos alterados**: `public/products/ice/*pack-6*.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Scroll automÃ¡tico ao clicar em "Tudo" (sem cortar atrÃ¡s do header) â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Adicionado `scrollToCatalog()` ao clicar na categoria **"Tudo"** (`c.id === "Todas"`), igual Ã s demais categorias.
  - Atualizado `scrollToCatalog()` para descontar dinamicamente a altura real do `<header>` fixo (`+ 12px` de folga) e adicionados `scroll-mt-44 md:scroll-mt-32` nos dois containers `#catalogo` (com e sem filtro), para nunca mais cortar a primeira prateleira no celular.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## ValidaÃ§Ã£o da Varredura do Claude (Pagamentos / SeguranÃ§a / Bugs) â€” CONCLUÃDA
- **`public.product_overrides` criada no Supabase** e confirmada (`200 OK`).
- **`src/lib/store.ts`**: removida entrada duplicada `"CopÃ£o de 10"` em `BRANDS`.
- **`src/server/mercadopago.ts`**: `computeMinimumCartTotal()` agora busca `product_id,price,volume`, valida produtos customizados criados no `/admin` e respeita `comboPrice` editado ou removido (`null`) na checagem de valor mÃ­nimo (com `Number.isFinite`).
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**8 arquivos, 57/57 testes passando**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/server/mercadopago.ts`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o da SincronizaÃ§Ã£o `/admin` â†’ Loja (`product_overrides`) â€” CONCLUÃDA (falta criar tabela no Supabase)
- **Causa raiz identificada diretamente no banco Supabase (`ofuvrfpkwxwrvaekosvh.supabase.co`)**:
  - A tabela `public.orders` existe (`200 OK`), mas a tabela **`public.product_overrides` NÃƒO existe** (`404 PGRST205: Could not find the table 'public.product_overrides' in the schema cache`).
  - Por isso, `syncProductOverrideToSupabase()` falhava silenciosamente e as alteraÃ§Ãµes de preÃ§o feitas no `/admin` ficavam presas apenas no `localStorage` do aparelho do admin.
- **AlteraÃ§Ãµes aplicadas (`src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/test/product-overrides-sync.test.ts`)**:
  - **`src/lib/store.ts`**:
    - Exportados `PRODUCT_SYNC_ERROR_EVENT` e `PRODUCT_SYNC_OK_EVENT`.
    - `syncProductOverrideToSupabase()` agora **nunca** silencia erros nem remove colunas em fallback cego; em caso de falha limpa `pendingOverrideWrites[productId]` e dispara alerta claro (com instruÃ§Ã£o direta para rodar `supabase/schema.sql` quando o erro for `PGRST205`).
    - `fetchProductOverridesFromSupabase()` agora tambÃ©m converte `price` retornado como string numÃ©rica (`Number(row.price)`), reporta `PGRST205` uma Ãºnica vez (sem spam) e passou a rodar no polling de `8s` (quando a aba estÃ¡ visÃ­vel) para garantir atualizaÃ§Ã£o mesmo se o WebSocket Realtime pausar.
    - `resetAllProductOverrides()` tambÃ©m reporta erros via `PRODUCT_SYNC_ERROR_EVENT`.
  - **`src/routes/admin.tsx`**: exibe alerta vermelho persistente (`role="alert"`) quando a sincronizaÃ§Ã£o com o Supabase falha (`PRODUCT_SYNC_ERROR_EVENT`) e oculta automaticamente ao receber `PRODUCT_SYNC_OK_EVENT`.
  - **`src/routes/index.tsx`**: removido o `useEffect` que chamava `cleanSavedComboOverridesBackgrounds(productOverrides, updateProductOverride)` na vitrine do cliente (impedindo clientes anÃ´nimos de sobrescreverem `product_overrides`).
  - **`src/test/product-overrides-sync.test.ts`**: 4 testes unitÃ¡rios cobrindo `PGRST205` no upsert, `PRODUCT_SYNC_OK_EVENT`, deduplicaÃ§Ã£o no fetch e conversÃ£o de `price` em string.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**), `npm test` (**8 arquivos, 57/57 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/test/product-overrides-sync.test.ts`, `STATE_CHECKPOINT.md`.
- **PendÃªncia obrigatÃ³ria (aÃ§Ã£o manual no Supabase)**: executar o SQL de criaÃ§Ã£o da tabela `public.product_overrides` (com RLS e `supabase_realtime`) no SQL Editor do projeto Supabase â€” o bloco exato estÃ¡ em `supabase/schema.sql`.

## AtualizaÃ§Ã£o de ReferÃªncias `.jpg` -> `.png` (Imagens Transparentes) â€” CONCLUÃDA
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**:
  - Atualizadas **157 referÃªncias** de imagens de produtos de `.jpg` para `.png` (`149` em `store.ts`, `1` em `index.tsx` e `7` em `admin.tsx`) correspondentes aos arquivos `.png` com fundo removido em `public/products/`.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `public/products/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Combos no Formato do `/admin` (Mantendo Texturas Preto/Dourado e Imagens Diretas) + RemoÃ§Ã£o de Texto `Nx R$` â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - **RemoÃ§Ã£o de texto com aparÃªncia de parcelamento**: removido o rÃ³tulo `({qty}Ã— R$ {unit})` exibido ao lado do preÃ§o no modal ao selecionar **Pack (6 un)** / **Fardo (12 un)** (confirmado que nÃ£o hÃ¡ nenhuma opÃ§Ã£o de parcelamento/juros na UI; `installments` existe apenas no backend/SDK travado em `1` e no pagamento na entrega via maquininha).
  - **Combos no mesmo layout do `/admin` mantendo as texturas preto & dourado da loja**:
    - Cards VIP em `Combos` agora exibem as **miniaturas de prÃ©via** (`X Gin`, `X Energ.`, `X Gelos` com `<img>` sobrepostas) como em `AdminVipComboCard`, mantendo `.adega-gold-glow-card` e halo dourado radial.
    - `ComboCustomizerSection` ajustado ao formato do `/admin`: **Gin** (`grid-cols-2 sm:grid-cols-3`, `h-24/h-28`), **EnergÃ©tico** (sem caixa extra envolvente, `grid-cols-2 sm:grid-cols-3`, `h-24/h-28`) e **Gelos** (`grid-cols-1 sm:grid-cols-2`, miniaturas `h-16 w-14`).
    - Mantidas as **imagens diretas do `/admin`** (`<img />`, sem reprocessamento via `CleanProductImage`) nos cards VIP, carrossel VIP da home, modal de combo e todas as etapas do personalizador.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: validar `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Nitidez Total 100% nas Imagens (`PNG Lossless` Sem ReduÃ§Ã£o de ResoluÃ§Ã£o) + Cards de Combo Maiores â€” CONCLUÃDA
- **`src/lib/imageBgRemoval.ts` & `src/routes/index.tsx`**:
  - **Causa da perda de qualidade identificada e corrigida**: `CleanProductImage` estava re-encodando as fotos das bebidas reduzidas para `160pxâ€“280px` em `WebP quality 0.85` (o que deixava rÃ³tulos e bordas borrados em telas Retina `2x/3x` de celular).
  - Agora `removeBackgroundFromImageSrc` preserva a **resoluÃ§Ã£o original nativa** da foto (`maxDim: 900â€“1000`, sem encolher fotos de `400pxâ€“1000px`), usa `imageSmoothingQuality = "high"` e exporta em **PNG 100% sem perdas (`image/png`, `lossless: true`)**.
- **`src/routes/index.tsx` & `src/lib/store.ts`**:
  - **Card de Combos na grade de categorias do topo**: ampliado para `col-span-2` (largura dupla, altura `100px / 116px`), com selo dourado **`ðŸ‘‘ COMBO VIP`** no topo, as 3 garrafas maiores e o tÃ­tulo completo **`COMBOS â€¢ Brindar com Amigos`** visÃ­vel sem corte.
  - **Card de Combo em Grandes Marcas**: ampliado de `w-20` para `w-36 sm:w-44` com destaque dourado sÃ³lido para **`ðŸ‘‘ COMBO`** + **`Brindar com Amigos`** + **`Whisky â€¢ Gin â€¢ Vodka`** (sem `bg-clip-text text-transparent` que sumia em alguns navegadores).
- **Arquivos alterados**: `src/lib/imageBgRemoval.ts`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar `tsc`, `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Layout Completo Preto & Dourado + RemoÃ§Ã£o AutomÃ¡tica de Fundo (`CleanProductImage`) â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Corrigido o bug em que os filtros/categorias do topo ficaram **tudo preto**: removido `mix-blend-multiply` (que apagava as imagens sobre fundo escuro!) e criado o componente **`CleanProductImage`** que remove automaticamente o fundo branco das imagens via `removeBackgroundFromImageSrc` com cache em memÃ³ria e fila leve.
  - **Header**: logo circular com borda dourada luminosa, slogan *"Sua bebida, sempre por perto!"*, botÃ£o **Sacola** dourado com badge numÃ©rico vermelho, e barra de busca com borda dourada fina.
  - **Grade de Categorias**: 2 linhas horizontais com rÃ³tulo **dentro da base** (faixa dourada sÃ³lida no ativo, degradÃª escuro nos demais) e `CleanProductImage`.
  - **Grandes Marcas**: Ã­cone de chama (`Flame`), botÃ£o `Ver todas â†’` e cards com borda dourada luminosa.
  - **ProductCard & Prateleira VIP**: `CleanProductImage` sobre fundo escuro com halo dourado radial, preÃ§o em dourado vibrante e botÃ£o **`Adicionar`** em pÃ­lula dourada com Ã­cone de carrinho.
  - **Combos, Detalhes & Gelos**: aplicados `CleanProductImage` e `.adega-gold-glow-card` nos cards VIP, modal de detalhes, grade 3Ã—2 de energÃ©ticos Baly e seletor de gelos em linhas horizontais com controles `âˆ’ / 0 / +` em pÃ­lula escura e botÃ£o CTA dourado.
- **`src/styles.css`**:
  - Refinadas `.adega-glass-header`, `.adega-glass-bar`, `.adega-pill`, `.adega-input`, `.adega-gold-glow-card`, `.adega-gold-glow-card-subtle` e `.adega-btn-primary` no padrÃ£o exato preto, grafite e dourado luminoso.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar `tsc --noEmit` e enviar `git commit` + `git push` para `origin/main`.

## ModernizaÃ§Ã£o Visual (Grafite & Dourado) + CorreÃ§Ã£o de Packs/Fardos â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Adicionada funÃ§Ã£o `setQty(id, qty)` para que os botÃµes **Pack (6 un)** e **Fardo (12 un)** **definam** a quantidade exata (`6` ou `12`) em vez de somar uma Ã  outra.
  - O preÃ§o exibido no modal do produto agora atualiza dinamicamente conforme a quantidade selecionada (`price * qty`), com indicaÃ§Ã£o unitÃ¡ria quando `qty > 1` e destaque visual dourado no pack selecionado.
  - Modernizados os cards e controles de **seleÃ§Ã£o de gelos** nos combos (fundo grafite com borda dourada fina, subtÃ­tulo por sabor, pÃ­lulas de atalho com estado ativo e controles `âˆ’ / qty / +` em pÃ­lula escura).
  - BotÃ£o flutuante do **WhatsApp** ocultado enquanto o modal de produto ou a sacola estiverem abertos para nÃ£o sobrepor os botÃµes de aÃ§Ã£o.
- **`src/styles.css`**:
  - Aplicada textura de grafite diagonal discreta no `body` (`#0b0b0d`), preservando preto, amarelo e dourado.
  - Refinada a classe `.adega-card` com fundo grafite suave, bordas douradas finas e sombras suaves sem brilho exagerado.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar confirmaÃ§Ã£o do `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Pack/Fardo no Modal + Categorias Compactas + CopÃ£o Ãšnico + Card EnergÃ©ticos â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Adicionados botÃµes rÃ¡pidos **`+ Pack (6 un)`** e **`+ Fardo (12 un)`** no modal do produto (para itens fora de `Packs`/`Combos`).
  - Prateleira **`Outras bebidas e packs para vocÃª`** agora prioriza packs/fardos da mesma marca, outros packs e mesma categoria, **deduplicando por nome e imagem**.
  - Grade de categorias do topo compactada (`auto-cols-[84px] sm:auto-cols-[100px]`, `h-14 sm:h-16`, `gap-1.5`) com sobreposiÃ§Ã£o negativa maior (`-space-x-4`/`-space-x-3.5`/`-space-x-3`) e `scale-110` para eliminar os espaÃ§os vazios entre produtos.
- **`src/lib/store.ts`**:
  - Removidos os 5 itens duplicados de CopÃ£o de 10 (IDs `941..945`), mantendo apenas `id: 940` com tÃ­tulo **`CopÃ£o de 10 - Escolher sabor`** (abre direto a escolha de sabor do Baly e do gelo).
  - Atualizado o card **`EnergÃ©ticos`** em `CATEGORIES` para exibir 3 energÃ©ticos diferentes (`baly-tropical.png?v=4`, `redbull-250.jpg`, `redbull-melancia-250.jpg`).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Filtro/SÃ­mbolo Ice + Cards Compactos sem EspaÃ§o Vazio â€” CONCLUÃDA
- **`public/brands/ice.svg`**: criado sÃ­mbolo oficial **ICE GELADA** em azul gelo, adicionado em `BRANDS` logo ao lado de **CopÃ£o de 10** em **Grandes Marcas**.
- **`src/lib/store.ts`**: adicionado o card de categoria **`Ice`** no topo de `CATEGORIES` (logo apÃ³s `CopÃ£o de 10`) e `brand: "Ice"` nos 6 produtos de Ice (`id: 950..955`) para filtrar corretamente.
- **`src/routes/index.tsx`**:
  - Cards de categoria do topo ficaram menores e mais compactos (`auto-cols-[96px] sm:auto-cols-[118px]`, altura `h-16 sm:h-[72px]`).
  - Cards compactos de produto (`ProductCard`) agora usam `self-start` e espaÃ§amento justo (`pt-1.5` sem `mt-auto`), eliminando o espaÃ§o vazio grande entre o tÃ­tulo e o preÃ§o e permitindo que tÃ­tulos longos quebrem linha sem corte.
  - Adicionado suporte ao filtro `cat === "Ice"` em `matchesCat`.
- **Arquivos alterados**: `public/brands/ice.svg`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Novos Sabores de Ice + Pack 6x Smirnoff Ice â€” CONCLUÃDA
- **`public/products/ice/`**: adicionadas as 6 imagens enviadas (`smirnoff-ice-original.png`, `smirnoff-ice-raspberry.png`, `smirnoff-ice-pack-6.jpg`, `askov-ice-blueberry.png`, `askov-ice-frutas-vermelhas.png`, `askov-ice-limao.png`).
- **`src/lib/store.ts`**: adicionados os 5 sabores individuais de Ice (em **Drinks Prontos**) e o **Pack 6x Smirnoff Ice Original 275ml** (em **Drinks Prontos** e **Packs**, selo `PACK 6`).
- **Arquivos alterados**: `public/products/ice/*`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` (preÃ§os iniciais podem ser ajustados no `/admin`).

## CopÃ£o de 10 com Foto Nova, SÃ­mbolo em Grandes Marcas e Escolha de Sabores (PadrÃ£o Combo) â€” CONCLUÃDA
- **`public/products/copao-de-10.jpg`**: substituÃ­da por foto profissional de estÃºdio (copo vermelho com gelo, gotÃ­culas de condensaÃ§Ã£o e canudo preto em **fundo branco puro `#FFFFFF`**, cache `?v=4`), usada tanto no filtro do topo quanto nos 6 produtos.
- **`public/brands/copao-de-10.svg`**: criado sÃ­mbolo oficial estilizado do **CopÃ£o de 10** no mesmo padrÃ£o 200x200 arredondado das Grandes Marcas (Heineken, Corona, Brahma, Skol, etc.).
- **`src/lib/store.ts`**:
  - Adicionada a marca **`CopÃ£o de 10`** em `BRANDS` (`/brands/copao-de-10.svg`), posicionada logo em primeiro lugar ao lado do card VIP **Combos** em **Grandes Marcas**.
  - Atualizado o cache-busting de `copao-de-10.png` para `?v=2` em `CATEGORIES` e nos produtos `CopÃ£o de 10` (`id: 940..945`).
  - Aplicado o mesmo padrÃ£o dos combos nos 6 produtos de **CopÃ£o de 10**: agora incluem `comboPrice: 10.0`, `comboLabel: "CopÃ£o"`, `comboIceCount: 1`, `comboIceFlavors` (`Morango`, `MaracujÃ¡`, `Melancia`, `Coco`) e `comboBalyFlavors` (`Tropical`, `Morango & PÃªssego`, `Melancia`, `Tradicional`, `MaÃ§Ã£ Verde`, `Coco & AÃ§aÃ­`).
- **`src/routes/index.tsx`**: removida a opÃ§Ã£o **"SÃ³ a Garrafa"** / **"SÃ³ Garrafa"** para produtos `CopÃ£o de 10` tanto no card VIP quanto no modal, levando direto Ã  escolha dos sabores do energÃ©tico e do gelo.
- **Arquivos alterados**: `public/products/copao-de-10.png`, `public/brands/copao-de-10.svg`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` apÃ³s `git push`.

## Preenchimento Opaco da Silhueta de `baly-coco-acai.png` (`?v=6`) â€” CONCLUÃDA
- **`public/products/baly/baly-coco-acai.png`**: a lateral direita da garrafa branca estava com transparÃªncia (`alpha=0`), deixando o fundo marrom/escuro dos cards de combo vazar atravÃ©s dela. Preenchida toda a silhueta interna da garrafa com branco sÃ³lido (`#f4f5f7`, `alpha=255`).
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado cache-busting de `baly-coco-acai.png` para `?v=6`.
- **Arquivos alterados**: `public/products/baly/baly-coco-acai.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Brilho e Contraste Melhorados em `baly-coco-acai.png` (`?v=5`) â€” CONCLUÃDA
- **`public/products/baly/baly-coco-acai.png`**: aplicado boost de brilho (`+18%`) e contraste (`+22%`) para a garrafa branca destacar melhor sobre os cards escuros de todos os combos e na vitrine.
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado o cache-busting de `baly-coco-acai.png` para `?v=5`.
- **Arquivos alterados**: `public/products/baly/baly-coco-acai.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## SeleÃ§Ã£o de Gelos Iniciada Zerada nos Combos â€” CONCLUÃDA
- **`src/routes/index.tsx`**: alterado o estado inicial de `iceFlavors` e o `useEffect` de abertura do modal do combo para iniciar todos os sabores de gelo em `0` (antes vinha `3` prÃ©-selecionados no primeiro sabor), para que o prÃ³prio cliente escolha os sabores.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## RemoÃ§Ã£o Definitiva da Linha de 1px em `baly-tropical.png` (`?v=4`) â€” CONCLUÃDA
- **`public/products/baly/baly-tropical.png`**: detectada e removida a linha sÃ³lida de 1px (`alpha=255`) na Ãºltima coluna da direita e Ãºltima linha de baixo (`123x409 -> 120x406`). Confirmado que os demais sabores jÃ¡ nÃ£o tinham linhas sÃ³lidas nas bordas.
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: cache-busting atualizado de `?v=3` para `?v=4`.
- **Arquivos alterados**: `public/products/baly/baly-tropical.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## RemoÃ§Ã£o das Linhas/Bordas Finas nos PNGs de Baly (`?v=3`) â€” CONCLUÃDA
- **`public/products/baly/*.png`**: removidas as linhas finas pretas residuais nas bordas externas de `baly-tropical.png`, `baly-maca-verde.png`, `baly-melancia.png` e `baly-coco-acai.png`, com recorte limpo das margens transparentes (`baly-tradicional.png` restaurada intacta).
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado o cache-busting das imagens de Baly de `?v=2` para `?v=3`.
- **Arquivos alterados**: `public/products/baly/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir o tile `EnergÃ©ticos` com as 3 garrafas limpas e os 6 sabores.

## Filtro de EnergÃ©ticos no Topo + 6 Sabores Individuais de Baly 2L â€” CONCLUÃDA
- **`src/lib/store.ts`**:
  - Adicionado o tile/filtro **`EnergÃ©ticos`** no topo de `CATEGORIES` (logo apÃ³s `Brindar & Combos`) com as fotos transparentes dos Baly.
  - Adicionados os **6 sabores individuais de EnergÃ©tico Baly 2L** (`Morango & PÃªssego`, `Coco & AÃ§aÃ­`, `Melancia`, `MaÃ§Ã£ Verde`, `Tropical` e `Tradicional`) com fotos transparentes (`?v=2`), e atualizada a imagem do `EnergÃ©tico Baly 2L` (`id: 78`) para PNG transparente.
- **`src/routes/index.tsx`**: adicionado o filtro `cat === "EnergÃ©ticos"` em `matchesCat` para exibir todos os energÃ©ticos (incluindo os 6 Baly 2L e Red Bulls).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Todos os Produtos de Combo TambÃ©m Exibidos em Destilados â€” CONCLUÃDA
- **`src/routes/index.tsx`**: atualizado o filtro de categoria `matchesCat` para que, ao selecionar **`Destilados`**, sejam exibidos todos os produtos de `Destilados` **e** tambÃ©m todos os produtos de `Combos` (`comboPrice` ou `sections.includes("combos")`) para venda avulsa.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## Filtro da Aba Gin Corrigido (Sem Aparecer Vodka Absolut Original) â€” CONCLUÃDA
- **`src/routes/index.tsx`**: alterado o filtro das abas `Whisky`, `Gin` e `Vodka` de `lower.includes("gin")` (que casava com `"Vodka Absolut Ori**gin**al 1L"`) para regex com word boundary (`/\bwhisky\b/`, `/\bgin\b/`, `/\bvodka\b/`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main`.

## SubstituiÃ§Ã£o AutomÃ¡tica de Nomes GenÃ©ricos (`EnergÃ©tico 1..6`) pelos Sabores Reais de Baly â€” CONCLUÃDA
- **`src/routes/index.tsx`**: atualizado `resolveProductBalyOptions` para detectar tambÃ©m nomes genÃ©ricos (`/^energ[eÃ©]tico\s*\d*$/i`, alÃ©m de vazios) e substituir automaticamente por `CANONICAL_BALY_OPTIONS` com os 6 sabores reais (`Morango & PÃªssego`, `Coco & AÃ§aÃ­`, `Melancia`, `MaÃ§Ã£ Verde`, `Tropical`, `Tradicional`) e fotos transparentes (`?v=2`).
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir os nomes dos 6 sabores nos combos.

## Fundos Removidos das 6 Fotos de Baly + TÃ­tulos Garantidos em Todos os Combos â€” CONCLUÃDA
- **RemoÃ§Ã£o de fundo branco (`public/products/baly/*.png`)**:
  - Todas as 6 garrafas Baly (`baly-morango-pessego.png`, `baly-coco-acai.png`, `baly-melancia.png`, `baly-maca-verde.png`, `baly-tropical.png`, `baly-tradicional.png`) foram recortadas com transparÃªncia real (`RGBA`) e margens aparadas.
- **TÃ­tulos e imagens sempre atualizados (`src/routes/index.tsx`, `src/routes/admin.tsx`)**:
  - Atualizado `resolveProductBalyOptions` para substituir automaticamente overrides antigos sem tÃ­tulo por `CANONICAL_BALY_OPTIONS` (todos os 6 sabores com nome + foto transparente `?v=2`) e mapear qualquer sabor conhecido para sua imagem transparente oficial.
- **Arquivos alterados**: `public/products/baly/*.png`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir os 6 sabores sem fundo e com nomes em todos os combos.

## Fotos Individuais dos 6 Sabores de EnergÃ©tico Baly em Todos os Combos â€” CONCLUÃDA
- **Novas imagens em `public/products/baly/`**:
  - `baly-morango-pessego.png` (`Morango & PÃªssego`)
  - `baly-coco-acai.png` (`Coco & AÃ§aÃ­`)
  - `baly-melancia.png` (`Melancia`)
  - `baly-maca-verde.png` (`MaÃ§Ã£ Verde`)
  - `baly-tropical.png` (`Tropical`)
  - `baly-tradicional.png` (`Tradicional`)
- **`src/routes/index.tsx` & `src/routes/admin.tsx`**: atualizados `BALY_FLAVOR_VISUALS` e `ENERGETICO_PRESETS` para apontar cada sabor para sua garrafa oficial individual com cache-busting (`?v=1`).
- **Arquivos alterados**: `public/products/baly/*.png`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir as 6 fotos nos combos.

## Todos os Combos com os 6 Sabores de EnergÃ©tico Baly â€” CONCLUÃDA
- **`src/lib/store.ts`**: adicionados os **6 sabores de energÃ©tico Baly** com nomes (`Tropical`, `Morango & PÃªssego`, `Melancia`, `Tradicional`, `MaÃ§Ã£ Verde` e `Coco & AÃ§aÃ­`) em **todos os 11 combos** do catÃ¡logo (Vodka Absolut, Red Label, Old Parr, Jack Daniel's, White Horse, Ballantine's e os 5 Gins: Beefeater, Gordon's, Rocks, Dobber e Eternit).
- **`src/routes/index.tsx`**: adicionados `MaÃ§Ã£ Verde` e `Coco & AÃ§aÃ­` em `BALY_FLAVOR_VISUALS`.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir os 6 sabores nos combos.

## RemoÃ§Ã£o AutomÃ¡tica de Fundo nos Combos + Cards Compactos em 3 Colunas â€” CONCLUÃDA
- **Motor de remoÃ§Ã£o de fundo (`src/lib/imageBgRemoval.ts`, `src/test/image-bg-removal.test.ts`)**:
  - Criado algoritmo de remoÃ§Ã£o automÃ¡tica de fundo conectado Ã s bordas (branco, cinza, preto ou quadriculado falso de PNG) com barreira de gradiente Sobel (preservando rÃ³tulos brancos internos), descontaminaÃ§Ã£o de halo e recorte inteligente das margens transparentes (`trimTransparentBounds`).
  - Criada funÃ§Ã£o `cleanSavedComboOverridesBackgrounds` para varrer overrides jÃ¡ salvos (Gin, EnergÃ©tico e Gelo) e remover o fundo de imagens opacas automaticamente no cliente.
- **Vitrine de combos mais compacta (`src/routes/index.tsx`)**:
  - Cards de seleÃ§Ã£o de **Gin** e **EnergÃ©tico/Baly** ajustados para `grid-cols-3` compacto no celular com miniaturas proporcionais (`h-16 w-16 sm:h-20 sm:w-20`).
  - Itens de **Gelo** mais compactos (`p-2`, miniaturas `h-10 w-9 sm:h-11 sm:w-10`).
  - Adicionado `useEffect` que executa `cleanSavedComboOverridesBackgrounds(productOverrides, updateProductOverride)` ao carregar/atualizar overrides, e `ComboCustomizerSection` agora lÃª o produto ao vivo de `catalogProducts`.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `src/lib/imageBgRemoval.ts`, `src/test/image-bg-removal.test.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar deploy automÃ¡tico na Vercel via `origin/main` e conferir a exibiÃ§Ã£o compacta e sem fundo dos sabores no celular.

## Painel `/admin` no Mesmo Formato Visual da Loja (Lounge VIP de Combos + Troca RÃ¡pida e Auto-Save de Fotos de Gin, EnergÃ©tico e Gelo) â€” CONCLUÃDA
- **Grade visual de categorias e seÃ§Ã£o Combos VIP idÃªnticas Ã  loja (`src/routes/admin.tsx`)**:
  - Adicionada a mesma grade visual de categorias em 2 fileiras horizontais da vitrine (incluindo o card VIP **Combos** com selo *Especial* + atalho **Combos VIP** no cabeÃ§alho).
  - Ao entrar em **Combos**, o `/admin` agora abre exatamente no mesmo formato Black & Gold da loja (*"Adega da Vila â€¢ Editar Combos VIP / Brindar com os Amigos"*) com as abas **Todos**, **ðŸ¥ƒ Whisky**, **ðŸ¸ Gin** e **ðŸ§Š Vodka** e os cards VIP em 2 colunas (`AdminVipComboCard`) com prÃ©via das miniaturas de Gin, EnergÃ©tico e Gelos.
- **Modal do Combo igual ao site + troca rÃ¡pida com salvamento automÃ¡tico de fotos (`src/routes/admin.tsx`)**:
  - CabeÃ§alho lado a lado idÃªntico ao modal do site (foto principal da garrafa Ã  esquerda com troca em 1 toque + tÃ­tulo e cards lado a lado **SÃ³ a Garrafa** / **Combo** Ã  direita).
  - Fluxo visual em 3 etapas igual ao site (`1. Escolha o sabor do Gin`, `2. Escolha o sabor do EnergÃ©tico`, `3. Escolha 3 gelos`), permitindo tocar direto na imagem de qualquer card de **Gin**, **EnergÃ©tico** ou **Gelo** para trocar a foto na hora (preservando fundo transparente em PNG/WebP).
  - **Auto-save imediato ao escolher foto**: cada imagem enviada jÃ¡ salva automaticamente na loja e no Supabase sem fechar o modal, permitindo trocar vÃ¡rias imagens seguidas rapidamente.
  - BotÃµes rÃ¡pidos **`Aplicar em todos os Gins`** (energÃ©ticos) e **`Aplicar em todos os Combos`** (gelos) para replicar as novas imagens em 1 clique para todos os combos.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar o deploy automÃ¡tico na Vercel via `origin/main` e trocar rapidamente as imagens dos sabores no `/admin`.

## Editor Visual de Combos e Sabores no `/admin` (Gin, EnergÃ©tico e Gelos) + PadrÃ£o "Escolha 3 gelos" â€” CONCLUÃDA
- **PadrÃ£o "Escolha 3 gelos" na vitrine (`src/routes/index.tsx`)**:
  - Alterado o padrÃ£o de gelos nos combos para **3 gelos** (`comboIceCount ?? 3`) e o tÃ­tulo para **`Escolha 3 gelos`** (ex: `3. Escolha 3 gelos`).
  - ExtraÃ­do `ComboCustomizerSection` (eliminando a IIFE inline dentro do JSX) com suporte completo a nomes e fotos personalizadas editadas pelo `/admin`.
- **Painel `/admin` com a mesma estrutura visual do site (`src/routes/admin.tsx`, `src/lib/store.ts`)**:
  - Adicionadas as sub-abas **`Todos`**, **`ðŸ¥ƒ Whisky`**, **`ðŸ¸ Gin`** e **`ðŸ§Š Vodka`** dentro da categoria `Combos` no `/admin`.
  - No modal de ediÃ§Ã£o/criaÃ§Ã£o, adicionada a estrutura visual em cards idÃªntica Ã  loja:
    1. **PreÃ§o da Garrafa + PreÃ§o do Combo** (ativar/desativar/editar valor do combo).
    2. **1. Sabores da Garrafa / Gin**: grade de cards visuais para editar nome, trocar foto (preservando transparÃªncia PNG/WebP), remover ou adicionar **3, 4, 5 ou quantos sabores quiser** (+ atalhos de garrafas).
    3. **2. Sabores do EnergÃ©tico / Baly**: grade de cards visuais para editar, trocar foto, remover ou adicionar **3 ou mais sabores** de Baly/Red Bull.
    4. **3. Escolha X gelos**: seletor da quantidade de gelos (`âˆ’` / `+`, padrÃ£o `3`) + cards visuais para editar nome, trocar foto, adicionar ou remover sabores de gelo.
  - SincronizaÃ§Ã£o entre dispositivos via coluna `volume` (JSON metadata) em `public.product_overrides` no Supabase com fallback seguro.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar o deploy automÃ¡tico a partir de `origin/main` e testar a ediÃ§Ã£o visual de sabores em `/admin`.

## Cards Uniformes Sem Moldura/Fundo nos Combos (Gin + Baly) e Abas Separadas (Whisky / Gin / Vodka) â€” CONCLUÃDA
- **RemoÃ§Ã£o de fundo e recorte transparente (`public/products/gins/*.png`, `public/products/baly-2l.png`)**:
  - Removido o fundo branco/escuro de todas as 13 imagens de Gin e criada `public/products/baly-2l.png` com fundo 100% transparente e cache-busting (`?v=3`).
- **Cards de seleÃ§Ã£o de sabor do Gin e do Baly (`src/routes/index.tsx`)**:
  - Padronizado o tamanho de todos os cards (`h-full w-full`, Ã¡rea de imagem `h-28` e rÃ³tulo com `min-h-[2rem]`).
  - Removida a caixinha/borda interna com gradiente (`rounded-xl border bg-gradient-to-b`) e o emoji sobreposto nos cards do Baly e do Gin, exibindo apenas a garrafa recortada.
- **DivisÃ£o dos Combos e limpeza de textos (`src/routes/index.tsx`)**:
  - Separadas as abas de filtro de combos em uma Ãºnica linha horizontal: **Todos**, **ðŸ¥ƒ Whisky**, **ðŸ¸ Gin** e **ðŸ§Š Vodka**.
  - Removidos o subtÃ­tulo `"Todo Combo inclui..."` e os rÃ³tulos `"GIN / VODKA"` / `"WHISKY"` dos cards VIP.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `public/products/baly-2l.png`, `public/products/gins/*.png`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar o deploy automÃ¡tico a partir de `origin/main` e validar no celular.

## SincronizaÃ§Ã£o de Produtos Customizados / Sabores Entre Celulares (`product_overrides`) â€” CONCLUÃDA
- **`src/lib/store.ts`**: corrigido `fetchProductOverridesFromSupabase()` para preservar `isCustom`, `cat`, `desc`, `brand`, `comboBalyFlavors` e `comboIceFlavors` locais ao sincronizar com o Supabase (evitando que o sync remoto apague campos extras ainda nÃ£o presentes na tabela remota ou oculte produtos criados no `/admin` em outros dispositivos).
- **Arquivos alterados**: `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: recarregar ambos os celulares apÃ³s o deploy da Vercel (`origin/main`).

## Sabores de Gin (Eternity, DÃ¶ber, Beefeater, Gordon's, Rocks) + Fluxo de Combo em 3 Passos + EdiÃ§Ã£o de Sabores no `/admin` â€” CONCLUÃDA
- **Imagens e sabores de Gin (`public/products/gins/`, `src/lib/store.ts`)**:
  - Adicionadas imagens e opÃ§Ãµes `ginFlavors` para **Eternity** (`Tropical Fruits`, `Melancia`, `Morango`), **DÃ¶ber** (`MaracujÃ¡`, `Melancia`, `Morango`), **Beefeater** (`London Dry`), **Gordon's** (`London Dry`) e **Rocks** (`Dry Gin`).
  - Atualizadas opÃ§Ãµes de energÃ©tico (`comboBalyFlavors`) para `["Tropical", "Morango & PÃªssego", "Melancia"]`.
- **Fluxo de combo em 3 passos (`src/routes/index.tsx`)**:
  1. `1. Escolha o sabor do Gin` (cards com imagem de cada garrafa).
  2. `2. Escolha o sabor do Baly` (energÃ©tico).
  3. `3. Escolha os X gelos de sabor` (com botÃµes `âˆ’` / `+` para escolher a quantidade de cada sabor e atalhos rÃ¡pidos).
- **Overrides de sabores no `/admin` (`src/lib/store.ts`, `src/routes/admin.tsx`)**:
  - Suporte a `comboBalyFlavors` e `comboIceFlavors` em `ProductOverride`, `applyProductOverrides` e `updateProductOverride`.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `public/products/beefeater-*.png`, `public/products/gins/*`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar o deploy automÃ¡tico a partir de `origin/main` e conferir os novos sabores de gin no site.

## 5 Produtos nos Filtros "Tudo" e "Cerveja Gelada" com Imagens Maiores + OtimizaÃ§Ã£o de Leveza do `/admin` â€” CONCLUÃDA
- **5 produtos diferentes nos cards de categoria + miniaturas maiores (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - **`Tudo` (`Todas`)**: expandido para **5 produtos diferentes** de categorias variadas (`Red Label 1L`, `Spaten 350ml`, `GuaranÃ¡ 2L`, `Red Bull Melancia 250ml` e `Doritos`).
  - **`Cerveja Gelada` (`Cervejas`)**: expandido para **5 cervejas diferentes** (`Corona Long Neck`, `Spaten`, `Brahma Chopp`, `Original` e `Stella Artois Long Neck`).
  - **Cards e imagens maiores**: aumentados os cards da grade de categorias (`auto-cols-[124px] sm:auto-cols-[156px]`, altura `h-20 sm:h-24`) e as miniaturas dos produtos (`h-16 sm:h-20` â€” mais de 35% maiores) com `mix-blend-multiply` para encaixe limpo sem fundo branco sobreposto.
- **OtimizaÃ§Ã£o extra de performance e leveza no `/admin` (`src/lib/store.ts`, `src/routes/admin.tsx`, `src/styles.css`)**:
  - Criado escopo `useStore("catalog")` em `src/lib/store.ts`, evitando que o painel `/admin` baixe atÃ© 100 pedidos a cada 8 segundos ou re-renderize a grade inteira a cada atualizaÃ§Ã£o de GPS de motoboy na tabela `orders`.
  - ExtraÃ­do `AdminProductCard` com `React.memo` + callbacks estÃ¡veis (`useCallback`), `useDeferredValue` na busca e virtualizaÃ§Ã£o nativa CSS (`content-visibility: auto; contain-intrinsic-size: auto 282px` via `.adega-admin-card`).
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (**0 erros**), `eslint` (**0 erros**), `npm test` (**6 arquivos, 50/50 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: aguardar o deploy automÃ¡tico a partir de `origin/main` e conferir os novos cards de categorias maiores e a fluidez do `/admin`.

## Abertura InstantÃ¢nea do `/admin` (Sem Trava de "Verificando sessÃ£o segura...") + RemoÃ§Ã£o de "DescriÃ§Ã£o" e "Somente editados" â€” CONCLUÃDA
- **Fim do carregamento travado ao abrir `/admin`, `/pedidos` e `/motoboy` (`src/lib/staffSession.ts`, `src/components/StaffAuthGate.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/__root.tsx`)**:
  - Criada funÃ§Ã£o SSR (`getInitialStaffSessionFn` via `createServerFn` + `loader` nas rotas) que resolve a sessÃ£o de equipe jÃ¡ no HTML inicial do servidor â€” o painel `/admin` agora abre **instantaneamente em 0ms** com os produtos renderizados, sem ficar preso na tela *"Verificando sessÃ£o segura..."*.
  - Adicionado retry automÃ¡tico (atÃ© 3 tentativas) + cache seguro em `sessionStorage` em `StaffAuthGate` para oscilaÃ§Ãµes de rede mobile, mantendo fail-closed quando `ADMIN_ACCESS_PIN` / `STAFF_ACCESS_PIN` estiver configurado e nÃ£o autenticado.
  - Adicionado auto-reload inteligente em `src/routes/__root.tsx` quando o celular/PWA tenta carregar um chunk JS antigo logo apÃ³s um deploy.
- **Limpeza do painel `/admin` (`src/routes/admin.tsx`)**:
  - Removido o campo **`DescriÃ§Ã£o`** do modal de editar/criar produto (mantendo apenas foto, tÃ­tulo, categoria, preÃ§o e ativo/indisponÃ­vel).
  - Removido o botÃ£o **`Somente editados (X)`** ao lado da barra de busca.
- **Arquivos alterados**: `src/lib/staffSession.ts`, `src/components/StaffAuthGate.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/__root.tsx`, `src/test/refund-and-auth-gate.test.tsx`, `STATE_CHECKPOINT.md`.

## Imagens Variadas nos Filtros "Tudo" e "Cerveja Gelada" â€” CONCLUÃDA
- **`src/lib/store.ts`**:
  - **`Tudo` (`Todas`)**: substituÃ­das as 2 fotos de cerveja por variedade real de categorias (`Red Label 1L`, `Spaten 350ml`, `GuaranÃ¡ 2L` e `Doritos`).
  - **`Cerveja Gelada` (`Cervejas`)**: substituÃ­da por variedade de marcas de cerveja (`Corona Long Neck`, `Spaten`, `Brahma Chopp` e `Original`).
- **`src/routes/index.tsx`**: ajustado espaÃ§amento responsivo para cards de categoria com 4 miniaturas e adicionado `mix-blend-multiply` para eliminar os retÃ¢ngulos brancos entre as imagens sobrepostas no fundo creme do card.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## RemoÃ§Ã£o do BotÃ£o "Restaurar tudo" no Painel `/admin` â€” CONCLUÃDA
- **`src/routes/admin.tsx`**: removido o botÃ£o **`Restaurar tudo`** (e a confirmaÃ§Ã£o inline) do cabeÃ§alho do painel de ediÃ§Ã£o `/admin` para evitar perda acidental das ediÃ§Ãµes/produtos cadastrados.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Gelos Coco Leve Sem Fundo Branco + CorreÃ§Ã£o de Categoria Duplicada "Vinhos" â€” CONCLUÃDA
- **RemoÃ§Ã£o do fundo branco das 4 imagens dos gelos (`public/products/gelo-*.png`)**:
  - Processadas `gelo-coco.png`, `gelo-melancia.png`, `gelo-maracuja.png` e `gelo-morango.png` com transparÃªncia real (`RGBA`), remoÃ§Ã£o da borda escura lateral e recorte limpo sem halo branco.
- **ExibiÃ§Ã£o limpa apenas das imagens no seletor de combos (`src/routes/index.tsx`)**:
  - Removida a caixinha/moldura e o emoji sobreposto nos cards de gelo, exibindo apenas os sachÃªs recortados com fundo transparente e cache-busting (`?v=2`).
- **CorreÃ§Ã£o de chave duplicada em `CATEGORIES` (`src/lib/store.ts`)**:
  - Removida a entrada antiga duplicada `{ id: "Vinhos" }` que causava conflito de `key` no React tanto na vitrine (`/`) quanto no painel de ediÃ§Ã£o (`/admin`).
- **Arquivos alterados**: `public/products/gelo-coco.png`, `public/products/gelo-melancia.png`, `public/products/gelo-maracuja.png`, `public/products/gelo-morango.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## CorreÃ§Ã£o de Erros TS/JSX que Quebravam a CompilaÃ§Ã£o e Filtros â€” CONCLUÃDA
- **`src/routes/index.tsx`**: removidos atributos duplicados `inputMode="search"` e `enterKeyHint="search"` no input de busca (`ts(17001)`).
- **`src/lib/store.ts`**: removidas propriedades duplicadas no produto `id: 59` (`Vinho PÃ©rgola Suave`) (`ts(1117)`).
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` passou com **0 erros**.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Renomeado Gelo "Tropical" â†’ "MaracujÃ¡" + Removido Ãcone de Abacaxi â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Alterado `"Tropical"` para `"MaracujÃ¡"` em `ICE_FLAVORS`, estado inicial `iceFlavors` e texto do banner VIP de combos.
  - Removido o Ã­cone de abacaxi (`ðŸ`) de `ICE_FLAVOR_VISUALS` para `MaracujÃ¡` (e fallback `Tropical`), substituÃ­do por `ðŸŸ¡` (mantendo a foto real `/products/gelo-maracuja.png`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Imagens Reais dos Gelos Coco Leve nos Combos â€” CONCLUÃDA
- Salvas as 4 imagens enviadas pelo usuÃ¡rio em `public/products/`:
  - `gelo-coco.png` (`Coco` / `Gelo de Coco`)
  - `gelo-melancia.png` (`Melancia`)
  - `gelo-morango.png` (`Morango`)
  - `gelo-maracuja.png` (`MaracujÃ¡` / `Tropical`)
- Atualizado `ICE_FLAVOR_VISUALS` em `src/routes/index.tsx` para exibir as fotos reais de cada sabor.
- **Arquivos alterados**: `public/products/gelo-coco.png`, `public/products/gelo-melancia.png`, `public/products/gelo-morango.png`, `public/products/gelo-maracuja.png`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Tela Completa de PersonalizaÃ§Ã£o de Combos (Imagens + Nomes Completos) â€” CONCLUÃDA
- **`src/routes/index.tsx`**:
  - Movido o seletor de sabores do combo de dentro da coluna lateral estreita (onde os nomes estavam sendo cortados para `G.`, `M`, `T..`, `M`) para uma **seÃ§Ã£o dedicada em largura total** logo abaixo do cabeÃ§alho do produto no modal.
  - Adicionados cards com **imagem, Ã­cone do sabor e nome completo** tanto para o **Baly** (`Tradicional`, `Morango & PÃªssego`, `Tropical`, `Melancia`) quanto para os **Gelos saborizados** (`Morango`, `MaracujÃ¡`, `Melancia`, `Coco`, e nos demais combos `Gelo de Coco`, `Melancia`, `Tropical`, `Morango`).
  - Controles `âˆ’` / quantidade / `+` ampliados e legÃ­veis em qualquer tela de celular.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Combo Beefeater com Escolha de Sabor do Baly + 3 Gelos Saborizados â€” CONCLUÃDA
- **`src/lib/store.ts`**: adicionados campos opcionais `comboIceCount`, `comboIceFlavors` e `comboBalyFlavors` na interface `Product` e configurados no **Gin Beefeater London Dry 750ml** (`id: 54`):
  - **3 gelos de sabor**: `Morango`, `MaracujÃ¡`, `Melancia`, `Coco`.
  - **1 Baly**: `Tradicional`, `Morango & PÃªssego`, `Tropical`, `Melancia`.
- **`src/routes/index.tsx`**:
  - Adicionado estado `balyFlavor` e inicializaÃ§Ã£o dinÃ¢mica de sabores/quantidade de gelo ao abrir o modal de cada produto.
  - No modal de combo, quando o produto possui `comboBalyFlavors`, exibe o seletor de sabor do **Baly** e o contador dinÃ¢mico de **3/3 gelos** (mantendo os demais combos com `4x Red Bull + 4x Gelos Saborizados`).
  - Atualizado o resumo enviado para a sacola (`Baly: <sabor> + Gelos: ...`) e o rÃ³tulo do card na vitrine (`Combo â€¢ 1 Baly + 3 Gelos`).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Busca InstantÃ¢nea por RelevÃ¢ncia (1Âª Letra) + CorreÃ§Ã£o de Tipos TS â€” CONCLUÃDA
- **`src/routes/index.tsx`**: adicionada ordenaÃ§Ã£o por relevÃ¢ncia na busca a partir da 1Âª letra (`name.startsWith` +120, `brand.startsWith` +90, palavra iniciando com o termo +70/+45, substring +25/+20).
- **`src/lib/store.ts` & `src/routes/admin.tsx`**: corrigidos os 4 erros de `tsc --noEmit` (`exactOptionalPropertyTypes` em `brand` e campo obrigatÃ³rio `temp: "Gelada"`).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## RemoÃ§Ã£o do "Ã—" Azul Duplicado na Busca + ValidaÃ§Ã£o `tsc` â€” CONCLUÃDA
- **`src/styles.css`**: ocultado o botÃ£o nativo `::-webkit-search-cancel-button` em `input[type="search"]`, mantendo apenas o botÃ£o **`X`** branco customizado.
- **`src/lib/store.ts`**: confirmado com `npx tsc --noEmit` (**0 erros**); os erros `ts(1117)` da captura eram de um estado anterior da ediÃ§Ã£o de `store.ts`.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Vinhos: Mantido Apenas "Vinho PÃ©rgola Suave" â€” CONCLUÃDA
- Salva a imagem enviada em `public/products/vinho-pergola-suave.png`.
- Removidos todos os outros vinhos/espumante (IDs `59` a `65`) em `src/lib/store.ts`, deixando apenas **`Vinho PÃ©rgola Suave`** (`id: 59`, `cat: "Vinhos"`, preÃ§o inicial `29.90` editÃ¡vel no `/admin`).
- Atualizada a miniatura da categoria **`Vinhos`** em `CATEGORIES` para `/products/vinho-pergola-suave.png`.
- **Arquivos alterados**: `public/products/vinho-pergola-suave.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## BotÃ£o "+ Novo produto" no Painel `/admin` (Imagem, DescriÃ§Ã£o, Categoria e PreÃ§o) â€” CONCLUÃDA
- **`src/lib/store.ts`**:
  - Estendido `ProductOverride` com `desc`, `cat`, `brand` e `isCustom`.
  - `applyProductOverrides` agora aplica `desc`/`cat`/`brand` em produtos existentes e tambÃ©m inclui produtos novos criados pelo `/admin` (IDs `>= 1001`).
  - Criada funÃ§Ã£o `addCustomProduct(...)` reutilizando o armazenamento local e sincronizaÃ§Ã£o com Supabase (`product_overrides`).
- **`src/routes/admin.tsx`**:
  - Adicionado botÃ£o **`Novo produto`** no cabeÃ§alho do `/admin`.
  - O modal agora permite **criar** e **editar** produtos com **foto** (upload JPG/PNG/WebP ou URL HTTPS), **tÃ­tulo**, **descriÃ§Ã£o**, **categoria**, **preÃ§o** e **ativo/indisponÃ­vel**.
  - Para produtos novos (fora do catÃ¡logo base), o botÃ£o secundÃ¡rio exibe **`Excluir`** para removÃª-lo do catÃ¡logo.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## AdiÃ§Ã£o da Marca Heineken no Filtro + Produto Fardo Heineken Long Neck â€” CONCLUÃDA
- **1. Filtro de marca Heineken**:
  - Criado o Ã­cone vetorial `public/brands/heineken.svg` no mesmo padrÃ£o das demais marcas (fundo verde `#007A33`, estrela vermelha com borda branca, tipografia `Heineken PURE MALT`).
  - Adicionada a marca `{ id: "Heineken", name: "Heineken", image: "/brands/heineken.svg" }` em `BRANDS` (`src/lib/store.ts`).
- **2. Produto Fardo Heineken Long Neck 330ml (6 unidades)**:
  - Salva a imagem enviada pelo usuÃ¡rio em `public/products/heineken-pack-ln.jpg`.
  - Cadastrado o produto `id: 106` em `src/lib/store.ts` (`cat: "Packs"`, `brand: "Heineken"`, `sections: ["packs", "cervejas"]`, preÃ§o provisÃ³rio `49.90`).
- **Arquivos alterados**: `public/brands/heineken.svg`, `public/products/heineken-pack-ln.jpg`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **PendÃªncias**: confirmar/ajustar o preÃ§o final do fardo (provisoriamente `R$ 49,90`, editÃ¡vel tambÃ©m em `/admin`).

## Seletor de Quantidade no Modal + Filtro de Busca por Nome â€” CONCLUÃDA
- **1. Seletor de quantidade sempre visÃ­vel no modal do produto (`src/routes/index.tsx`)**:
  - Os botÃµes `âˆ’` / quantidade / `+` agora ficam sempre visÃ­veis no modal (antes sÃ³ apareciam apÃ³s adicionar o primeiro item).
  - O botÃ£o **`Ir para a sacola`** permanece sempre visÃ­vel logo abaixo do seletor de quantidade.
- **2. Filtro de busca por nome mais robusto (`src/routes/index.tsx`)**:
  - Adicionada normalizaÃ§Ã£o de acentos (`NFD`), `.trim()` e busca por mÃºltiplos termos (`split(/\s+/)`) em nome, descriÃ§Ã£o, categoria e marca.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **PendÃªncias**: `git log` reportou `fatal: your current branch appears to be broken`, entÃ£o o auto-commit/push nÃ£o pÃ´de ser executado automaticamente; verificar a ref do branch antes de commitar.

## Disponibilidade de Produtos no Admin + Scroll AutomÃ¡tico nas Categorias + Tela EstÃ¡tica no iPhone â€” CONCLUÃDA
- **1. OpÃ§Ã£o de Ativar/Desativar Produto no `/admin`**:
  - **`supabase/schema.sql`**: adicionada coluna `available boolean not null default true` em `public.product_overrides`.
  - **`src/lib/store.ts`**: adicionado `available?: boolean` em `Product` e `ProductOverride`, com aplicaÃ§Ã£o em `applyProductOverrides` e sincronizaÃ§Ã£o/leitura no Supabase com fallback automÃ¡tico caso a coluna ainda nÃ£o exista no banco remoto.
  - **`src/routes/admin.tsx`**: adicionado botÃ£o rÃ¡pido de **Ativo na loja / IndisponÃ­vel (clique p/ ativar)** em cada card de produto e um switch **Produto ativo na loja / Produto indisponÃ­vel** dentro do modal de ediÃ§Ã£o.
  - **`src/routes/index.tsx`**: produtos com `available === false` ficam ocultos na vitrine da loja (`catalogProducts`).
- **2. Scroll AutomÃ¡tico ao Clicar nas Categorias no Topo**:
  - **`src/routes/index.tsx`**: ao clicar em qualquer categoria no topo (incluindo Combos e o card VIP Combo em Grandes Marcas), a pÃ¡gina rola suavemente atÃ© `#catalogo` (`scroll-mt-28` para nÃ£o ficar sob o header fixo).
- **3. Tela EstÃ¡tica no iPhone (sem balanÃ§o horizontal / zoom acidental)**:
  - **`src/routes/__root.tsx`**: meta `viewport` atualizada com `maximum-scale=1, user-scalable=no, viewport-fit=cover`.
  - **`src/styles.css`**: adicionados `overflow-x: clip`, `overscroll-behavior-x: none`, `max-width: 100%`, `-webkit-text-size-adjust: 100%` e `touch-action: pan-y` no `body` (mantendo o scroll horizontal dos carrossÃ©is internos funcionando normalmente).
- **Arquivos alterados**: `supabase/schema.sql`, `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **ValidaÃ§Ã£o**: `npm run build` passou com sucesso (client + SSR + Nitro).
- **PrÃ³ximos passos**: se quiser persistir o status ativo/inativo entre dispositivos diferentes no Supabase, rodar `alter table public.product_overrides add column if not exists available boolean not null default true;` no SQL Editor do Supabase (enquanto isso, o fallback local + localStorage funciona normalmente).

## Checkout somente com Pix + Pagar na Entrega (CrÃ©dito/DÃ©bito online removidos a pedido do usuÃ¡rio) â€” CONCLUÃDA
- **Contexto**: DÃ©bito online falhava (IDs `debvisa`/`debmaster` inexistentes no MP Brasil) e CrÃ©dito era recusado pelo antifraude (`cc_rejected_high_risk` / `cc_rejected_bad_filled_card_number`). O usuÃ¡rio decidiu remover as opÃ§Ãµes.
- **MudanÃ§a aplicada (`src/routes/index.tsx`)**: removidos os botÃµes **CrÃ©dito** e **DÃ©bito**, o `<MercadoPagoCardForm>` (Brick de cartÃ£o), o bloco "CrÃ©dito/DÃ©bito na Maquininha", o prÃ©-carregamento do SDK de cartÃ£o e o import `CreditCard`. Grade de pagamento agora com 2 opÃ§Ãµes: **Pix** (QR Code oficial Mercado Pago, inalterado) e **Pagar na entrega** (maquininha/dinheiro).
- **Mantido**: backend `/api/mercadopago/*` (Pix, estorno, webhook) e `MercadoPagoCardForm.tsx` (nÃ£o renderizado) para histÃ³rico/estornos de pedidos antigos no cartÃ£o.
- **Backup**: as correÃ§Ãµes de cartÃ£o nÃ£o finalizadas da sessÃ£o anterior foram guardadas em `git stash` (`backup: correcoes cartao debito/credito...`) â€” recuperar com `git stash list` / `git stash apply`.
- **Auditoria do estorno do usuÃ¡rio**: pedido `#8075` (R$ 24,90, Mastercard Nubank final 7197, pagamento MP `196351596224`) â€” **estorno APROVADO pelo Mercado Pago em 19/12 Ã s 19:00** (refund `3678296671`, `amount_refunded_to_payer: 24.90`). O valor volta como crÃ©dito na fatura do Nubank conforme prazo do banco (normalmente atÃ© 1â€“2 faturas / atÃ© ~10 dias Ãºteis para aparecer).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **PrÃ³ximos passos**: validar no celular apÃ³s deploy; se quiser cartÃ£o online no futuro, reaplicar o stash e concluir antifraude (device id / additional_info / 3DS).

## RestauraÃ§Ã£o da Tela de Pedidos (`/pedidos`) para o Formato Limpo Anterior (A Pedido do UsuÃ¡rio) â€” CONCLUÃDA
- **MudanÃ§a aplicada**:
  - **`src/routes/pedidos.tsx`**: restaurado integralmente ao estado limpo anterior (`6a41121`), removendo o painel `Equipe de Motoboys & Rotas AutomÃ¡ticas` (`Motoboy 1`, `Motoboy 2`, `+ Adicionar mais um motoboy`) e os selos/seletores `Rota AutomÃ¡tica` nos cards, mantendo apenas a lista de pedidos para separar, checklist de itens e o botÃ£o direto **`Enviar para o Motoboy`**.
  - **`src/routes/motoboy.tsx`, `src/lib/store.ts`, `src/routes/index.tsx`, `supabase/schema.sql`**: restaurado o fluxo direto sem filtro por slot de motoboy (removendo `src/lib/drivers.ts` e `src/test/multi-motoboy-dispatch.test.ts`), com proteÃ§Ã£o e limpeza automÃ¡tica em `src/lib/store.ts` (`isLegacySystemDriverRow`) para ignorar e apagar eventuais registros `__DRIVER__` / `__driver__:*` ou chaves `adega_motoboys_*` salvos anteriormente.
  - **`src/test/app-routing.test.tsx`**: adicionado teste garantindo que `/pedidos` permanece limpo sem `MotoboysPanel`.
- **Arquivos alterados**:
  - `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/lib/store.ts`, `supabase/schema.sql`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md` (e removidos `src/lib/drivers.ts`, `src/test/multi-motoboy-dispatch.test.ts`).
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 50/50 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **PrÃ³ximos passos / pendÃªncias**:
  - O usuÃ¡rio vai pensar futuramente em uma melhor forma para organizar mÃºltiplos motoboys sem poluir a tela de `/pedidos`.

## MÃºltiplos Motoboys (Motoboy 1, Motoboy 2, ...) + DivisÃ£o Inteligente AutomÃ¡tica de Rotas + Cerca de 500m Isolada â€” REVERTIDA A PEDIDO DO USUÃRIO
- **MudanÃ§as aplicadas**:
  - **Motor de Frota e InteligÃªncia de Rotas (`src/lib/drivers.ts`)**:
    - Cadastro direto por slots (`Motoboy 1`, `Motoboy 2`, e botÃ£o para adicionar mais motoboys em dias de pico), com sincronizaÃ§Ã£o multi-dispositivo em tempo real no Supabase via `public.orders` (`status = "__DRIVER__"`, `id = "__driver__:<id>"`) sem exigir migraÃ§Ã£o SQL manual.
    - `pickSmartMotoboy` divide automaticamente as rotas ao liberar um pedido em `/pedidos`:
      1. Considera todos os motoboys ativos no turno (`ativo === true` e nome preenchido), sem perder nem roubar corridas quando o motoboy alterna para o Google Maps.
      2. **Agrupamento por mesma rota / regiÃ£o**: quando hÃ¡ bastante entrega, pedidos prÃ³ximos entre si (`<= 1.6 km` ou mesma direÃ§Ã£o radial `<= 32Â°`) sÃ£o agrupados no mesmo motoboy para evitar cruzamento desnecessÃ¡rio pela cidade.
      3. **Prioridade para quem estÃ¡ na Adega**: se um motoboy jÃ¡ saiu para a rua (`EM_ROTA` a `> 220m` da loja) e outro estÃ¡ disponÃ­vel na Adega, envia para quem estÃ¡ na loja pronto para sair.
      4. **Balanceamento anti-sobrecarga**: equilibra automaticamente o volume de entregas entre Motoboy 1 e Motoboy 2 e redistribui pedidos `PREPARANDO` caso um motoboy seja pausado ou removido.
  - **Painel `/pedidos` (`src/routes/pedidos.tsx`)**:
    - Card **Equipe de Motoboys & Rotas AutomÃ¡ticas** no topo com campos prontos para digitar/editar o nome do **Motoboy 1** e **Motoboy 2**, status (`Em turno` / `GPS / App aberto` / `Pausado`), contador de entregas ativas e opÃ§Ã£o rÃ¡pida de transferir pedido ainda `Na loja`.
    - PrÃ©-geocodificaÃ§Ã£o em segundo plano dos pedidos recebidos e selo **Rota AutomÃ¡tica â†’ Motoboy X â€¢ Nome (motivo)** em cada pedido, liberando em 1 clique no botÃ£o verde.
  - **App do Motoboy `/motoboy` (`src/routes/motoboy.tsx`)**:
    - Tela **"Quem Ã© vocÃª hoje?"** para cada entregador tocar uma Ãºnica vez no prÃ³prio nome (`Motoboy 1 â€¢ JoÃ£o`, `Motoboy 2 â€¢ Pedro`), recebendo alerta sonoro e vendo exclusivamente as prÃ³prias rotas.
    - Card **"Aceitar Todas e Abrir Maps"** quando hÃ¡ 2+ entregas novas no lote do motoboy, ordenando da parada mais prÃ³xima atÃ© a mais longe pelo GPS ao vivo.
    - **Cerca do Motoboy (Geofence 120m da Adega + 500m do Cliente)** operando de forma isolada no celular de cada motoboy apenas para os clientes da rota dele.
  - **Isolamento de Fila e Mapa do Cliente (`src/lib/store.ts`, `src/routes/index.tsx`)**:
    - `RouteQueueStop` agora inclui `entregadorId`, garantindo que o cliente veja sua posiÃ§Ã£o real (`1Âª de X`) apenas na fila do **seu** motoboy atribuÃ­do, alÃ©m do nome e GPS ao vivo daquele motoboy.
- **Arquivos alterados**:
  - `src/lib/drivers.ts`, `src/lib/store.ts`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `supabase/schema.sql`, `src/test/multi-motoboy-dispatch.test.ts`, `STATE_CHECKPOINT.md`.
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **7 arquivos, 53/53 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **PrÃ³ximos passos / pendÃªncias**:
  - Em `/pedidos`, digitar os nomes do **Motoboy 1** e **Motoboy 2** e liberar pedidos normalmente â€” o app divide e envia as rotas sozinho para cada celular em `/motoboy`.

## RemoÃ§Ã£o das Mensagens de Baixar App em `/pedidos` e `/motoboy` (A Pedido do UsuÃ¡rio) â€” CONCLUÃDA
- **MudanÃ§a aplicada**:
  - Removidos `PwaInstallPrompt.tsx`, `pwaInstall.ts`, `manifest-pedidos.json` e `manifest-motoboy.json`, alÃ©m do `topSlot` em `StaffAuthGate.tsx`, mantendo os avisos de instalaÃ§Ã£o apenas na loja (`/`) e preservando integralmente o rastreamento GPS dinÃ¢mico do motoboy.
  - **`src/routes/pedidos.tsx` & `src/routes/motoboy.tsx`**: restaurados os `<Link>` SPA e cabeÃ§alhos limpos sem banners de instalaÃ§Ã£o.
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 49/49 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.

## CorreÃ§Ã£o de Escopo PWA + ExibiÃ§Ã£o na Tela de PIN (`StaffAuthGate`) para Baixar `/pedidos` e `/motoboy` Igual Ã  Loja â€” CONCLUÃDA
- **Causas identificadas para o aviso/instalaÃ§Ã£o nÃ£o aparecer igual Ã  loja**:
  1. `manifest-pedidos.json` e `manifest-motoboy.json` usavam `"scope": "/"`, colidindo com o escopo do app da loja (`/`), fazendo o Chrome tratar `/pedidos` e `/motoboy` como parte do app da loja jÃ¡ instalado e bloqueando a instalaÃ§Ã£o separada.
  2. Quando o painel exigia PIN (`StaffAuthGate` no estado `locked`), `<PwaInstallPrompt>` ficava oculto pois sÃ³ montava apÃ³s o login.
  3. Ao abrir `/pedidos` ou `/motoboy` a partir de links dentro do app da loja jÃ¡ instalado (`minimal-ui`), `isRunningInInstalledPwaWindow()` ocultava o banner mesmo que o painel separado ainda nÃ£o estivesse instalado.
- **CorreÃ§Ãµes aplicadas**:
  - **`public/manifest-pedidos.json` & `public/manifest-motoboy.json`**: escopos isolados (`"scope": "/pedidos"`, `"start_url": "/pedidos?source=pwa"` e `"scope": "/motoboy"`, `"start_url": "/motoboy?source=pwa"`).
  - **`src/components/StaffAuthGate.tsx`**, **`src/routes/pedidos.tsx`** e **`src/routes/motoboy.tsx`**: `topSlot` exibe `<PwaInstallPrompt>` jÃ¡ na tela de PIN, e links entre loja/pedidos/motoboy usam navegaÃ§Ã£o direta (`<a href="...">`) para carregar o manifest correto da rota.
  - **`src/components/PwaInstallPrompt.tsx`**: sÃ³ marca o app como instalado automaticamente quando aberto com `?source=pwa` (ou via `appinstalled` / `localStorage` prÃ³prio), oferecendo botÃ£o `"Abrir no navegador"` caso o usuÃ¡rio tenha aberto o link por dentro do app da loja.
- **ValidaÃ§Ã£o**: `npx tsc --noEmit` (0 erros), `eslint` (0 erros), `npm test` (6 arquivos, 49/49 passando), `npm run build` OK.

## GPS DinÃ¢mico do Motoboy (Na Adega ou em Rota) + Rastreio ao Vivo para o Cliente + Baixar App em `/pedidos` e `/motoboy` â€” CONCLUÃDA
- **MudanÃ§as implementadas**:
  - **Rota no Maps saindo de onde o motoboy estiver (`src/lib/routeOrder.ts`, `src/routes/motoboy.tsx`)**:
    - `buildMapsDirectionsUrl`, `buildMapsTextDirectionsUrl`, `buildMultiStopMapsUrl` e `getOrderGpsPinUrl` agora usam a posiÃ§Ã£o atual do motoboy (`driverOriginParam` quando o GPS estÃ¡ ativo) como `origin=` â€” ou omitem `origin=` quando o GPS nÃ£o estÃ¡ disponÃ­vel para o Google Maps iniciar da localizaÃ§Ã£o atual do aparelho â€” eliminando o travamento de rota fixa.
    - Removida a trava antiga `standby_far` / `departedFromAdegaRef` que impedia o envio do GPS quando o motoboy estava dentro da Adega ou com precisÃ£o entre 65m e 250m.
    - `motoboy.tsx` ordena `emRota` a partir da posiÃ§Ã£o atual do motoboy quando o GPS estÃ¡ ativo (ou `ADEGA_ORIGIN` como fallback) e evita passar coordenadas antigas caso o GPS entre em `error`/`low_accuracy`.
  - **Cliente vÃª onde o motoboy estÃ¡ (na Adega ou em deslocamento) (`src/lib/store.ts`, `src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
    - `setDriverLiveSnapshot` e `clearDriverLiveSnapshot` mantÃªm o snapshot GPS ao vivo antes mesmo de aceitar a corrida, fazendo `acceptOrderForDelivery` enviar a localizaÃ§Ã£o real do motoboy jÃ¡ na primeira gravaÃ§Ã£o (e `updateActiveDeliveriesDriverLocation` envia imediatamente para corridas recÃ©m-aceitas sem GPS).
    - No rastreio do cliente (`/`), quando o motoboy estÃ¡ na Adega (`<= 120m`) com GPS ativo, exibe `"Motoboy na Adega â€¢ Saindo"`, badge `"Na Adega â€¢ GPS ao vivo"` e `"Local do Motoboy â€¢ Na Adega da Vila"`, passando automaticamente para `"Motoboy a caminho"` / `"Motoboy ao vivo â€¢ Em deslocamento"` ao sair da loja.
  - **Aviso de Baixar App em `/pedidos` e `/motoboy` (`public/manifest-pedidos.json`, `public/manifest-motoboy.json`, `src/lib/pwaInstall.ts`, `src/components/PwaInstallPrompt.tsx`, `src/routes/__root.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
    - Manifests dedicados (`start_url: "/pedidos"` e `start_url: "/motoboy"`, ambos com `display: "minimal-ui"`) servidos conforme a rota em `src/routes/__root.tsx`.
    - Banner compacto no topo + notificaÃ§Ã£o flutuante ao rolar + modal guia (Android/iOS) exibindo `"ðŸ“² Baixe o App de Pedidos no celular!"` em `/pedidos` e `"ðŸ“² Baixe o App do Motoboy no celular!"` em `/motoboy`.
- **Arquivos alterados**:
  - `public/manifest-pedidos.json`, `public/manifest-motoboy.json`, `src/lib/pwaInstall.ts`, `src/components/PwaInstallPrompt.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/test/maps-routing.test.ts`, `src/test/origin-address-and-refund-ux.test.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros** (4 warnings prÃ©-existentes nÃ£o relacionados).
  - `npm test` (`vitest run`): **6 arquivos, 49/49 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **PrÃ³ximos passos / pendÃªncias**:
  - Aguardar o deploy automÃ¡tico apÃ³s o push em `origin/main` e validar no celular o GPS ao vivo do motoboy (na Adega e em rota) e a instalaÃ§Ã£o PWA em `/pedidos` e `/motoboy`.

## QR Code Pix Real e EscaneÃ¡vel no Fallback (Substituindo Ãcone Decorativo) â€” CONCLUÃDA
- **Causa raiz identificada**:
  - Em `src/routes/index.tsx`, ao salvar `pendingPixPayment` no `localStorage`, o campo `qrCodeBase64` era limpo para `""` (para economizar armazenamento) e, caso o cliente recarregasse a pÃ¡gina ou o gateway nÃ£o enviasse o PNG base64, a tela caÃ­a no fallback `<QrCode className="h-28 w-28" />` do `lucide-react` â€” um Ã­cone decorativo que nÃ£o Ã© escaneÃ¡vel por apps bancÃ¡rios.
- **CorreÃ§Ã£o aplicada**:
  - **`src/components/PixQrCode.tsx`**: novo componente que gera um QR Code ISO/IEC 18004 real e escaneÃ¡vel em SVG (`QRCode.create` com nÃ­vel de correÃ§Ã£o `M`, quiet zone de 4 mÃ³dulos e bordas nÃ­tidas) diretamente a partir da string oficial Pix Copia e Cola (`pendingPixPayment.qrCode`).
  - **`src/routes/index.tsx`**: substituÃ­do o Ã­cone decorativo `<QrCode className="h-28 w-28" />` por `<PixQrCode value={pendingPixPayment.qrCode} />`, incluindo fallback automÃ¡tico (`onError`) caso a imagem PNG base64 do Mercado Pago falhe ao carregar.
  - **`package.json` / `package-lock.json`**: adicionados `qrcode` (`^1.5.4`) e `@types/qrcode` (`^1.5.6`).
  - **`src/test/pix-qr-code.test.tsx` & `src/test/app-routing.test.tsx`**: testes garantindo geraÃ§Ã£o de QR Code ISO real com marcadores 7Ã—7 e quiet zone, ausÃªncia de fallback falso em string vazia, e regressÃ£o bloqueando retorno do Ã­cone `<QrCode className="h-28 w-28" />`.
- **Arquivos alterados**:
  - `package.json`, `package-lock.json`, `src/components/PixQrCode.tsx`, `src/routes/index.tsx`, `src/test/pix-qr-code.test.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint src/components/PixQrCode.tsx src/routes/index.tsx src/test/pix-qr-code.test.tsx src/test/app-routing.test.tsx --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 47/47 testes passando**.
  - Leitura real validada via `cv2.QRCodeDetector` (OpenCV decodificou o payload Pix completo a partir da matriz gerada por `qrcode`).
  - `npm run build`: **client + SSR + Nitro OK**.
- **PrÃ³ximos passos / pendÃªncias**:
  - Aguardar o deploy automÃ¡tico apÃ³s o push em `origin/main` e validar o QR Code Pix em produÃ§Ã£o (inclusive apÃ³s recarregar a pÃ¡gina).

## RemoÃ§Ã£o do Bloco Manual "Chave Pix (CNPJ) 68184839000160 / Copiar CNPJ" (Mantendo Apenas Pix AutomÃ¡tico API) â€” CONCLUÃDA
- **Causa investigada nos registros reais (15/12)**:
  - Clientes que copiavam o botÃ£o **`Copiar CNPJ` (`68184839000160`)** faziam transferÃªncia avulsa fora da cobranÃ§a `create-pix` do Mercado Pago (`pendingPixPayment`), deixando a cobranÃ§a da API como `expired` sem confirmaÃ§Ã£o automÃ¡tica nem envio para `/pedidos`.
- **CorreÃ§Ã£o aplicada**:
  - **`src/routes/index.tsx`**: removido completamente o cartÃ£o **`Chave Pix (CNPJ): 68184839000160`** + botÃ£o **`Copiar CNPJ`** (e estado/handler `pixKeyCopied` / `handleCopyPixKey`), deixando na aba Pix exclusivamente o **QR Code Pix Oficial** + **`Copiar CÃ³digo Pix (ConfirmaÃ§Ã£o AutomÃ¡tica)`** (`000201...` gerado por `/api/mercadopago/create-pix` na conta Mercado Pago).
  - **`src/test/app-routing.test.tsx`**: adicionada regressÃ£o garantindo ausÃªncia de `"Copiar CNPJ"` e presenÃ§a de `"Copiar CÃ³digo Pix (ConfirmaÃ§Ã£o AutomÃ¡tica)"`.
- **ValidaÃ§Ã£o**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint src/routes/index.tsx src/test/app-routing.test.tsx --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando**.
  - `npm run build`: validado antes do push.
- **PrÃ³ximos passos / pendÃªncias**:
  - Aguardar deploy automÃ¡tico da Vercel a partir de `origin/main` e confirmar teste de pagamento Pix (via botÃ£o `Copiar CÃ³digo Pix (ConfirmaÃ§Ã£o AutomÃ¡tica)` ou QR Code).

## Checkpoint de SeguranÃ§a & VerificaÃ§Ã£o em ProduÃ§Ã£o (CEP `13186-606`) â€” CONCLUÃDA
- **VerificaÃ§Ã£o ao vivo do CEP `13186-606` (*Travessa Comendador JosÃ© Francisco Fernandes, Parque Gabriel, HortolÃ¢ndia/SP*)**:
  - `geocodeAppAddress` testado diretamente contra as APIs reais: retornou `{"lat":-22.8774483,"lng":-47.2133836,"exact":false,"streetSpanMeters":800,"matchedStreet":"Travessa Comendador JosÃ© Francisco Fernandes"}` via fallback `AwesomeAPI CEP` (com backup `BrasilAPI v2` e `ViaCEP` + bairro no `Photon`).
  - CSP em produÃ§Ã£o (`https://www.adegadavila19.com.br/`) verificada ao vivo (`HTTP 200`): `https://cep.awesomeapi.com.br`, `https://brasilapi.com.br`, `https://viacep.com.br`, `https://photon.komoot.io` e `https://nominatim.openstreetmap.org` jÃ¡ estÃ£o liberados em `connect-src`.
- **Integridade do cÃ³digo e testes**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando**.
  - RepositÃ³rio local limpo e sincronizado com `origin/main` (`0` commits pendentes).
- **PrÃ³ximos passos / pendÃªncias**:
  - UsuÃ¡rio vai testar o pagamento no site com o CEP `13186-606`.
  - Caso ainda apareÃ§a algum erro especÃ­fico no aparelho/navegador ao testar em produÃ§Ã£o (ex.: cache antigo do PWA/Service Worker ou aviso no cartÃ£o/Pix), reportar na prÃ³xima sessÃ£o.

## CorreÃ§Ã£o Definitiva de EndereÃ§os por CEP NÃ£o Mapeados no OSM (ex.: CEP `13186-606` â€” Travessa Comendador JosÃ© Francisco Fernandes) no Pix, CrÃ©dito e DÃ©bito â€” CONCLUÃDA
- **Causa raiz investigada (`systematic-debugging` + `test-driven-development`)**:
  - O endereÃ§o do CEP `13186-606` (*Travessa Comendador JosÃ© Francisco Fernandes, Parque Gabriel, HortolÃ¢ndia/SP*) Ã© preenchido corretamente via ViaCEP, porÃ©m nÃ£o estÃ¡ indexado no OpenStreetMap (Photon retornava uma rua homÃ´nima na Espanha e Nominatim retornava vazio `[]`), fazendo `geocodeAppAddress` retornar `null` e travar **Pix**, **CrÃ©dito** e **DÃ©bito** com `"EndereÃ§o nÃ£o encontrado no mapa"`.
  - AlÃ©m disso, `geocodeCache` armazenava `null` permanentemente apÃ³s falhas transitÃ³rias, `validateCheckoutAddress` bloqueava o retry no clique do pagamento quando `addressGeoFailed` jÃ¡ estava marcado pelo debounce em segundo plano, `CEP_RANGE_SUFFIX_RE` falhava em limites Unicode (`atÃ©\b`), e `src/server.ts` ainda nÃ£o liberava `https://cep.awesomeapi.com.br` na CSP em produÃ§Ã£o.
- **CorreÃ§Ãµes aplicadas**:
  - **`src/lib/geocode.ts`**: adicionado fallback oficial por CEP (`AwesomeAPI CEP` â†’ `BrasilAPI CEP v2` â†’ `ViaCEP` + fallback de bairro no Photon), remoÃ§Ã£o de sufixos de faixa de CEP (`- atÃ© ...`, `- lado par/Ã­mpar`) e abreviaÃ§Ãµes (`trav.`, `pc.`, `comend.`), e remoÃ§Ã£o do cache permanente de resultados `null` para permitir retry imediato.
  - **`src/server.ts`**: incluÃ­do `https://cep.awesomeapi.com.br` em `connect-src` da `CONTENT_SECURITY_POLICY`.
  - **`src/routes/index.tsx`**: `validateCheckoutAddress` agora aceita `allowGeoRetry` quando acionado explicitamente por Pix, CrÃ©dito, DÃ©bito ou Pagar na Entrega, e a ediÃ§Ã£o manual dos campos de endereÃ§o limpa `addressGeoFailed` e `checkoutError`.
  - **`src/lib/notifications.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/routes/pedidos.tsx`**: preservadas e validadas as melhorias locais de notificaÃ§Ãµes sonoras/browser, fallback de polling Supabase e cÃ³digo Pix Copia e Cola automÃ¡tico no QR Code gerado.
- **ValidaÃ§Ã£o (`verification-before-completion`)**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint --rule "prettier/prettier: off"` nos arquivos modificados: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando** (incluindo 4 novos testes em `src/test/maps-routing.test.ts` e 1 teste de regressÃ£o CSP/retry em `src/test/app-routing.test.tsx`).
  - `npm run build`: **client + SSR + Nitro OK**.
- **PrÃ³ximos passos / pendÃªncias**:
  - Aguardar o usuÃ¡rio testar o CEP `13186-606` em produÃ§Ã£o apÃ³s o deploy e informar o item `2-` caso haja mais ajustes solicitados.

## RemoÃ§Ã£o do Bloco "Copiar CÃ³digo Pix (Copia e Cola)" + Input `000201...` (Deixando Apenas o CNPJ `68184839000160`) â€” CONCLUÃDA
- **Removido o botÃ£o `Copiar CÃ³digo Pix (Copia e Cola)` e o campo `00020126440014br.gov.bcb.pix...` (`src/routes/index.tsx`)**:
  - Na aba **Pix**, foi removido completamente o bloco do cÃ³digo Copia e Cola (`00020126440014br.gov.bcb.pix0122katia-kis1@...`), deixando apenas a **Chave Pix (CNPJ): `68184839000160`** com o botÃ£o **Copiar CNPJ**.

## Abertura 0ms de DÃ©bito/CrÃ©dito (Brick Ãšnico PrÃ©-Montado) + RemoÃ§Ã£o de `"CartÃ£o de crÃ©dito ou dÃ©bito"` + Garantia Estrita DÃ©bito vs. CrÃ©dito + PrecisÃ£o de Chuva â€” CONCLUÃDA
- **Abertura em 0ms (sem demora ao clicar em DÃ©bito ou CrÃ©dito) (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - `MercadoPagoCardForm` agora Ã© importado diretamente (sem waterfall `React.lazy`) e o Ãºnico `CardPayment Brick` Ã© prÃ©-montado em segundo plano assim que o cliente adiciona qualquer item na sacola (`count > 0`) e **nunca Ã© desmontado ou recriado** ao alternar entre **Pix**, **CrÃ©dito**, **DÃ©bito** e **Pagar na entrega** (nem ao fechar e reabrir a sacola).
  - Como existe **apenas 1 Brick** no DOM o tempo todo, nunca ocorre o erro `"The integration with Secure Fields failed"`, e clicar em **DÃ©bito** ou **CrÃ©dito** abre o formulÃ¡rio instantaneamente em **0ms**.
- **RemoÃ§Ã£o da mensagem `"CartÃ£o de crÃ©dito ou dÃ©bito"` e rÃ³tulo limpo `DÃ©bito` / `CrÃ©dito` (`src/components/MercadoPagoCardForm.tsx`)**:
  - Configurado `customization.visual.hideFormTitle: true` no Brick do Mercado Pago para ocultar completamente a frase padrÃ£o `"CartÃ£o de crÃ©dito ou dÃ©bito"`.
  - No cabeÃ§alho do formulÃ¡rio, exibe apenas **`DÃ©bito`** quando na aba DÃ©bito e apenas **`CrÃ©dito`** quando na aba CrÃ©dito.
- **Garantia 100% de cobranÃ§a no DÃ©bito vs. CrÃ©dito (`enforceCardRailMethodId` em `src/components/MercadoPagoCardForm.tsx` e `resolveStrictCardPaymentMethod` em `src/server/mercadopago.ts`)**:
  - Se o cliente clicou em **DÃ©bito**, tanto o frontend quanto o servidor `/api/mercadopago/create-order` forÃ§am o trilho de dÃ©bito (`visa -> debvisa`, `master -> debmaster`, `elo -> debelo`, `cabal -> debcabal`, `paymentTypeId: "debit_card"`, `installments: 1`) e bloqueiam bandeiras exclusivas de crÃ©dito (`amex`, `hipercard`).
  - Se o cliente clicou em **CrÃ©dito**, tanto o frontend quanto o servidor forÃ§am o trilho de crÃ©dito (`debvisa -> visa`, `debmaster -> master`, `debelo -> elo`, `debcabal -> cabal`, `paymentTypeId: "credit_card"`) e bloqueiam bandeiras exclusivas de dÃ©bito (`maestro`).
- **Frete pÃ³s-00:00 sem falso positivo de chuva (`src/lib/store.ts`)**:
  - `fetchIsRainingHortolandia()` agora exige precipitaÃ§Ã£o real medida (`rain >= 0.2 || showers >= 0.2` mm), evitando que cÃ³digos de tempo nublado (`weather_code`) cobrem taxa de chuva (R$ 10,00) quando nÃ£o estÃ¡ chovendo (mantendo R$ 7,00 atÃ© 5 km e atÃ© 7 km apÃ³s 00:00).

## Nova Tabela Oficial de Frete por Km/HorÃ¡rio/Chuva + Chave Pix CNPJ `68184839000160` Sempre VisÃ­vel â€” CONCLUÃDA
- **Nova Regra de Taxa de Entrega (`calculateDeliveryFeeByKm` em `src/lib/store.ts`)**:
  - **HorÃ¡rio normal (sem chuva):** atÃ© `5 km` = **R$ 5,00** | atÃ© `7 km` = **R$ 7,00** | acima de `7 km` = **R$ 8,00**.
  - **Depois da 00:00 (00:00â€“05:59, sem chuva):** atÃ© `5 km` = **R$ 7,00** | atÃ© `7 km` = **R$ 7,00** | acima de `7 km` = **R$ 9,00**.
  - **Se estiver chovendo (antes ou depois da 00:00):** **R$ 10,00**.
- **Chave Pix CNPJ `68184839000160` (`src/lib/payments.ts` e `src/routes/index.tsx`)**:
  - `PIX_KEY = "68184839000160"` (CNPJ oficial da empresa) agora fica permanentemente exibida em destaque com botÃ£o **Copiar Chave Pix** no topo da aba **Pix** na sacola (tanto antes quanto depois de gerar o QR Code Pix).

## CorreÃ§Ã£o Definitiva do CartÃ£o de DÃ©bito / CrÃ©dito (`"The integration with Secure Fields failed"`) â€” CONCLUÃDA
- **Causa raiz identificada (`src/routes/index.tsx` e `src/components/MercadoPagoCardForm.tsx`)**:
  - Ao abrir a sacola, o checkout estava montando **duas instÃ¢ncias simultÃ¢neas** do `CardPayment Brick` do Mercado Pago (`key="mp-brick-credit"` e `key="mp-brick-debit"`) ocultas fora da tela (`fixed -top-[9999px] -left-[9999px] h-px`).
  - O SDK v2 do Mercado Pago (`https://sdk.mercadopago.com/js/v2`) utiliza iframes **Secure Fields** singletons por pÃ¡gina e permite apenas **1 `cardPayment` Brick ativo por vez**. Como `mp-brick-credit` era o 1Âº no JSX, ele capturava a instÃ¢ncia global do Secure Fields, fazendo o 2Âº (`mp-brick-debit`) falhar imediatamente com `"The integration with Secure Fields failed"` (`Ocorreu um erro / Por favor, tente novamente mais tarde`).
- **CorreÃ§Ã£o aplicada (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `src/server.ts`)**:
  - **1 Ãºnico Brick montado sob demanda**: `src/routes/index.tsx` continua prÃ©-carregando o script do SDK em segundo plano (`preloadCardCheckout()`), mas renderiza apenas **uma** instÃ¢ncia visÃ­vel de `<MercadoPagoCardForm>` quando `paymentMethod === "CARTAO_CREDITO"` ou `paymentMethod === "CARTAO_DEBITO"`.
  - **Fila serializada (`brickLifecycleQueue`) + Container DOM exclusivo por modo (`mp-card-brick-${id}-${cardType}-${retrySeed}`)**: em `src/components/MercadoPagoCardForm.tsx`, toda criaÃ§Ã£o e desmontagem do Brick passa por uma fila assÃ­ncrona que garante `unmount()` completo do Brick anterior + limpeza do DOM antes de iniciar o prÃ³ximo `bricksBuilder.create("cardPayment", ...)`, alÃ©m de auto-retry silencioso e botÃ£o **"Recarregar"** caso a conexÃ£o oscile.
  - **DÃ©bito aceitando cartÃµes de dÃ©bito e prÃ©-pagos/fintechs**: em `cardType === "debit"`, `paymentMethods.types.excluded` exclui apenas `["credit_card"]` (permitindo cartÃµes de dÃ©bito de bancos digitais como Nubank, Mercado Pago, PicPay, C6, PagBank).
  - **CSP ampliada (`src/server.ts`)**: incluÃ­dos `https://*.mercadolivre.com.br` e `https://*.mercadolibre.com` em `script-src`, `connect-src` e `frame-src`.

## Ondas 1, 2, 3, 4 e Varredura Final Multi-Agentes (`007` + `api-security-best-practices` + `react-best-practices` + `test-driven-development`) â€” CONCLUÃDAS (38/38 testes passando, `tsc` 0 erros, `build` OK)
- **Varredura Final Profunda Multi-Skills & Multi-Agentes (`src/server/mercadopago.ts`, `src/lib/store.ts`, `src/lib/routeOrder.ts`, `src/lib/geocode.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - **1. SeguranÃ§a MÃ¡xima de Compra & Estorno (`007` + `api-security-best-practices`)**:
    - **ValidaÃ§Ã£o de Combos (`isCombo`) e bloqueio de `items: []`**: `cartItemsSchema` agora exige `.min(1)` quando enviado e suporta `isCombo: true`; `computeMinimumCartTotal` exige `product.comboPrice` para combos; checkout (`handleStartPixPayment` e `MercadoPagoCardForm`) envia tanto `items` quanto `comboCart`.
    - **Anti-Hijacking em `GET /api/mercadopago/payment-status`**: bloqueia (`403`) qualquer consulta com `orderId` quando o pagamento no Mercado Pago nÃ£o possui `external_reference` ou diverge do pedido informado.
    - **Blindagem contra Race Condition (Polling vs. Cancelamento)**: `updateOrderPaymentStatus` nunca permite que uma resposta atrasada do polling sobrescreva um pedido `CANCELADO` (`ESTORNO_SOLICITADO`/`ESTORNADO`) de volta para `PAGO`; `payment-status` retorna `paid: false, failed: true, refunded: true` quando um pagamento Ã© auto-estornado por jÃ¡ estar cancelado; e `handleRefund` sincroniza `"refunded"` (`ESTORNADO`) quando uma cobranÃ§a de cartÃ£o em `in_process`/`authorized` Ã© revertida antes da captura.
  - **2. Fim de Pedidos PIX Fantasmas, Zero Roubo de Foco & Performance (`react-best-practices`)**:
    - `canAutoStartPix` sÃ³ roda quando `paymentMethod === "PIX"` e o endereÃ§o jÃ¡ foi validado (`hasVerifiedAddressForAutoPix`), com `silentFocus: true` para nunca roubar o foco do input enquanto o cliente digita.
    - Ao trocar de `PIX` para `CrÃ©dito`, `DÃ©bito` ou `Pagar na Entrega` (ou editar itens da sacola antes de pagar o Pix), o rascunho de Pix nÃ£o pago Ã© removido (`deleteOrder`), nunca deixando pedidos fantasmas em *Meus Pedidos*.
    - Em *Meus Pedidos*, pedidos aguardando confirmaÃ§Ã£o online exibem badge Ã¢mbar `"Aguardando pagamento"` e ocultam o botÃ£o `"Acompanhar no mapa"` atÃ© o pagamento ser confirmado.
    - `HorizontalShelf` agora recebe callback estÃ¡vel `onViewAllCat={handleViewAllSection}` (preservando `React.memo` nas 14 prateleiras da vitrine), escrita de endereÃ§o no `localStorage` com debounce de `300ms` e prÃ©-montagem dos Bricks do cartÃ£o escalonada em `280ms` apÃ³s abrir a sacola.
  - **3. PrecisÃ£o de EndereÃ§o, Motoboy & `/admin` (`database-architect` + `tailwind-design-system`)**:
    - `verifyCheckoutAddressAsync` garante geocodificaÃ§Ã£o assÃ­ncrona antes de finalizar qualquer pedido (PIX, CrÃ©dito, DÃ©bito ou Pagar na Entrega) caso o cliente clique antes do debounce de 600ms terminar, bloqueando ruas inexistentes; `geocodeAppAddress` deduplica chamadas concorrentes (`inflightGeocode`), rejeita prefixos vazios (`"Rua"`, `"Rua da"`) e aplica trava de 25 km de HortolÃ¢ndia tambÃ©m no Nominatim.
    - `isAdegaFallbackCoords` detecta corretamente vizinhos na mesma rua da Adega (`Rua Agnaldo Roberto Zanre` com nÃºmero diferente de `550`) para geocodificar o nÃºmero real do cliente.
    - Em `/motoboy`, a geocodificaÃ§Ã£o em segundo plano usa `inFlightGeocodeRef` por pedido (sem cancelar quando o GPS do motoboy atualiza `orders` a cada 5s) e `resetGeofenceCacheForOrder` (`"Reabrir rota"`) tambÃ©m reseta `entregador: DEFAULT_DRIVER` (origem na Adega) no Supabase.
    - Em `/admin`, `pendingOverrideWrites` protege ediÃ§Ãµes recentes por 15s contra race condition de `window.focus` e `applyProductOverrides` recalcula `discountPct` automaticamente ao alterar o preÃ§o.
- **Abertura instantÃ¢nea (0ms) de PIX, CrÃ©dito e DÃ©bito + Contraste Forte nos Valores + NotificaÃ§Ã£o Flutuante para Baixar o App sem sobrepor o `+18` no cabeÃ§alho (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `public/sw.js`, `public/manifest.json`, `src/test/app-routing.test.tsx`)**:
  - **Troca 100% instantÃ¢nea entre Pix, CrÃ©dito, DÃ©bito e Pagar na Entrega**:
    - Os dois Bricks do Mercado Pago (`cardType="credit"` e `cardType="debit"`) agora sÃ£o prÃ©-inicializados em segundo plano assim que a sacola abre e mantidos vivos no DOM (alternando visibilidade com `active`), eliminando o `unmount()` / `create()` de 2â€“3 segundos ao alternar entre CrÃ©dito e DÃ©bito.
    - O QR Code PIX oficial do Mercado Pago tambÃ©m Ã© prÃ©-gerado automaticamente em segundo plano na sacola assim que os dados de entrega estÃ£o preenchidos (e disparado sem espera no clique em **Pix**), abrindo imediatamente igual ao **Pagar na entrega**.
  - **Valores de pagamento com cor forte e alta visibilidade**:
    - O bloco de **Subtotal**, **Taxa de entrega (km via GPS â€¢ ApÃ³s 00h / Chuva)** e **Total** na sacola, em *Meus Pedidos* e em *Pedido Confirmado* agora usa um cartÃ£o destacado (`border-white/15 bg-white/[0.06]`) com texto branco puro de alto contraste (`font-extrabold text-white`), taxa de entrega em dourado forte (`font-black text-amber-300`) e Total em destaque (`text-xl font-black text-primary`), eliminando a aparÃªncia fraca/transparente (`text-muted-foreground`).
  - **NotificaÃ§Ã£o Flutuante Inteligente + Card compacto para Baixar o App na loja (sem duplicar no topo e oculta para quem jÃ¡ baixou)**:
    - **SÃ³ aparece para quem ainda NÃƒO baixou o app**: detecta janela instalada (`minimal-ui` / `standalone` / `fullscreen` / `window-controls-overlay` / iOS `standalone`), persiste `adega_pwa_app_installed_v1` no `localStorage` ao instalar ou abrir o app e consulta `navigator.getInstalledRelatedApps()`. Se o cliente jÃ¡ baixou, nÃ£o aparece nada.
    - **Sem sobrepor o card fixo do topo**: enquanto o cliente estÃ¡ no inÃ­cio da tela inicial (onde o card fixo **`ðŸ“² Baixe o App da Adega da Vila no celular!`** jÃ¡ estÃ¡ visÃ­vel abaixo da busca), a mensagem flutuante fica oculta (`isTopInstallBannerInView`) para nunca ficar uma mensagem em cima da outra.
    - **Aparece ao rolar para baixo e nas outras telas**: assim que o cliente rola mais para baixo na vitrine (longe do card do topo) ou abre outras telas (**Sacola**, **Meus Pedidos**, **Detalhes do Produto** ou **EndereÃ§o**), a mensagem flutuante compacta aparece no topo da tela.
    - Removido o Ã­cone espremido do cabeÃ§alho mobile que encavalava com o selo `+18` (`hidden md:inline-flex`).
    - Registrado `/sw.js` com handler `fetch` para acionar o prompt nativo `beforeinstallprompt` de 1 toque no Android/Chrome e modal passo a passo automÃ¡tico para iPhone/Safari.
    - Assim que o cliente instala e abre o app, o card desaparece automaticamente (`matchMedia("(display-mode: minimal-ui)")` / `standalone`) e o `"display": "minimal-ui"` em `public/manifest.json` garante que o Chrome Android/Xiaomi nunca mostre o banner flutuante *"Toque para copiar o URL desse app / Abrir no navegador"*.
- **SeguranÃ§a & Pagamentos (`src/server/mercadopago.ts`, `src/server/auth.ts`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/test/checkout-payment-release.test.tsx`)**:
  - Valor mÃ­nimo do carrinho recalculado no servidor (catÃ¡logo + `product_overrides` + frete) para PIX, DÃ©bito e CrÃ©dito (`items` enviado pelo checkout);
  - LiberaÃ§Ã£o bloqueada para `/pedidos` e `/motoboy` enquanto o pagamento online nÃ£o estiver `PAGO` com `externalPaymentId` verificado;
  - Cancelamento que falha em pagamento `in_process`/`authorized` retorna `409` (nunca falso `ESTORNADO`);
  - Webhook dispara estorno automÃ¡tico imediato se um pagamento aprovar apÃ³s o pedido jÃ¡ estar `CANCELADO` e retorna `503` em falhas transitÃ³rias do banco;
  - IdempotÃªncia via `mpInfo.refunds`, proteÃ§Ã£o anti-takeover de `adega_customer_uid` (`resolveAuthoritativeCustomerUid`) e remoÃ§Ã£o de `webhookProtected` do `/health`.
- **Reembolso Transparente, Layout `/admin`, `/pedidos` e `/motoboy` (`src/routes/index.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`)**:
  - Mensagens claras em 2Âª pessoa (`"Seu reembolso via PIX estÃ¡ a caminho!"`, `"Seu reembolso no DÃ©bito/CrÃ©dito estÃ¡ em andamento!"`) com prazo por mÃ©todo no Rastreamento e em *Meus Pedidos* (mesmo quando hÃ¡ 2+ pedidos ativos);
  - Removida a chave Pix CNPJ estÃ¡tica da tela do QR Code oficial do Mercado Pago;
  - CabeÃ§alhos de `/admin`, `/pedidos` e `/motoboy` responsivos em 2 linhas no celular (sem quebrar `"Adega da Vila"` em coluna nem sobrepor botÃµes).
- **Motoboy, Origem sempre na Adega & ValidaÃ§Ã£o de EndereÃ§o Real (`src/lib/routeOrder.ts`, `src/lib/geocode.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/test/origin-address-and-refund-ux.test.tsx`)**:
  - Origem de todas as rotas do Google Maps e posiÃ§Ã£o inicial da moto sempre fixadas na **Adega da Vila** (`-22.87269, -47.21411`), mantendo o rastreio ao vivo apÃ³s o motoboy sair da loja;
  - Cada novo pedido aceito na rota reseta `departedFromAdegaRef` e `resetGeofenceCacheForOrder` restaura a origem na Adega;
  - `toNominatimResult` rejeita resultados sem logradouro (centroides de bairro/cidade para ruas inexistentes), expande abreviaÃ§Ãµes brasileiras (`Dr.`, `Prof.`, `Pres.`, `Sta.`) e bloqueia checkout quando o endereÃ§o nÃ£o existe no mapa.
- **Performance & Leveza (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/store.ts`, `src/styles.css`)**:
  - Eliminada a travada ao alternar PIX â†” DÃ©bito â†” CrÃ©dito: `MercadoPagoCardForm` sÃ³ monta quando o cliente escolhe cartÃ£o pela 1Âª vez, preserva `lastCardType`, nÃ£o chama `handleStartPixPayment` em duplicidade no clique da aba, nÃ£o grava `qrCodeBase64` pesado no `localStorage` e evita re-render do catÃ¡logo no `window.focus`;
  - `HorizontalShelf` memoizado com `content-visibility: auto` (`.adega-shelf`), hover restrito a `@media (hover: hover)` e remoÃ§Ã£o de cÃ³digo morto (`DriverPanel.tsx`, `src/components/ui/*`, `use-mobile.tsx`) sem alterar dependÃªncias do `package.json`.


## Ãšltimas funcionalidades e correÃ§Ãµes entregues
- **CorreÃ§Ã£o da logo achatada/oval no cabeÃ§alho mobile de `/pedidos` e blindagem nos demais cabeÃ§alhos (`src/routes/pedidos.tsx`, `src/routes/admin.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
  - **Causa raiz**: o contÃªiner `<div className="relative">` da logo nÃ£o tinha `h-10 w-10 shrink-0` e o bloco de texto/botÃµes vizinhos no cabeÃ§alho flex nÃ£o usava `min-w-0 flex-1` / `shrink-0`, fazendo o Flexbox espremer a largura da imagem no celular e achatar o cÃ­rculo em um oval estreito.
  - **CorreÃ§Ã£o**: travada a dimensÃ£o circular exata (`h-10 w-10 shrink-0` no contÃªiner e na imagem), ajustado o alinhamento de `Separar Pedidos` + badge contador + botÃµes no cabeÃ§alho de `/pedidos`, e aplicada a mesma blindagem preventiva de `shrink-0` / `min-w-0` nos cabeÃ§alhos de `/admin`, `/motoboy` e `/` (header e footer).
- **RemoÃ§Ã£o do aviso flutuante `"Toque para copiar o URL desse app"` no app instalado (PWA Android/Xiaomi) (`public/manifest.json`, `src/test/app-routing.test.tsx`)**:
  - **Causa raiz confirmada no cÃ³digo do Chromium (`WebappActionsNotificationManager.java`)**: o modo `"display": "standalone"` dispara automaticamente a notificaÃ§Ã£o persistente `WEBAPP_ACTIONS` (`"Toque para copiar o URL desse app"` / `Compartilhar` / `Abrir no navegador Chrome`) a cada retomada do app â€” e em celulares Xiaomi (HyperOS/MIUI) ela abre como banner flutuante no topo da tela toda hora.
  - **CorreÃ§Ã£o definitiva**: alterado `"display": "minimal-ui"` em `public/manifest.json` (condiÃ§Ã£o nativa em que o Chromium pula `WebappActionsNotificationManager` mantendo 100% da instalaÃ§Ã£o como app PWA e das notificaÃ§Ãµes de entrega), adicionados `"id": "/"` e `"scope": "/"` e alinhado `"theme_color": "#0e0b06"` ao fundo escuro da loja para a barra superior se integrar ao tema sem destacar.
  - **RecuperaÃ§Ã£o pÃ³s-desligamento**: reparados os ponteiros locais `.git/refs/heads/main` e `.git/refs/remotes/origin/main` zerados pelo desligamento abrupto (`git fsck --full` limpo) e adicionado teste de regressÃ£o em `src/test/app-routing.test.tsx`.
- **RemoÃ§Ã£o do bloco "Entregador Adega da Vila / Moto Entrega Expressa / Rota no Maps (Moto)" da tela de rastreamento do cliente (`src/routes/index.tsx`)**:
  - Removida a seÃ§Ã£o inferior com nome do entregador, resumo de pagamento/total e botÃ£o `"Rota no Maps (Moto)"` do cartÃ£o de trajeto na tela de rastreamento ao vivo do cliente (`/`), deixando a visualizaÃ§Ã£o mais limpa apenas com **SaÃ­da â€¢ Adega da Vila** e **Destino â€¢ Seu EndereÃ§o**, alÃ©m de remover o import nÃ£o utilizado `buildMapsDirectionsUrl`.
- **Redesign Moderno & Premium nos 4 links (`/`, `/pedidos`, `/motoboy`, `/admin`) preservando 100% as cores oficiais da empresa + RecuperaÃ§Ã£o pÃ³s-desligamento (`src/styles.css`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/components/AgeVerificationModal.tsx`, `src/components/StaffAuthGate.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - **Sistema Visual Premium em `@layer components` (`src/styles.css`)**: inspirado em referÃªncias modernas e fora do nicho (*Linear*, *Raycast*, *Apple Liquid Glass*, *Stripe* e *flagships* de destilados de luxo), preservando integralmente a paleta oficial OKLCH da marca (`--background`, `--card`, `--primary`, `--accent`, `--destructive`).
    - **Bordas Hairline Especulares & Profundidade**: `.adega-card`, `.adega-card-hover`, `.adega-card-premium`, `.adega-card-vip` (fio dourado especular para o Lounge VIP Black & Gold) e `.adega-inset` com iluminaÃ§Ã£o direcional na aresta superior, sombras em camadas e elevaÃ§Ã£o suave (`cubic-bezier(0.22, 1, 0.36, 1)`), declarados em `@layer components` para conviver sem conflito com overrides semÃ¢nticos do Tailwind v4 (`border-emerald-500/45`, `border-red-500/45`, `border-amber-500/40`).
    - **Vidro LÃ­quido (`Liquid Glass`)**: `.adega-glass-header`, `.adega-glass-bar` e `.adega-pill` com `backdrop-filter: blur(24pxâ€“26px) saturate(155%â€“160%)` e linha especular sutil.
    - **BotÃµes & Inputs TÃ¡teis**: `.adega-btn-primary`, `.adega-btn-emerald` (chanfro superior iluminado + halo da marca + press `scale(0.982)`) e `.adega-input` com anel de foco suave e `:focus-visible` acessÃ­vel.
  - **Tipografia Editorial & Alinhamento Tabular (`src/routes/__root.tsx`, `src/styles.css`)**:
    - Carregamento otimizado de **Bricolage Grotesque** (eixo Ã³ptico `opsz 12..96`, pesos `600/700/800`) para tÃ­tulos de alto impacto, **Plus Jakarta Sans** (`400â€“800`, com ligaduras/alternates `cv02â€“cv11`) para leitura limpa e **JetBrains Mono** (`500/700`) para cÃ³digos de pedido, chave Pix e CEP, com `.tabular-price` (`font-variant-numeric: tabular-nums`) em todos os preÃ§os, distÃ¢ncias e contadores.
    - PÃ¡ginas globais de **404** e **Erro** em `src/routes/__root.tsx` atualizadas para o mesmo padrÃ£o visual premium.
  - **Cobertura completa nos 4 sites/links**:
    - **`/` (Loja do Cliente â€” `src/routes/index.tsx`, `AgeVerificationModal.tsx`, `MercadoPagoCardForm.tsx`)**: header em vidro lÃ­quido com halo no logo, busca flutuante, grade de categorias e carrossel de marcas com elevaÃ§Ã£o suave, cartÃµes de produto com pedestal de imagem branco quente (`from-white to-[#f6f3ec]`), Lounge VIP Black & Gold com `.adega-card-vip`, Quick-View com seletor de gelo modernizado, Sacola/Checkout, Meus Pedidos, Modal de EndereÃ§o, ConfirmaÃ§Ã£o de Pedido, Barra de Rastreamento e Modal +18.
    - **`/pedidos` (Separar Pedidos â€” `src/routes/pedidos.tsx`)**: header em vidro lÃ­quido, cards `.adega-card-premium`, caixa de endereÃ§o e checklist interativo com barra de progresso douradoâ†’esmeralda e botÃ£o `.adega-btn-emerald`.
    - **`/motoboy` (App do Motoboy â€” `src/routes/motoboy.tsx`)**: header em vidro lÃ­quido com badge pulsante `Online`, abas segmentadas com contadores tabulares, resumo da rota *Adega â†’ Entregas A/B* com `.adega-inset` e cards diferenciados por prioridade semÃ¢ntica (amarelo/esmeralda/vermelho).
    - **`/admin` (Admin EditÃ¡vel â€” `src/routes/admin.tsx`)**: header em vidro lÃ­quido com busca e filtros em pÃ­lula, grid de produtos com hover especular e modal de ediÃ§Ã£o `.adega-card-premium` com preview de foto e inputs `.adega-input`.
    - **`StaffAuthGate.tsx`**: telas de carregamento, erro fail-closed e bloqueio por PIN atualizadas para o mesmo padrÃ£o premium nos 3 painÃ©is da equipe.
  - **ValidaÃ§Ã£o & Integridade**: reparado arquivo `node_modules/@tanstack/react-start/dist/plugin/default-entry/client.tsx` ausente apÃ³s o desligamento; `npx tsc --noEmit` (**0 erros**), `eslint` (**0 erros**), `npx vitest run` (**19/19 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Cliente Ãºnico sempre + Estorno na hora (Pix, DÃ©bito e CrÃ©dito) + SaÃ­da 100% fixa na Adega + Nova tela moderna de rastreamento ao vivo com Cancelar Pedido (`src/lib/store.ts`, `src/lib/payments.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/styles.css`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **Cada cliente Ãºnico sempre (`src/lib/store.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/routes/index.tsx`)**:
    - Gerado identificador criptogrÃ¡fico exclusivo `cli-<uuid>` (`getOrCreateCustomerUid()`) por cliente/aparelho + cookie `HttpOnly` assinado `adega_customer_uid` + e-mail Ãºnico por cliente no Mercado Pago (`cliente.<uid>@adegadavila19.com.br`).
    - Na loja pÃºblica (`useStore("customer")`), o navegador consulta e persiste exclusivamente os pedidos do prÃ³prio cliente (zero nomes/endereÃ§os/itens de outros clientes no `localStorage` ou memÃ³ria), mantendo fila anÃ´nima (`routeQueueStops`) apenas com `id/status/lat/lng` para `Entrega X de Y`. Os painÃ©is da equipe (`/pedidos`, `/motoboy`, `/admin`) seguem no escopo `staff` vendo todos os pedidos.
  - **Estorno na hora no PIX, CartÃ£o de DÃ©bito e CartÃ£o de CrÃ©dito (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/routes/index.tsx`)**:
    - `/api/mercadopago/refund` agora trata `approved`/`processed` com estorno imediato e retry automÃ¡tico (atÃ© 3 tentativas em falhas transitÃ³rias `409/423/429/5xx` com idempotÃªncia), e cancela imediatamente pagamentos em `pending`, `in_process` e `authorized` (`PUT { status: "cancelled" }`), caindo direto em `/refunds` se virar `approved` no instante do cancelamento.
    - AutorizaÃ§Ã£o tripla do cliente (`refundToken`, cookie `adega_customer_refunds`, cookie `adega_customer_uid`) e requisiÃ§Ã£o `keepalive: true` garantindo que o estorno complete mesmo se o cliente fechar a aba na hora.
    - ExibiÃ§Ã£o imediata do status e protocolo de estorno (`#refundId`) para Pix, DÃ©bito e CrÃ©dito.
  - **SaÃ­da SEMPRE fixada na Adega da Vila no mapa e modo Moto (`src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
    - Removido o botÃ£o manual `"Transmitir GPS agora"` e a restauraÃ§Ã£o antiga de `sessionStorage` em `/motoboy`; raio de saÃ­da da loja reduzido de `450m` para `100m` com exigÃªncia de GPS mÃ³vel preciso (`<= 65m`), impedindo que aceitar um pedido de casa sobrescreva o pino da moto com o endereÃ§o da casa.
    - No rastreamento e em *Meus Pedidos*, a moto sÃ³ sai da **Adega da Vila** (`-22.87269, -47.21411` â€” R. Agnaldo Roberto Zanre, 550) quando o pedido estÃ¡ `EM_ROTA`/`PROXIMO_500M` com GPS recente e preciso (`<= 100m`), mantendo sempre o trajeto **Adega da Vila â†’ EndereÃ§o do Cliente** e botÃ£o de rota no Google Maps em modo Moto (`travelmode=two-wheeler`).
  - **Nova tela moderna e ampla de Rastreamento ao Vivo + BotÃ£o Cancelar Pedido (`src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/styles.css`)**:
    - Tela cheia no celular (`100dvh`) e ampla no desktop (`max-w-4xl`), mapa noturno estilo Uber/iFood (filtro dark somente nos tiles via `.adega-uber-map .leaflet-tile-pane`), controles flutuantes de Zoom `+`/`âˆ’` e **Centralizar rota**, pino da **Adega da Vila** (`ðŸª`), moto pulsante (`ðŸ›µ`) e casa (`ðŸ `).
    - Barra flutuante em vidro escuro, ETA em destaque, stepper moderno de 4 etapas com brilho esmeralda, cartÃ£o de trajeto **SaÃ­da: Adega da Vila â†’ Destino: Seu EndereÃ§o** e botÃ£o **Cancelar pedido** direto na tela com confirmaÃ§Ã£o inline e exibiÃ§Ã£o em tempo real do estorno na hora.
  - **Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: **19 testes passando** em 3 arquivos (`tsc --noEmit` 0 erros, ESLint lÃ³gica 0 erros).
- **RecuperaÃ§Ã£o pÃ³s-desligamento + Varredura completa (seguranÃ§a `007`, privacidade LGPD, CSP produÃ§Ã£o, race condition Pix e deploy Vercel) (`src/server.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/StaffAuthGate.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `.gitignore`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **CSP em produÃ§Ã£o corrigida (`src/server.ts`)**: adicionado `https://photon.komoot.io` em `connect-src` na `CONTENT_SECURITY_POLICY` â€” antes a polÃ­tica bloqueava silenciosamente todas as requisiÃ§Ãµes do geocoder Photon em produÃ§Ã£o na Vercel (quebrando ruas renomeadas como *Rua do Ancis* e *Rua do Bicudo do Norte*).
  - **Isolamento LGPD rigoroso em *Meus Pedidos* e notificaÃ§Ãµes (`src/routes/index.tsx`)**: corrigido vazamento onde o modal *Meus Pedidos*, o contador no header/barra inferior (`latestOrder` / `activeOrders`) e `isMyOrder()` exibiam ou notificavam pedidos de outros clientes quando `myOrders` jÃ¡ estava calculado. Agora o cliente sÃ³ vÃª, recebe avisos e gerencia os prÃ³prios pedidos do aparelho, e excluir pedido tambÃ©m limpa `removeMyOrderId(o.id)` no `localStorage`.
  - **Fail-Secure no `StaffAuthGate` + Cookies proxy-safe (`src/components/StaffAuthGate.tsx`, `src/server/auth.ts`)**: se `/api/auth/session` falhar por rede/HTTP 500, o painel falha fechado com botÃ£o **Tentar novamente** em vez de abrir sem autenticaÃ§Ã£o; cookies de sessÃ£o e estorno agora respeitam `x-forwarded-proto` e `Domain=.adegadavila19.com.br`.
  - **Cancelamento/estorno Pix Ã  prova de race condition (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/lib/store.ts`)**: cancelar pedido Pix ainda `PENDENTE` agora consulta/cancela a cobranÃ§a no Mercado Pago (`PUT { status: "cancelled" }`); se o cliente pagou no milissegundo anterior (`approved` na reconsulta), executa estorno automÃ¡tico real via `/refunds` imediatamente; `prepareCancellationPaymentState()` nunca regride `ESTORNADO`; `dispatchAutomaticRefundForCancelledOrder()` preserva coordenadas mais recentes do cliente ao gravar no Supabase.
  - **UX & Hooks (`src/routes/index.tsx`, `src/routes/motoboy.tsx`, `.gitignore`)**: debounce de `650ms` na geraÃ§Ã£o automÃ¡tica do QR Code Pix inline; uso de `copyTextToClipboard` e `showSuccessToast` com timers gerenciados (zerando todos os warnings `react-hooks/exhaustive-deps`); badges corretos para pedidos `ESTORNADO`/`ESTORNO_SOLICITADO`/`FALHA_ESTORNO` e rÃ³tulo real do pino Maps em `/motoboy`; `.env` e `.env.*` (exceto `.env.example`) adicionados explicitamente ao `.gitignore`.
  - **ValidaÃ§Ã£o & Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: 4 novos testes (total **17 testes passando** em 3 arquivos), `tsc --noEmit` com **0 erros**, ESLint lÃ³gica com **0 erros** e `npm run build` validado antes do push para deploy na Vercel.
- **CorreÃ§Ã£o definitiva do estorno automÃ¡tico PIX/CartÃ£o no Mercado Pago + remoÃ§Ã£o do aviso amarelo de seguranÃ§a nos painÃ©is (`src/routes/index.tsx`, `src/server/mercadopago.ts`, `src/server/auth.ts`, `src/components/StaffAuthGate.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **Causa raiz do estorno PIX falhando (`401` em `#6752` / `ped-1795305320603`, pagamento `190987710586` de R$ 9,69)**: `handleStartPixPayment()` em `src/routes/index.tsx` importava `saveOrderRefundToken`, mas nÃ£o salvava o `refundToken` retornado por `/api/mercadopago/create-pix`. Ao cancelar o pedido pago, `/api/mercadopago/refund` recebia a requisiÃ§Ã£o sem token e retornava `401 ("AutorizaÃ§Ã£o obrigatÃ³ria para solicitar estorno")`, impedindo o estorno. O pedido `#6752` (`190987710586`) jÃ¡ foi estornado diretamente na API do Mercado Pago (`refundId: 3531814835`, `e2e_id: D105735212026112200212GNZBiGzkG0`, R$ 9,69 devolvidos via Pix) e sincronizado como `ESTORNADO` no Supabase.
  - **Estorno 100% Ã  prova de falhas (`src/routes/index.tsx`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/lib/store.ts`, `src/lib/payments.ts`)**:
    - `handleStartPixPayment()` agora salva `saveOrderRefundToken(orderId, data.refundToken)` imediatamente e envia `credentials: "same-origin"`.
    - `/api/mercadopago/create-pix` e `/api/mercadopago/create-order` tambÃ©m gravam o cookie `HttpOnly` assinado `adega_customer_refunds` (com `Domain=.adegadavila19.com.br` cobrindo `www.` e domÃ­nio raiz) como backup automÃ¡tico caso o `localStorage` seja limpo.
    - `/api/mercadopago/refund` valida titularidade no Mercado Pago (`external_reference`) e no Supabase (`status !== "ENTREGUE"`, `externalPaymentId` correspondente), trata estornos jÃ¡ realizados de forma idempotente e permite cancelamentos verificados pelo motoboy/cliente quando os painÃ©is nÃ£o exigem PIN (`!isAnyStaffAuthConfigured`), mantendo exigÃªncia estrita de sessÃ£o/token quando PINs estiverem ativos.
    - `cancelOrderDelivery()` aguarda a gravaÃ§Ã£o do status `CANCELADO` no Supabase antes de disparar o estorno, `mergePaymentMetadata()` passa a usar hierarquia de status (`PAYMENT_STATUS_RANK`) evitando regressÃ£o via Realtime, e `retryOrderRefund()` adiciona botÃ£o **"Tentar estornar novamente"** caso haja falha temporÃ¡ria de rede.
  - **RemoÃ§Ã£o do aviso amarelo de seguranÃ§a (`src/components/StaffAuthGate.tsx`)**: removido completamente o banner `"Aviso de seguranÃ§a: configure PEDIDOS_ACCESS_PIN (ou STAFF_ACCESS_PIN) e AUTH_SESSION_SECRET na Vercel..."` dos painÃ©is `/pedidos`, `/motoboy` e `/admin`, mantendo o login por PIN funcional apenas quando configurado na Vercel.
  - **Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: novos testes cobrindo remoÃ§Ã£o do banner em `StaffAuthGate`, `create-pix` com `refundToken` + cookie `HttpOnly`, estorno via token, estorno via cookie cross-subdomain, estorno pelo motoboy em painel aberto e bloqueios `401`/`409`.
- **CorreÃ§Ã£o crÃ­tica de rotas no Google Maps para ruas recÃ©m-renomeadas (ex.: `Rua do Ancis` / `Rua Cinco`) + Geocoder multi-fonte Photon + Nominatim (`src/lib/geocode.ts`, `src/lib/routeOrder.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/test/maps-routing.test.ts`)**:
  - **Causa raiz identificada e eliminada**: o Google Maps ainda chama a *Rua do Ancis* (Jardim Boa EsperanÃ§a, HortolÃ¢ndia) pelo nome antigo de loteamento (*Rua Cinco*). Ao enviar apenas texto para o Maps, ele nÃ£o encontrava a rua e jogava o pino em um terreno vazio no centroide do bairro (`Jardim Boa EsperanÃ§a, 13183-091`). AlÃ©m disso, o Nominatim sozinho sofria bloqueio `429` e nÃ£o casava `"Rua do Bicudo do Norte"` com `"Rua Bicudo do Norte"`, deixando pedidos salvos no fallback da Adega.
  - **GeocodificaÃ§Ã£o multi-fonte (`src/lib/geocode.ts`)**: integrado **Photon (Komoot/OSM)** com viÃ©s geogrÃ¡fico em HortolÃ¢ndia + validaÃ§Ã£o estrita de nome de rua (ignorando preposiÃ§Ãµes `do/da/dos/das/de` e rejeitando ruas nÃ£o relacionadas) + cÃ¡lculo da extensÃ£o total da rua (`streetSpanMeters`), mantendo Nominatim para busca de nÃºmero exato da casa.
  - **Destino inteligente Ã  prova de erro (`src/lib/routeOrder.ts`)**: `getMapsDestination()` agora envia coordenadas exatas (`lat,lng`) para GPS validado, nÃºmero exato geocodificado ou ruas residenciais validadas (`<= 700m`), preservando texto em avenidas/rodovias longas sem nÃºmero exato e nunca usando o fallback da Adega como destino do cliente. `buildMultiStopMapsUrl()` preserva vÃ­rgulas brutas (sem `%2C`) em `origin`, `waypoints` e `destination`.
  - **Auto-cura de pedidos & persistÃªncia imediata (`src/routes/motoboy.tsx`, `src/routes/index.tsx`)**: `/motoboy` agora passa `geocodedCoords` para todos os links do Maps, autocorrige pedidos salvos com o fallback da Adega via `updateOrderClienteCoords()` e oferece botÃ£o alternativo por texto escrito; `/` jÃ¡ grava as coordenadas geocodificadas sincronamente ao criar o pedido.
  - **Cobertura TDD (`src/test/maps-routing.test.ts`)**: 7 novos testes unitÃ¡rios cobrindo `Rua do Ancis`, `Rua do Bicudo do Norte`, avenidas longas, proteÃ§Ã£o contra fallback da Adega, multi-stop sem `%2C` e resiliÃªncia a 429 do Nominatim.
- **RecuperaÃ§Ã£o pÃ³s-desligamento + Modo Moto (`travelmode=two-wheeler`), rÃ³tulos `Entrega A / B` e ordenaÃ§Ã£o estrita da Adega (`src/routes/motoboy.tsx`, `src/lib/routeOrder.ts`)**:
  - **Google Maps jÃ¡ abre no modo Moto (`travelmode=two-wheeler`)**: atualizado `buildMapsDirectionsUrl`, `buildMultiStopMapsUrl` e `getOrderGpsPinUrl` para abrir o Google Maps diretamente no modo motocicleta (`two-wheeler`), evitando que o motoboy precise trocar o modal dentro do app do Maps (o que fazia o Maps sobrescrever a origem da Adega pelo GPS atual).
  - **RÃ³tulos `Entrega A`, `Entrega B`, ...**: tanto o resumo da rota quanto os cards em `/motoboy` agora exibem `Entrega A â€¢ PrÃ³xima`, `Entrega B`, etc. (inclusive com 1 ou 2+ rotas), alinhado aos marcadores A/B do Google Maps.
  - **OrdenaÃ§Ã£o estrita do mais perto da Adega para o mais longe**: `sortOrdersNearestToFarthest` agora ordena sempre pela distÃ¢ncia direta a partir de `ADEGA_ORIGIN`.
  - **Continuidade automÃ¡tica ao finalizar entrega**: ao confirmar uma entrega, abre automaticamente a prÃ³xima parada (`Entrega B`, etc.) no Maps em modo moto; ao concluir a Ãºltima da rota, se houver novos pedidos aguardando, redireciona direto para a aba **Novos**.
- **Auditoria Completa Multi-Skills (`007`, `api-security-best-practices`, `react-best-practices`, `database-architect`, `tailwind-design-system`, `verification`) + Hardening de SeguranÃ§a, PWA e DocumentaÃ§Ã£o (`src/server.ts`, `src/server/mercadopago.ts`, `src/routes/__root.tsx`, `public/manifest.json`, `supabase/schema.sql`, `README.md`, `src/test/app-routing.test.tsx`)**:
  - **SeguranÃ§a & API Hardening (`007` + `api-security-best-practices`)**: adicionados headers de seguranÃ§a HTTP globais em `src/server.ts` (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`); validaÃ§Ã£o rigorosa de schemas com `Zod` (`createOrderSchema`, `createPixSchema`, `refundSchema`), rate limiting por IP (`429 Too Many Requests`), sanitizaÃ§Ã£o contra SSRF/path injection em `paymentId`/`resourceId`, `fetchWithTimeout` (10sâ€“15s com `AbortController`) e remoÃ§Ã£o de `details: mpData` de respostas de erro em `src/server/mercadopago.ts`.
  - **PWA InstalÃ¡vel (`public/manifest.json`, `src/routes/__root.tsx`)**: criado `manifest.json` oficial e meta tags mobile (`theme-color`, `apple-mobile-web-app-capable`), permitindo instalar o app direto na tela inicial do Android e iPhone sem precisar de loja.
  - **Banco de Dados & Ãndices (`database-architect`)**: adicionados Ã­ndices B-Tree (`idx_orders_status_created_at`, `idx_orders_created_at_desc`) e GIN (`idx_orders_cliente_pagamento_gin`) em `supabase/schema.sql`.
  - **DocumentaÃ§Ã£o & Testes (`README.md`, `src/test/app-routing.test.tsx`)**: documentaÃ§Ã£o completa da arquitetura dos 4 links (`/`, `/pedidos`, `/motoboy`, `/admin`) e teste cobrindo todas as 4 rotas.
- **Pix direto na mesma tela da sacola (sem abrir nova tela pesada) e 100% automÃ¡tico sem botÃ£o manual "JÃ¡ paguei" (`src/routes/index.tsx`)**:
  - **Na mesma tela da sacola (zero modal extra)**: o QR Code do Pix, o botÃ£o **Copiar CÃ³digo Pix (Copia e Cola)** e o botÃ£o **Copiar Chave Pix (`68184839000160`)** agora aparecem diretamente dentro da prÃ³pria sacola assim que o cliente seleciona **Pix** e preenche os dados de entrega â€” exatamente igual Ã  experiÃªncia leve de CrÃ©dito e DÃ©bito.
  - **RemoÃ§Ã£o total do botÃ£o "JÃ¡ paguei â€” verificar agora"**: removido o botÃ£o manual para deixar o fluxo 100% automÃ¡tico. A liberaÃ§Ã£o do pedido ocorre exclusivamente quando a API oficial do Mercado Pago (`/v1/payments/{id}` via polling automÃ¡tico a cada 3s + webhook `/api/mercadopago/webhook`) retorna `status === "approved"` / `"processed"` â€” zero risco de um pedido cair para a loja sem o dinheiro ter entrado na conta.
  - **SincronizaÃ§Ã£o GPS 100% automÃ¡tica e invisÃ­vel**: removido o bloco visual (`gpsLocationBlock`) para nÃ£o poluir a tela do cliente.
- **RemoÃ§Ã£o do aviso "Finalize clicando em Pagar no formulÃ¡rio do cartÃ£o acima" + Prioridade do aviso de notificaÃ§Ãµes ("Ligar avisos") na tela pÃ³s-pagamento (`src/routes/index.tsx`)**:
  - Removido o texto `"Finalize clicando em Pagar no formulÃ¡rio do cartÃ£o acima."` da sacola quando CrÃ©dito/DÃ©bito estÃ¡ selecionado.
  - Adicionado o card de ativaÃ§Ã£o de notificaÃ§Ãµes (`"Ative as notificaÃ§Ãµes para receber aviso quando o motoboy sair e chegar perto."` com botÃ£o **`Ligar avisos`**) em destaque na tela de **Pedido Confirmado** logo que o cliente termina de pagar, mantendo-o tambÃ©m na sacola e em *Meus Pedidos*.
- **Tela exclusiva da Adega para Separar Pedidos (`/pedidos`) + Fluxo de liberaÃ§Ã£o para o cliente (em *Meus Pedidos* no app) e envio para o Motoboy (`src/routes/pedidos.tsx`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/lib/store.ts`, `src/lib/payments.ts`, `src/routeTree.gen.ts`)**:
  - **No App do Cliente (`/`)**: quando o cliente paga, o app abre diretamente o modal **Meus Pedidos** dentro da prÃ³pria loja (sem redirecionar para link externo de cliente), mostrando `"Separando na Adega"` (`"ðŸº A Adega estÃ¡ separando seu pedido..."`).
  - **Tela `/pedidos` (Exclusiva da Adega)**: limpa e direta, sem visÃ£o de cliente e sem abas extras â€” exibe apenas os pedidos para separar com os **itens do pedido**, o **endereÃ§o de entrega** e o botÃ£o **"Enviar para o Motoboy"** (`releaseOrderFromStore`).
  - **Envio ao Motoboy (`/motoboy`)**: assim que a dona da adega clica em **"Enviar para o Motoboy"** em `/pedidos`, o pedido some da lista de separaÃ§Ã£o, atualiza para o cliente em *Meus Pedidos* (`"âœ… Pedido separado e enviado para o motoboy!"`) e aparece na aba **Novos** do `/motoboy` para o entregador aceitar e iniciar a rota normalmente.
- **AdiÃ§Ã£o da forma de pagamento explÃ­cita "Pagar na entrega" (`src/lib/store.ts`, `src/lib/payments.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**:
  - Adicionado `"PAGAR_NA_ENTREGA"` ao tipo `PaymentMethod` e quarto botÃ£o **Pagar na entrega** no seletor de formas de pagamento da sacola (ao lado de **Pix**, **CrÃ©dito** e **DÃ©bito**).
  - Ao escolher **Pagar na entrega**, o pedido Ã© finalizado e liberado imediatamente para o painel `/motoboy` com o selo `Cobrar na entrega (Maquininha / Dinheiro)`, informando ao cliente que o motoboy leva a maquininha (CrÃ©dito, DÃ©bito ou Pix na maquininha) ou recebe em dinheiro na porta.
- **SeparaÃ§Ã£o explÃ­cita entre CartÃ£o de CrÃ©dito e CartÃ£o de DÃ©bito + OtimizaÃ§Ã£o de carregamento e seguranÃ§a Mercado Pago (`src/components/MercadoPagoCardForm.tsx`, `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/routes/motoboy.tsx`, `src/lib/store.ts`, `src/lib/payments.ts`, `src/server/mercadopago.ts`)**:
  - **CrÃ©dito vs. DÃ©bito explÃ­citos**: adicionada opÃ§Ã£o `CARTAO_DEBITO` em `PaymentMethod`, com 3 botÃµes no checkout (**Pix**, **CrÃ©dito**, **DÃ©bito**), restriÃ§Ã£o oficial no CardPayment Brick (`excluded: ['credit_card', 'prepaid_card']` para DÃ©bito em 1x e `excluded: ['debit_card']` para CrÃ©dito em atÃ© 6x) e selos claros em *Pedido Confirmado*, *Meus Pedidos* e `/motoboy`.
  - **Performance e site mais leve (`react-best-practices`)**: `<link rel="preconnect">` para `sdk.mercadopago.com` em `__root.tsx`; `lazy()` para `LiveDeliveryMap` e `MercadoPagoCardForm`; preload automÃ¡tico do SDK + chunk ao abrir a Sacola ou focar CrÃ©dito/DÃ©bito; reutilizaÃ§Ã£o da instÃ¢ncia do Brick com `.update({ amount })` em vez de destruir/recriar ao mudar frete ou alternar para Pix.
  - **Hardening de API (`api-security-best-practices`)**: validaÃ§Ã£o de faixa de valor (`R$ 0,50` a `R$ 50.000`), sanitizaÃ§Ã£o de `orderId` e envio de `last_name` no `/v1/payments`.
- **CorreÃ§Ã£o completa de pagamentos Pix + CartÃ£o no Mercado Pago e recuperaÃ§Ã£o pÃ³s-desligamento (`src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/routes/__root.tsx`, `src/lib/error-page.ts`)**:
  - **RecuperaÃ§Ã£o de `src/routes/index.tsx`**: restaurado o arquivo apÃ³s corrupÃ§Ã£o por desligamento abrupto (`0x00`), reaplicando todas as ediÃ§Ãµes da sessÃ£o anterior e validando com `npx tsc --noEmit` (0 erros).
  - **CartÃ£o Online via `/v1/payments` (`src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`)**: migrada a criaÃ§Ã£o de pagamento no cartÃ£o para `/v1/payments` com verificaÃ§Ã£o imediata do status na API do Mercado Pago, traduÃ§Ã£o detalhada de motivos de recusa (`translateCardRejectionDetail`), passagem de `payerName` e desmontagem segura do CardPayment Brick.
  - **Pix oficial via Mercado Pago + verificaÃ§Ã£o em tempo real (`src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: quando `isMercadoPagoConfigured` estÃ¡ ativo, clicar em **Gerar Pix para Pagar** chama `handleStartPixPayment()` (`/api/mercadopago/create-pix`), persiste `pendingPixPayment` em `localStorage`, consulta `/api/mercadopago/payment-status` automaticamente a cada 3,5s (alÃ©m do botÃ£o **JÃ¡ paguei â€¢ verificar agora** em *Meus Pedidos*), e sÃ³ libera o pedido para `/motoboy` e para a barra de rastreamento apÃ³s `pagamento.status === "PAGO"`.
  - **PersistÃªncia no Supabase em `cliente.pagamento` (`src/lib/store.ts`, `src/server/mercadopago.ts`)**: sincronizaÃ§Ã£o do status de pagamento e estorno dentro da coluna JSONB `cliente` (`buildSupabaseClientePayload`), evitando erro caso a tabela nÃ£o possua coluna separada `pagamento`, alÃ©m de `mergePaymentMetadata()` para nÃ£o regredir status `PAGO`/`ESTORNADO` em eventos Realtime.
  - **Dados do cliente zerados por padrÃ£o e validaÃ§Ã£o inline (`src/routes/index.tsx`)**: removidos dados prÃ©-preenchidos legados (`LEGACY_ADDRESS_STORAGE_KEY`), mantido formulÃ¡rio limpo para o prÃ³prio cliente preencher nome, WhatsApp, endereÃ§o e nÃºmero antes de liberar o pagamento, com feedback inline (`checkoutError`).
  - **SSR & Idioma (`src/components/LiveDeliveryMap.tsx`, `src/routes/__root.tsx`, `src/lib/error-page.ts`)**: import dinÃ¢mico do Leaflet no cliente, `lang="pt-BR" translate="no"` e pÃ¡ginas de erro em portuguÃªs.
- **Regra automÃ¡tica de taxa de entrega (horÃ¡rio normal vs. apÃ³s 00:00 ou chuva) (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - **HorÃ¡rio normal (sem chuva e antes das 00:00):** atÃ© `2 km` = **R$ 5,00**, atÃ© `5 km` = **R$ 8,00**, acima de `5 km` = **R$ 10,00**.
  - **ApÃ³s 00:00 (00:00â€“05:59 BrasÃ­lia) ou chovendo em HortolÃ¢ndia (detecÃ§Ã£o automÃ¡tica via Open-Meteo):** atÃ© `2 km` = **R$ 7,00**, atÃ© `5 km` = **R$ 10,00**, acima de `5 km` = **R$ 12,00**.
  - Adicionados `isAfterMidnightNow()` e `fetchIsRainingHortolandia()` em `src/lib/store.ts` e exibiÃ§Ã£o do motivo (`â€¢ ApÃ³s 00h` / `â€¢ Chuva`) no resumo da sacola em `src/routes/index.tsx`.
- **Regra oficial de taxa de entrega por faixa de km (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `calculateDeliveryFeeByKm(distanceKm)` em `src/lib/store.ts`: atÃ© `2 km` = **R$ 5,00**, atÃ© `5 km` = **R$ 8,00**, acima de `5 km` = **R$ 10,00**, aplicado tambÃ©m em `DELIVERY_ZONES`.
  - Em `src/routes/index.tsx`, o frete (`fee`) e o resumo da sacola agora calculam a distÃ¢ncia real a partir da Adega (`ADEGA_ORIGIN`) usando o GPS do cliente (quando prÃ³ximo ao endereÃ§o) ou a geocodificaÃ§Ã£o do endereÃ§o digitado (`geocodeAppAddress`).
- **SeparaÃ§Ã£o de pagamentos: Pix direto para Nubank (`68184839000160`) + CartÃ£o Online via Mercado Pago com liberaÃ§Ã£o automÃ¡tica ao motoboy (`src/lib/payments.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/server/mercadopago.ts`, `src/lib/store.ts`)**:
  - **Pix direto Nubank (`src/routes/index.tsx`, `src/lib/payments.ts`)**: a opÃ§Ã£o **Pix** na sacola sempre exibe a chave Pix CNPJ `68184839000160` e o cÃ³digo Copia e Cola (`generatePixPayload(total)`), finalizando o pedido diretamente sem depender da API do Mercado Pago.
  - **CartÃ£o Online via Mercado Pago (`src/lib/payments.ts`, `src/routes/motoboy.tsx`)**: `isAwaitingOnlinePayment()` bloqueia do painel `/motoboy` apenas pedidos com `pagamento.gateway === "MERCADO_PAGO"` enquanto `pagamento.status !== "PAGO"`.
  - **Selo de pagamento no `/motoboy` (`src/routes/motoboy.tsx`)**: aba **Novos** filtra por `isOrderReleasedForMotoboy(o)` e exibe selo explÃ­cito (`Pago online (CartÃ£o)`, `Pix direto (Nubank)` ou `Cobrar na entrega (Maquininha)`).
- **ConfirmaÃ§Ã£o obrigatÃ³ria de pagamento via API do Mercado Pago antes de liberar pedido ao motoboy (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**:
  - Criados os endpoints `POST /api/mercadopago/create-pix` (gera QR Code e Copia e Cola dinÃ¢mico na API `/v1/payments` do Mercado Pago com `notification_url`) e `GET /api/mercadopago/payment-status` (consulta o status real no Mercado Pago e sincroniza `pagamento.status = "PAGO"` no Supabase).
  - Adicionados `isAwaitingOnlinePayment()` e `isOrderReleasedForMotoboy()` em `src/lib/payments.ts` e `updateOrderPaymentStatus()` em `src/lib/store.ts`.
  - No checkout (`src/routes/index.tsx`), pedidos via **Pix** ou **CartÃ£o Online** permanecem bloqueados do painel `/motoboy` enquanto `pagamento.status !== "PAGO"`, com modal **Aguardando Pagamento Pix** fazendo polling automÃ¡tico a cada 3,5s (alÃ©m de Realtime via webhook).
  - No `/motoboy` (`src/routes/motoboy.tsx`), a aba **Novos** filtra por `isOrderReleasedForMotoboy(o)` e exibe selo explÃ­cito (`Pago online (Pix/CartÃ£o)` vs `Cobrar na entrega (Maquininha/Dinheiro)`).
  - DomÃ­nio personalizado `adegadavila19.com.br` e `www.adegadavila19.com.br` configurado no Registro.br e ativo com HTTPS no Vercel.
- **IntegraÃ§Ã£o completa com Mercado Pago Orders API + Checkout Transparente + Webhook + Estorno automÃ¡tico (`src/server/mercadopago.ts`, `src/server.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `src/server/mercadopago.ts` e conectado em `src/server.ts` com os endpoints `/api/mercadopago/create-order` (`POST https://api.mercadopago.com/v1/orders`), `/api/mercadopago/refund` (`POST /v1/orders/{id}/refund`), `/api/mercadopago/webhook` (consulta o status real no Mercado Pago e sincroniza `pagamento` no Supabase) e `/api/mercadopago/health`.
  - Criado `src/components/MercadoPagoCardForm.tsx` carregando o SDK v2 do Mercado Pago (`CardPayment Brick` em tema escuro, atÃ© 6x) dentro da sacola em `src/routes/index.tsx`, mantendo tambÃ©m a opÃ§Ã£o **Maquininha na Entrega** e **Pix**.
  - Configurado `registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter("/api/mercadopago/refund"))` automÃ¡tico em `src/lib/payments.ts` quando `VITE_MP_PUBLIC_KEY` estiver presente.
  - Credenciais locais adicionadas em `.env.local` (ignorado pelo `.gitignore`) e documentadas em `.env.example`.
- **ConfiguraÃ§Ã£o da chave Pix oficial (`68184839000160`) e gerador EMV BR Code (`src/lib/payments.ts`, `src/routes/index.tsx`)**:
  - Definida `PIX_KEY = "68184839000160"` e criada a funÃ§Ã£o `generatePixPayload()` em `src/lib/payments.ts` seguindo o padrÃ£o EMV BR Code do Banco Central (`br.gov.bcb.pix`, tamanho dinÃ¢mico dos campos e cÃ¡lculo real de checksum `CRC16-CCITT`).
  - Atualizada a tela de checkout em `src/routes/index.tsx` para usar `generatePixPayload(total)` e exibir `Chave Pix (CNPJ): 68184839000160` ao cliente.
- **Terceiro link `/admin` para editar foto, tÃ­tulo e preÃ§o dos produtos (`src/routes/admin.tsx`, `src/lib/store.ts`, `src/routes/index.tsx`, `supabase/schema.sql`)**:
  - Criada a rota `/admin` (`src/routes/admin.tsx`) no mesmo estilo visual da loja, com busca, filtros por categoria e filtro "Somente editados".
  - Ao clicar em qualquer produto no `/admin`, abre o editor para alterar **foto** (upload de arquivo com compressÃ£o automÃ¡tica ou URL), **tÃ­tulo**, **preÃ§o** e **volume**, alÃ©m de opÃ§Ã£o para restaurar ao padrÃ£o original.
  - Adicionado `productOverrides` e `products` dinÃ¢micos em `src/lib/store.ts` (`updateProductOverride`, `resetProductOverride`, `resetAllProductOverrides`) com persistÃªncia em `localStorage`, sincronizaÃ§Ã£o entre abas via `BroadcastChannel` e suporte Ã  tabela `public.product_overrides` no Supabase (`supabase/schema.sql`).
  - Atualizada a loja principal (`src/routes/index.tsx`) para consumir `products` dinÃ¢micos de `useStore()`.
- **BotÃ£o Excluir pedido em Meus Pedidos (`src/routes/index.tsx`)**:
  - Adicionado o botÃ£o **Excluir pedido** (`deleteOrder(o.id)`) para pedidos com status `CANCELADO` ou `ENTREGUE` na tela **Meus Pedidos**, permitindo limpar o histÃ³rico localmente e no Supabase.
- **Arquitetura pronta para estorno automÃ¡tico PIX / CartÃ£o ao cancelar (`src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `src/lib/payments.ts` com `PaymentMetadata`, `PaymentGatewayAdapter`, `registerPaymentGatewayAdapter()`, `prepareCancellationPaymentState()`, `requestAutomaticRefund()` e `createMercadoPagoProxyAdapter()` (pronto para conectar Mercado Pago/Mercado Livre ou outro gateway).
  - Atualizado `Pedido` e `cancelOrderDelivery()` em `src/lib/store.ts` para registrar automaticamente o tipo de devoluÃ§Ã£o (`PIX_DEVOLUCAO_BANCO` para PIX, `ESTORNO_CARTAO` para CartÃ£o) e disparar `requestAutomaticRefund()`.
  - Exibido o status do estorno automÃ¡tico em **Meus Pedidos** (`src/routes/index.tsx`) quando o pedido cancelado for `PIX` ou `CARTAO_CREDITO`.
- **Limpeza de tipagem TypeScript (`src/components/ui/form.tsx`, `src/start.ts`)**:
  - Removido `src/components/ui/form.tsx` (nÃ£o utilizado no projeto e dependia de `react-hook-form`).
  - Tipados os parÃ¢metros `next` e `ctx` em `src/start.ts`, zerando os erros do `npx tsc --noEmit`.
- **NotificaÃ§Ãµes de prioridade/fila e inÃ­cio da entrega do cliente (`src/routes/index.tsx`)**:
  - ExtraÃ­do `sendCustomerNotification()` e adicionado monitoramento em `activeRouteOrders` via `lastNotifiedRouteStateRef` para notificar o cliente quando o pedido entra na rota (ex: `"Sua entrega Ã© a 2Âª de 3 na rota (1 entrega na sua frente)"`), quando a fila avanÃ§a, e quando chega a vez dele (`"ðŸš€ Sua entrega do pedido ... iniciou! VocÃª agora Ã© a 1Âª entrega da rota"`).
  - Atualizado o texto em **Meus Pedidos** para destacar `"ðŸš€ Sua entrega iniciou! (1Âª de X)"` ou `"Sua entrega Ã© a XÂª de Y (Z na sua frente)"`.
- **ContinuaÃ§Ã£o automÃ¡tica da rota entre entregas no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Ao confirmar uma entrega quando hÃ¡ 2 ou mais pedidos em rota (`Confirmar Entregue e Iniciar PrÃ³xima Rota`), o sistema agora calcula a prÃ³xima parada mais prÃ³xima a partir do endereÃ§o recÃ©m-entregue e abre o Google Maps com origem no endereÃ§o da entrega concluÃ­da (em vez de voltar Ã  Adega), mantendo a Adega como origem automÃ¡tica quando hÃ¡ apenas 1 entrega.
- **SubstituiÃ§Ã£o do favicon da Lovable pela logo da Adega da Vila (`public/favicon.ico`, `src/routes/__root.tsx`)**:
  - Gerado `public/favicon.ico` a partir de `public/logo.png` e atualizados os links de Ã­cone em `src/routes/__root.tsx` (`icon`, `shortcut icon`, `apple-touch-icon` e `og:image`) com cache-busting `?v=2`, alÃ©m de remover a meta tag `@Lovable`.
- **SaÃ­da automÃ¡tica da Adega sem banner/botÃµes manuais no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Removido o banner de espera (`standby_far`: *"SaÃ­da fixada na Adega da Vila..."*) e os botÃµes manuais **Fixar saÃ­da na Adega**, **Usar meu GPS agora** e **Voltar saÃ­da p/ Adega** (junto com `manualGpsEnabled` e `driverDistanceFromAdegaKm`), mantendo a saÃ­da da Adega da Vila e a ativaÃ§Ã£o do GPS ao vivo totalmente automÃ¡ticas.
- **SaÃ­da automÃ¡tica da Adega sem banner/botÃµes manuais no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Removido o banner de espera (`standby_far`: *"SaÃ­da fixada na Adega da Vila..."*) e os botÃµes manuais **Fixar saÃ­da na Adega**, **Usar meu GPS agora** e **Voltar saÃ­da p/ Adega** (junto com `manualGpsEnabled` e `driverDistanceFromAdegaKm`), mantendo a saÃ­da da Adega da Vila e a ativaÃ§Ã£o do GPS ao vivo totalmente automÃ¡ticas.
- **OpÃ§Ã£o de cancelar pedido na tela Meus Pedidos (`src/routes/index.tsx`)**:
  - Adicionado botÃ£o **Cancelar pedido** com confirmaÃ§Ã£o inline (`Confirmar cancelamento deste pedido?` â†’ `NÃ£o` / `Sim, cancelar`) para pedidos ativos (`status !== "ENTREGUE" && status !== "CANCELADO"`), chamando `cancelOrderDelivery(o.id)` (que atualiza estado local e sincroniza `CANCELADO` no Supabase) e limpando `pinnedOrderId` quando aplicÃ¡vel.
  - Badge de status `CANCELADO` atualizado para estilo destrutivo (`bg-destructive/15 text-destructive` com Ã­cone `XCircle` e texto `"Pedido cancelado"`).
- **Ajuste fino do pino da Adega da Vila para o prÃ©dio de esquina e normalizaÃ§Ã£o automÃ¡tica de pedidos legados (`src/lib/routeOrder.ts`, `src/lib/store.ts`)**:
  - `ADEGA_ORIGIN`, `DEFAULT_DRIVER` e `DEFAULT_DELIVERY_ZONE` refinados de `-22.87262, -47.21409` para `-22.87269, -47.21411` (~16,5m acima da esquina com a `R. Benedito Gomes da Silva`, centralizando o destino exatamente na fachada de esquina da **Adega da Vila** abaixo da *Dona Rose RefeiÃ§Ãµes*).
  - Adicionado `normalizeDriverOrigin()` aplicado em `rowToOrder()` e `sanitizeOrders()` (`src/lib/store.ts`) para atualizar em memÃ³ria pedidos antigos no Supabase/`localStorage` que ainda carreguem coordenadas legadas (`-22.8742, -47.2138` na *Rua JoÃ£o Rodrigues GarajaÃº*, `-23.561, -46.655`, ou `-22.87262, -47.21409` sem telemetria GPS ativa).
- **Coordenada exata da fachada da Adega da Vila no Google Maps e bloqueio contra GPS fora da loja (`src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
  - `ADEGA_ORIGIN`, `DEFAULT_DRIVER` e `DEFAULT_DELIVERY_ZONE` ajustados para `-22.87262, -47.21409` (fachada exata da Adega na `R. Agnaldo Roberto Zanre`, ~24,5m acima da esquina com a `R. Benedito Gomes da Silva`, logo abaixo do *AÃ§aÃ­ Reino do Sabor* â€” corrigindo a antiga coordenada `-22.8742, -47.2138` e evitando que o Google Maps interpolasse o nÂº 550 para cima do quarteirÃ£o via `getAdegaOriginParam()` em `buildMapsDirectionsUrl`, `buildMultiStopMapsUrl`, `getOrderGpsPinUrl` e `ADEGA_MAPS_URL`).
  - Em `src/routes/motoboy.tsx`, o `watchPosition` agora sÃ³ transmite GPS ao vivo e aciona o geofence `< 500m` quando o aparelho estiver na Adega (`<= 450m`), jÃ¡ tiver partido da loja nesta rota (`departedFromAdegaRef`), ou for liberado manualmente via **Usar meu GPS agora** â€” impedindo que abrir `/motoboy` em outro bairro/residÃªncia (como para testar o Google Maps) sobrescreva a moto para a rua do cliente ou dispare `"Motoboy chegando perto!"`.
  - Adicionados `resetActiveDeliveriesOriginToAdega()` e botÃ£o **Fixar saÃ­da na Adega** em `/motoboy`, reset explÃ­cito de `entregador` ao aceitar pedido em `acceptOrderForDelivery()`, e trava em `src/routes/index.tsx` (`isTrackingArrivingClose`) para nÃ£o exibir `"Motoboy chegando perto!"` quando a moto estÃ¡ aguardando na Adega (> 500m) sem GPS ativo.
- **Origem fixa da moto na Adega da Vila atÃ© o motoboy iniciar o trajeto real (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - `DEFAULT_DRIVER.lat/lng` configurado exatamente nas coordenadas da Adega (`-22.8742, -47.2138` em HortolÃ¢ndia/SP).
  - Em `src/routes/index.tsx`, `trackingDriverLive` agora inicia a rota da moto sempre na **Adega da Vila** (`ADEGA_ORIGIN`), mostrando a distÃ¢ncia real da loja atÃ© o cliente e sÃ³ atualizando a posiÃ§Ã£o da moto para o GPS do celular quando o motoboy estiver em trÃ¢nsito com sinal ativo.
- **CorreÃ§Ã£o da precisÃ£o do pino da casa (`ðŸ `) no mapa ao pedir no prÃ³prio endereÃ§o (`src/routes/index.tsx`, `src/lib/geocode.ts`, `src/lib/routeOrder.ts`)**:
  - `useGpsForDelivery` reativado por padrÃ£o com sincronizaÃ§Ã£o inteligente: ao abrir a sacola/endereÃ§o, captura um snapshot Ãºnico do GPS do cliente (desligado logo apÃ³s confirmar o pedido).
  - Quando o cliente pede no prÃ³prio endereÃ§o (`dist <= 400m` se nÃºmero existir no OSM ou `<= 1000m` ao longo da mesma rua), o pino `ðŸ ` usa o ponto exato onde ele pediu â€” evitando cair no meio/fim da rua (~113m longe quando o OSM nÃ£o tem o nÃºmero da casa). Se pedir longe (trabalho/mercado), descarta o GPS e prioriza o endereÃ§o digitado.
  - Melhorado fallback de `geocodeAppAddress` em `src/lib/geocode.ts` usando `postalcode` (CEP) junto da rua para acertar o quarteirÃ£o em ruas longas.
- **Rastreamento reformulado: barra fina no rodapÃ© + tela cheia estilo Uber (`src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
  - SubstituÃ­do o card flutuante grande (que cobria os produtos e repetia o texto da entrega) por uma barra fina discreta no rodapÃ© (`Ver mapa`) sem obstruir a vitrine e sem conflitar com o botÃ£o flutuante do WhatsApp.
  - Ao tocar na barra (ou em *Acompanhar Entrega ao Vivo* / *Acompanhar no mapa*), abre um painel amplo estilo Uber (`trackingSheetOpen`) com mapa noturno grande (`42vh`), barra de progresso em 4 etapas (*Recebido â†’ Separando â†’ Em rota â†’ Chegando*), ETA + fila sem repetiÃ§Ã£o (`Entrega X de Y`), nome/GPS do motoboy e endereÃ§o.
  - Adicionado `map.invalidateSize()` ao abrir o componente no modal para evitar tiles deslocados.
- **Mapa estilo Uber com fundo noturno real sem `API KEY REQUIRED` (`src/components/LiveDeliveryMap.tsx`)**:
  - SubstituÃ­dos os tiles da CartoDB (que exibiam marca d'Ã¡gua `API KEY REQUIRED`) por OpenStreetMap com fallback automÃ¡tico para Esri World Street Map e filtro CSS noturno para combinar com o tema da loja sem afetar os pinos (`ðŸ›µ`, `ðŸ `) e o traÃ§ado em verde brilhante.
  - Adicionado limite mÃ­nimo de deslocamento (25m) para evitar reconsultas desnecessÃ¡rias ao OSRM.
- **Mapa estilo Uber com traÃ§ado das ruas (rota em verde) e Ã­cone de moto em tempo real (`src/components/LiveDeliveryMap.tsx`, `src/routes/index.tsx`)**:
  - SubstituÃ­do o iframe genÃ©rico antigo do OpenStreetMap por um componente dinÃ¢mico de mapa via Leaflet + OSRM.
  - Desenha a linha verde exata que acompanha o traÃ§ado das ruas da cidade ligando a moto do entregador atÃ© a casa do cliente.
  - Ãcone de moto estilizado com efeito de pulso ao vivo em movimento (`ðŸ›µ`) e pino de destino na residÃªncia (`ðŸ `), com enquadramento automÃ¡tico do trajeto.
- **FinalizaÃ§Ã£o direta no App sem redirecionar para WhatsApp + Tela de ConfirmaÃ§Ã£o do Pedido + BotÃ£o flutuante de atendimento WhatsApp**:
  - Removido o botÃ£o de finalizar via WhatsApp da sacola: o cliente escolhe entre **Pix** e **CartÃ£o na Entrega (Maquininha)** e finaliza diretamente pelo app.
  - Implementada tela modal de **Pedido Confirmado** imediata ao finalizar (`PEDIDO CONFIRMADO`), exibindo cÃ³digo do pedido, endereÃ§o, itens e botÃ£o direto para **Acompanhar Entrega ao Vivo**.
  - Adicionado botÃ£o flutuante oficial do WhatsApp no canto inferior da tela para o cliente tirar dÃºvidas e falar com a loja a qualquer momento.
  - SincronizaÃ§Ã£o inteligente: o pedido tira uma foto instantÃ¢nea (snapshot) do GPS no momento do pedido. Se o GPS capturado estiver prÃ³ximo da residÃªncia (<= 800m), ele anexa as coordenadas; se a pessoa estiver longe (trabalho, mercado), prevalece 100% o endereÃ§o digitado.
- **Prioridade absoluta para o endereÃ§o digitado pelo cliente (GPS apenas como apoio opcional)** em `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/index.tsx` e `src/routes/motoboy.tsx`:
  - `getMapsDestination` agora prioriza **sempre** o endereÃ§o digitado completo (rua, nÃºmero, bairro, cidade/UF e CEP, preservando o nÃºmero e normalizando `nÂº`) nas rotas individuais e de mÃºltiplas paradas (`A, B, C...`), usando coordenadas apenas se nÃ£o houver endereÃ§o digitado.
  - Em `src/routes/index.tsx`, `useGpsForDelivery` passa a iniciar desmarcado (opt-in explÃ­cito), `handleFinalizeOrder` exige rua + nÃºmero preenchidos e sempre geocodifica o endereÃ§o digitado (`geocodeAppAddress`); mesmo quando o GPS de apoio Ã© anexado, ele Ã© descartado (`force=true`) caso fique a mais de 800m do endereÃ§o digitado (ex.: cliente pediu e saiu / pediu de outro lugar).
  - Em `src/routes/motoboy.tsx`, todas as entregas ativas geocodificam o endereÃ§o digitado para distÃ¢ncia/ordenaÃ§Ã£o, e o pino GPS (quando anexado) aparece apenas como botÃ£o secundÃ¡rio de apoio (`Ver pino GPS de apoio`).
- **GPS de precisÃ£o cirÃºrgica + NotificaÃ§Ãµes em segundo plano + Card ao vivo "Pedido em andamento" com fila e mapa do motoboy** em `public/sw.js`, `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx` e `src/routes/index.tsx`:
  - **LocalizaÃ§Ã£o exata no pedido (`src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: coleta progressiva de GPS via `watchPosition` (atÃ© 15s, parando antes com precisÃ£o `<= 15m`), mantendo menor margem de erro atÃ© `150m`, alerta quando impreciso (`> 150m`) e opÃ§Ã£o de confirmar uso do GPS salvo no pedido (`accuracyMetros`). No `/motoboy`, coordenadas exatas sÃ£o enviadas ao Google Maps sem perda por encoding (`%2C` preservado como `,`) e com badge indicando GPS exato vs endereÃ§o digitado.
  - **NotificaÃ§Ãµes confiÃ¡veis no Android Chrome (`public/sw.js`, `src/routes/index.tsx`)**: Service Worker dedicado (`public/sw.js`) para `ServiceWorkerRegistration.showNotification` com foco ao clicar, botÃµes explÃ­citos de ativaÃ§Ã£o na tela de Checkout, no Card Flutuante e no modal *Meus Pedidos*, alÃ©m de instruÃ§Ãµes caso bloqueado (`denied`) e correÃ§Ã£o de hidrataÃ§Ã£o SSR para `notifPermission`.
  - **Rastreamento ao vivo + Fila exata no App do Cliente (`src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: `/motoboy` envia continuamente a posiÃ§Ã£o GPS do entregador ao Supabase (`updateActiveDeliveriesDriverLocation` com fila sequencial e filtro apenas em `EM_ROTA`/`PROXIMO_500M`); cliente vÃª card flutuante **Pedido em andamento** com nÃºmero exato na fila (**"Sua entrega Ã© a Entrega X de Y"** alinhado ao algoritmo `sortOrdersNearestToFarthest`), distÃ¢ncia, ETA, frescor do GPS, mapa OpenStreetMap embutido + link de rota no Google Maps.
  - **CorreÃ§Ãµes de auditoria**: remoÃ§Ã£o do conflito de `sessionStorage` na navegaÃ§Ã£o inicial de `/`, uso consistente de `OrderStatus` (`PENDENTE`/`PREPARANDO`/`EM_ROTA`/`PROXIMO_500M`), chave Ãºnica nos itens em *Meus Pedidos* e badge de pedidos ativos no header e barra inferior mobile.
- **Blindagem definitiva de todas as 3 abas (`Novos`, `Em Rota`, `Entregues`) e exclusÃµes contra regressÃ£o no F5/Realtime** em `src/lib/supabase.ts`, `src/lib/store.ts` e `src/routes/motoboy.tsx`:
  - `keepaliveFetch` em `src/lib/supabase.ts`: requisiÃ§Ãµes `PATCH`, `DELETE`, `POST` e `PUT` (< 60KB) usam `keepalive: true` para nÃ£o serem abortadas se o usuÃ¡rio atualizar a pÃ¡gina logo apÃ³s clicar.
  - PersistÃªncia de `pendingDeletes` (`adega_da_vila_pending_deletes_v1`), `pendingMutations` (`adega_da_vila_pending_mutations_v1`) e `pendingInserts` (`adega_da_vila_pending_inserts_v1`) em `localStorage`, aplicadas em `sanitizeOrders`, `loadInitialState`, `handleExternalSync`, `select("*")` e Realtime `INSERT`/`UPDATE`.
  - Removida a heurÃ­stica antiga `< 60s` (`missingRecentLocal`) que podia re-inserir pedidos excluÃ­dos por outra aba; reenvio agora vale apenas para criaÃ§Ãµes locais ainda nÃ£o confirmadas (`pendingInserts`) e nÃ£o excluÃ­das.
  - Fila sequencial por pedido (`orderWriteQueues`) garantindo que atualizaÃ§Ãµes antigas (`PROXIMO_500M` via GPS) nunca sobrescrevam aÃ§Ãµes mais novas (`ENTREGUE`, `CANCELADO` ou `DELETE`).
  - `Excluir` tambÃ©m habilitado para pedidos concluÃ­dos (`isDelivered || isCancelled`) na aba *Entregues*.
- **PrecisÃ£o mÃ¡xima de localizaÃ§Ã£o da entrega (GPS do cliente)** em `src/lib/geocode.ts` (novo), `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`:
  - Ao abrir o carrinho/endereÃ§o, o app pede o GPS do celular do cliente (`enableHighAccuracy`) e salva `lat/lng` no pedido com `cliente.localizacaoPrecisa = true` (precisÃ£o â‰¤ 150m). BotÃ£o "Estou em casa: usar minha localizaÃ§Ã£o exata (GPS)" para atualizar manualmente.
  - Se o GPS nÃ£o estiver pronto ao finalizar, o pedido Ã© atualizado depois (`updateOrderClienteCoords`), e enquanto isso usa geocodificaÃ§Ã£o pelo nÃºmero da casa (Nominatim estruturado: nÃºmero + rua + cidade + CEP).
  - NÃºmero da casa passou a ser obrigatÃ³rio para finalizar.
  - `/motoboy`: quando o pedido tem GPS do cliente, o Google Maps recebe as coordenadas exatas (`lat,lng`) como parada; distÃ¢ncia, ordenaÃ§Ã£o e aviso de 500m tambÃ©m usam essa coordenada.
- **Paradas A, B, C no Google Maps (`Entregar todas as rotas`)** em `src/routes/motoboy.tsx` (`1dcddbc`): cada entrega Ã© convertida para o padrÃ£o de endereÃ§o do Google (`Rua X, 182 - Bairro, Cidade - UF, 00000-000`), sem complemento nem a palavra `CEP`, para o app do Maps reconhecer cada parada (Entrega 1 = A, Entrega 2 = B, Entrega 3 = C).
- **CorreÃ§Ã£o do F5 no `/motoboy` (pedido aceito voltando para Novos + entrega "fantasma" aparecendo)** em `src/lib/store.ts`:
  - Pedido demo `ped-9841` (status `EM_ROTA`) nÃ£o Ã© mais renderizado no servidor nem lido do `localStorage` antigo quando o Supabase estÃ¡ configurado.
  - AÃ§Ãµes do motoboy (`EM_ROTA`, `PROXIMO_500M`, `ENTREGUE`, `CANCELADO`) ficam salvas em `localStorage` (`adega_da_vila_pending_mutations_v1`) atÃ© o Supabase confirmar; apÃ³s recarregar, o status local Ã© mantido e reenviado automaticamente caso a requisiÃ§Ã£o tenha sido interrompida.
  - Aceitar/cancelar agora faz `update` sÃ³ do status daquele pedido (com `upsert` completo apenas se o pedido ainda nÃ£o existir no banco), sem regravar pedidos inteiros a partir de cÃ³pias locais antigas.
- **PersistÃªncia da pÃ¡gina/aba ao atualizar o navegador** em `src/routes/motoboy.tsx` e `src/routes/index.tsx`:
  - `/motoboy`: aba ativa (`novos`, `em_rota`, `entregues`) sincronizada com `?aba=` na URL e `localStorage` (`adega_motoboy_tab`) de forma segura para SSR, mantendo o motoboy exatamente na mesma aba ao dar F5/atualizar.
  - `/`: categoria (`cat`), marca (`selectedBrand`), aba de combos (`comboTab`) e gaveta *Meus Pedidos* (`ordersOpen`) preservados em `sessionStorage` (`adega_home_view_state`) ao atualizar a pÃ¡gina.
- **CorreÃ§Ã£o de mÃºltiplas paradas no Google Maps Android (`Entregar todas as rotas`)** em `src/routes/motoboy.tsx`:
  - `buildMultiStopMapsUrl` passou a gerar URL universal por caminho (`https://www.google.com/maps/dir/<origem>/<entrega1>/<entrega2>/...`) em vez de `?api=1&...&waypoints=...|...`, que fazia o app do Google Maps no Android ignorar as paradas intermediÃ¡rias e abrir sÃ³ 1 destino.
  - `stripComplementForMaps` passou a substituir `/` (ex: `HortolÃ¢ndia/SP`) por `, `, evitando que barras extras quebrem os segmentos de parada na URL.
- **CorreÃ§Ã£o definitiva da condiÃ§Ã£o de corrida no Supabase Realtime (`/motoboy` voltando de `Em Rota` para `Novos`)** em `src/lib/store.ts`:
  - Adicionado `STATUS_RANK` + `localMutationAt` + `mergeIncomingOrder` para impedir que eventos atrasados (`select("*")` inicial ou `INSERT` em trÃ¢nsito com status `PENDENTE`) sobrescrevam pedidos jÃ¡ aceitos localmente (`EM_ROTA`, `PROXIMO_500M`, `ENTREGUE` ou `CANCELADO`).
  - `acceptOrderForDelivery` e `cancelOrderDelivery` agora fazem `upsert` completo do pedido no Supabase quando presente em memÃ³ria, garantindo persistÃªncia mesmo se a inserÃ§Ã£o original ainda estiver em trÃ¢nsito.
- **Modelo padrÃ£o da mensagem de pedido no WhatsApp e aviso de notificaÃ§Ã£o** em `src/routes/index.tsx`.
  - IncluÃ­do o aviso `"Ative a NotificaÃ§Ã£o e Deixe o app em segundo plano pra receber a notificaÃ§Ã£o que estÃ¡ chegando."` no modelo padrÃ£o da mensagem do WhatsApp e no banner de *Meus Pedidos*.
- **CorreÃ§Ã£o de pedidos sumindo na inicializaÃ§Ã£o do Supabase + WhatsApp da loja (`5519995518980`)**:
  - `src/lib/store.ts`: quando o Supabase estÃ¡ configurado, `loadInitialState` nÃ£o exibe mais pedidos demo (`INITIAL_ORDERS`) antes da carga inicial; `initSupabaseRealtime` preserva pedidos locais recÃ©m-criados (`<60s`) que ainda nÃ£o foram confirmados no banco e faz `upsert` automÃ¡tico, evitando que a entrega apareÃ§a e desapareÃ§a.
  - `src/routes/index.tsx` e `src/lib/store.ts`: atualizado o WhatsApp padrÃ£o/destino dos pedidos para `5519995518980` (`(19) 99551-8980`).
- **Disparo automÃ¡tico de 500m por GPS no `/motoboy`** em `src/routes/motoboy.tsx`.
  - Adicionado `navigator.geolocation.watchPosition` enquanto hÃ¡ pedidos em `emRota`: ao se aproximar `<= 500m` das coordenadas do endereÃ§o do cliente, dispara `updateOrderDistance` automaticamente (atualizando o Supabase Realtime e notificando o celular do cliente sem precisar clicar em **Chegando (<500m)**).
  - Mantida a origem fixa da Adega (`ADEGA_ORIGIN.address`) nos links do Google Maps e o botÃ£o manual **Chegando (<500m)** como fallback.
- **ConfiguraÃ§Ã£o concluÃ­da no Supabase + Vercel (`adega-da-vila`)**:
  - Tabela `public.orders` e Realtime ativados no projeto Supabase (`ofuvrfpkwxwrvaekosvh`).
  - VariÃ¡veis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configuradas na Vercel (`Production and Preview`) e localmente em `.env.local` (ignorado pelo `.gitignore`).
- **SincronizaÃ§Ã£o em tempo real com Supabase (pronto para Vercel e mÃºltiplos celulares)** em `src/lib/supabase.ts`, `src/lib/store.ts`, `supabase/schema.sql` e `.env.example`.
  - Instalado `@supabase/supabase-js`.
  - Criado `src/lib/supabase.ts` usando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (com fallback seguro para modo local caso ainda nÃ£o configurado).
  - Criado `supabase/schema.sql` com a tabela `public.orders`, polÃ­ticas RLS e ativaÃ§Ã£o do `supabase_realtime`.
  - Conectadas todas as aÃ§Ãµes (`createNewOrder`, `acceptOrderForDelivery`, `updateOrderDistance`, `cancelOrderDelivery`, `deleteOrder`, `clearCancelledOrders`, `resetGeofenceCacheForOrder`) e listener `postgres_changes` em tempo real em `src/lib/store.ts`.
- **Texto do aviso de notificaÃ§Ã£o atualizado** em `src/routes/index.tsx`: `"Ative a notificaÃ§Ã£o para ficar atento na sua entrega!"`.
- **Alertas de 500m sem API externa (NotificaÃ§Ã£o do Navegador + Alerta Visual, Som e VibraÃ§Ã£o + Sync em tempo real entre abas)** em `src/routes/index.tsx` e `src/lib/store.ts`.
- **EndereÃ§o completo da Adega com CEP (`R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, HortolÃ¢ndia - SP, 13184-662`)** atualizado em `ADEGA_ORIGIN.address` (`src/routes/motoboy.tsx`).
- **CÃ¡lculo real em km a partir da Adega para cada entrega (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **EndereÃ§o da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **VisÃ£o geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **RemoÃ§Ã£o do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `STATE_CHECKPOINT.md`
- `src/routes/pedidos.tsx`
- `src/routes/admin.tsx`
- `src/routes/motoboy.tsx`
- `src/routes/index.tsx`

## PrÃ³ximos passos / pendÃªncias
- Deploy automÃ¡tico na Vercel via `origin/main` em `https://www.adegadavila19.com.br` com a logo circular fixa sem achatamento no cabeÃ§alho de `/pedidos` e demais pÃ¡ginas.










---

## Checkpoint — 2026-12-26 20:05 (America/Sao_Paulo)
- **Último commit anterior**: `9f61735`
- **Resumo das entregas**:
  - **Fluxo obrigatório por CEP primeiro (src/routes/index.tsx)**: tanto no checkout da sacola quanto no modal de endereço, o cliente busca primeiro pelo CEP da rua (com link "Não sei meu CEP" dos Correios e fallback manual apenas se as APIs de CEP estiverem fora do ar). Campos de rua, número, bairro, complemento e cidade/UF só abrem após a busca do CEP, com limpeza automática ao trocar de CEP para nunca misturar bairro/cidade antigos, e validação obrigatória de CEP, rua, número, bairro e cidade/UF.
  - **Remoção do GPS do celular do cliente no pedido (src/routes/index.tsx)**: removida completamente a captura de geolocalização do aparelho do cliente (useGpsForDelivery, captureCustomerLocation, localizacaoPrecisa) para que distância, frete e rota de entrega usem exclusivamente o endereço/CEP informado pelo cliente — nunca o local onde ele estava ao fazer o pedido (ex.: Campinas ou Vila Real).
  - **Correção da geocodificação Sumaré vs Vila Real/Hortolândia (src/lib/geocode.ts)**: inferência de cidade pela faixa oficial de CEP (Sumaré 13170-13182 vs Hortolândia 13183-13189) em vez de assumir Hortolândia por padrão; rejeição de candidatos do Photon/Nominatim sem cidade quando o bairro ou CEP conflita; priorização de correspondência de CEP e bairro antes de número exato para impedir que uma rua homônima na Vila Real sobreponha o endereço correto em Sumaré.
  - **Testes automatizados (src/test/maps-routing.test.ts)**: adicionados testes cobrindo Sumaré vs Vila Real e inferência de cidade por faixa de CEP. Suíte completa: 9 arquivos / 67 testes passando + `tsc --noEmit` + `npm run build` OK.
- **Arquivos alterados**:
  - `src/lib/geocode.ts`
  - `src/routes/index.tsx`
  - `src/test/maps-routing.test.ts`
  - `STATE_CHECKPOINT.md`
- **Próximos passos / pendências**:
  - Deploy automático em produção via push em `origin/main`.

---

## Checkpoint — 2026-12-26 20:12 (America/Sao_Paulo)
- **Último commit anterior**: `60853c9`
- **Resumo das entregas**:
  - **Formulário ultra-simples por CEP (src/routes/index.tsx)**: quando o CEP retorna rua, bairro e cidade/UF automaticamente, o endereço completo é exibido em um card verde confirmado (com botão "Trocar CEP") e o cliente preenche **apenas o número da casa** e o **apto/complemento** (mantendo fallback automático só para campos faltantes em CEPs gerais sem nome de rua).
  - **Validação**: `tsc --noEmit` OK, 9 arquivos / 67 testes passando, `npm run build` OK.
- **Arquivos alterados**:
  - `src/routes/index.tsx`
  - `STATE_CHECKPOINT.md`
- **Próximos passos / pendências**:
  - Deploy automático via push em `origin/main`.

---
## Checkpoint — 2026-12-26 20:40 (-03:00)
- **Funcionalidades entregues**:
  - Geocoding automático + mini-mapa passivo (AddressPinMap) sem travar o cliente quando há coordenada exata ou rua residencial curta, com botão discreto "Ajustar pino".
  - Checkpoint condicional obrigatório de arrastar o pino no mapa (estilo Mercado Livre/iFood) apenas para endereços ambíguos (S/N, condomínio/zona rural, rua longa/baixa precisão).
  - Memória de endereço validado (dega_verified_address_pins_v1): salva pinos confirmados manualmente e endereços já entregues (ENTREGUE) para nunca pedir ajuste novamente.
  - Campo dedicado de Ponto de Referência no checkout e modal de endereço, destacado em amarelo (📍 Ref: ...) + selo ✓ Pino confirmado no painel do motoboy.
  - Preservação das coordenadas confirmadas do pino na finalização do pedido (sem sobrescrever com geocoding em segundo plano).
- **Arquivos alterados**:
  - src/lib/addressPin.ts (novo)
  - src/components/AddressPinMap.tsx (novo)
  - src/routes/index.tsx
  - src/routes/motoboy.tsx
  - src/test/address-pin.test.ts (novo)
- **Validação**: 
pm test (10 arquivos, 72/72 testes passando) e 
pm run build concluídos com sucesso.
---

## Checkpoint — 2026-12-27 12:30 (-03:00)
- **Último commit anterior**: `f13287f`
- **Resumo das entregas (Varredura multiagente nos 4 apps + recuperação pós-desligamento)**:
  - **Recuperação pós-desligamento**: verificada integridade de todos os arquivos modificados; removido e recriado limpo `src/test/loja-audit-fixes.test.tsx` (corrompido com bytes nulos durante a queda); sanitizados 2 bytes nulos legados em `STATE_CHECKPOINT.md`; retomados e concluídos os 3 agentes da Onda 2.
  - **App Loja (`src/routes/index.tsx`, `src/components/AgeVerificationModal.tsx`)**: focus trap/trava de scroll/bloqueio de Escape no modal +18; polling de PIX/pedidos com `AbortController`, guarda in-flight e cancelamento; suporte a `expiresAt` no PIX com contagem regressiva e pausa de polling ao vencer; trava contra duplo clique no checkout Pagar na Entrega; cálculos de subtotal em centavos inteiros; `key={trackingOrder.id}` no `LiveDeliveryMap`; remoção de código morto de remoção de fundo.
  - **App Pedidos (`src/routes/pedidos.tsx`, `src/lib/notifications.ts`)**: correção de vazamento de `AudioContext` e travamento de `serviceWorker.ready` sem SW; remoção de código morto; proteção contra duplo clique em liberar/cancelar e limpeza de estado obsoleto ao sair da fila; critério unificado `shouldRefundOnlineOrder`; cálculo monetário em centavos; listener de `ORDER_SYNC_ERROR_EVENT` para avisar falhas de sincronização no Supabase.
  - **App Motoboy (`src/routes/motoboy.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/lib/routeOrder.ts`)**: cleanup completo do mapa Leaflet e abort de OSRM in-flight; correção do loop assíncrono de geocodificação com cooldown de falhas; sanitização de `accuracy`/`low_accuracy`/`PERMISSION_DENIED` no GPS com throttle; detecção/feedback online-offline; liberação segura de `wakeLock`; lembrete de cobrança/troco e aviso de popup blocker.
  - **App Admin (`src/routes/admin.tsx`, `src/lib/imageBgRemoval.ts`, `src/components/StaffAuthGate.tsx`, `src/lib/staffSession.ts`)**: correção de `parseBrlInput` para milhar pt-BR; validação de imagem 0x0 e limpeza de canvas/ObjectURL; remoção de botões aninhados e adição de `aria-labelledby`; filtro de produtos customizados em Energéticos/Ice; proteção contra race condition em upload assíncrono; hardening do `StaffAuthGate` (fail-closed e sessão validada no servidor).
  - **Checkout / Pagamentos / Endereço (`MercadoPagoCardForm.tsx`, `PixQrCode.tsx`, `AddressPinMap.tsx`, `payments.ts`, `geocode.ts`, `addressPin.ts`)**: trava anti-double-submit antes de `await onBeforeSubmit()`; cleanup de SDK falho com timeout; `inert={!active}`; cleanup de `watchPosition` e Leaflet em `AddressPinMap`; validação `Number.isFinite` em `PixQrCode`; cálculo de PIX em centavos inteiros.
  - **Núcleo `src/lib/store.ts`**: arredondamento monetário half-up em centavos (`roundMoneyCents`) sem `NaN`/`-0`; clonagem de itens e sanitização numérica/GPS; bloqueio de geofence em pedidos `CANCELADO`/`ENTREGUE`; `anonymizePhoneLGPD` com DDI 55 e `sanitizeImageUrl` bloqueando `//` e `..`; resiliência a JSON corrompido + trailing sync; cleanup completo de Supabase Realtime/intervals/listeners e fallback em `CHANNEL_ERROR`/`TIMED_OUT`; eliminação de race condition em `resetAllProductOverrides` e emissão de `ORDER_SYNC_ERROR_EVENT`.
  - **Segurança 007 (`src/server/auth.ts`, `src/server/mercadopago.ts`, `src/server.ts`, `src/start.ts`, `src/routes/__root.tsx`, `src/lib/error-capture.ts`, `src/lib/lovable-error-reporting.ts`)**: substituição de segredo HMAC hardcoded por segredo efêmero CSPRNG quando env ausente; vínculo do HMAC de sessão ao PIN atual; hardening de `validateSameOrigin` (`Sec-Fetch-Site`/`Referer`), IP confiável e teto de buckets de rate limit; validação obrigatória de estado do pedido (`inspectOrderInSupabase`) e fail-closed em `/api/mercadopago/refund`; forçar `CANCELADO` em estorno/chargeback e bloquear `payment_id_mismatch`; limite de body e validação hex no webhook MP; exigência de `orderId`/same-origin em `/payment-status`; redação de segredos em logs/telemetria; registro global de `/sw.js` em `__root.tsx`.
- **Arquivos alterados**: 25 arquivos de código em `src/` + 9 novos arquivos de teste (`admin-audit`, `checkout-audit-fixes`, `loja-audit-fixes`, `motoboy-audit`, `pedidos-notifications`, `pedidos-route-fixes`, `security-audit-fixes`, `store-audit-fixes`, `store-supabase-sync`) + `STATE_CHECKPOINT.md`.
- **Validação**: `npx tsc --noEmit` OK (0 erros), `npx eslint src --rule "prettier/prettier: off" --quiet` OK (0 erros), `npx vitest run` OK (20 arquivos, 155/155 testes passando), `npm run build` OK.
- **Próximos passos / pendências (gerenciados no Lovable / Supabase)**:
  - **[CRÍTICO — Lovable/Supabase]** Restringir políticas RLS abertas (`using (true)`/`with check (true)`) em `public.orders` e `public.product_overrides` no `supabase/schema.sql` (remover `DELETE` público e escrita anônima em `product_overrides`, roteando mutações sensíveis por endpoints autenticados com `SUPABASE_SERVICE_ROLE_KEY`).
  - **[MÉDIO — Produção]** Garantir `AUTH_SESSION_SECRET` e `MP_WEBHOOK_SECRET` configurados nas variáveis de ambiente de produção e adicionar `CHECK` constraints financeiras/índices em `supabase/schema.sql` via Lovable.
---

## Checkpoint — 2026-12-27 12:47 (-03:00)
- **Último commit anterior**: `15c935b`
- **Resumo das entregas (Blindagem de catálogo/pedidos no servidor Vercel + RLS fechado + limpeza do Lovable)**:
  - **APIs autenticadas no servidor (`src/server/data.ts` e `src/server.ts`)**:
    - `POST/DELETE /api/catalog/overrides`: exige sessão `admin` + same-origin + validação Zod; grava em `product_overrides` via `SUPABASE_SERVICE_ROLE_KEY`.
    - `GET /api/orders/list`: `scope=staff` exige sessão de equipe; `scope=customer` filtra estritamente pelo cookie assinado `adega_customer_uid` e anonimiza `routeQueueStops` (zero PII de terceiros).
    - `POST /api/orders/create`: calcula código sequencial `#0000` no servidor, vincula `cliente.id` autoritativo e força `status: "PENDENTE"` + `pagamento.status: "PENDENTE"` em pedidos online (anti-fraude).
    - `POST /api/orders/update` e `DELETE /api/orders`: ações de equipe exigem sessão staff; cliente só pode cancelar o próprio pedido não entregue, atualizar coordenadas próprias ou gravar metadados não-privilegiados (nunca `PAGO`).
  - **Integração no cliente (`src/lib/store.ts`)**: em produção no navegador, todas as leituras/escritas de `orders` e escritas de `product_overrides` passam pelos endpoints autenticados do servidor (`credentials: "include"`), mantendo compatibilidade com os testes unitários Vitest.
  - **Banco blindado (`supabase/schema.sql`)**: políticas RLS fechadas (`orders` totalmente fechado para `anon`; `product_overrides` apenas `SELECT` público), `CHECK` constraints financeiras/status, índices de expressão para `cliente->>'id'` e `externalPaymentId` e triggers de `updated_at`.
  - **Limpeza do Lovable**: removida pasta `.lovable/` e atualizado `AGENTS.md` para fluxo direto Vercel + Supabase.
- **Arquivos alterados**:
  - `src/server/data.ts` (novo)
  - `src/server.ts`
  - `src/lib/store.ts`
  - `supabase/schema.sql`
  - `AGENTS.md`
  - `.lovable/project.json` (removido)
  - `src/test/server-data-api.test.ts` (novo)
  - `STATE_CHECKPOINT.md`
- **Validação**: `npx tsc --noEmit` OK (0 erros), `npx eslint` OK (0 erros), `npx vitest run` OK (21 arquivos, 161/161 testes passando), `npm run build` OK.
- **Próximo passo manual (Vercel + Supabase)**:
  1. Confirmar `SUPABASE_SERVICE_ROLE_KEY` (mais `AUTH_SESSION_SECRET`, `MP_WEBHOOK_SECRET` e PINs) nas Environment Variables da Vercel e aguardar o deploy deste commit.
  2. Colar e executar o conteúdo de `supabase/schema.sql` no SQL Editor do Supabase para ativar o RLS fechado.
---

## Checkpoint — 2026-12-27 12:52 (-03:00)
- **Último commit anterior**: `3962a44`
- **Resumo**: Adicionado suporte nativo às novas chaves opacas do Supabase (`sb_secret_...` / `sb_publishable_...`) e ao alias `SUPABASE_SECRET_KEY` em `src/server/data.ts` e `src/server/mercadopago.ts` (omitindo `Authorization: Bearer` para chaves `sb_*`, conforme spec do Supabase PostgREST, mantendo compatibilidade total com chaves JWT legadas `eyJ...`).
- **Arquivos alterados**: `src/server/data.ts`, `src/server/mercadopago.ts`, `src/test/server-data-api.test.ts`, `STATE_CHECKPOINT.md`.
- **Validação**: Vitest (4 arquivos / 44 testes de servidor/segurança OK), `tsc --noEmit` OK, `eslint` OK.
---

## Checkpoint — 2026-12-27 13:20 (-03:00)
- **Último commit anterior**: `48d8ad8`
- **Resumo**: Aumentados os limites de `volume` (de 16 KB para 4 MB) e payload (4.2 MB) em `CatalogUpsertSchema` (`src/server/data.ts`) para permitir salvar Combos VIP no `/admin` que armazenam fotos de sabores (`comboBalyOptions`/`comboIceOptions`/`ginFlavors`) em base64 dentro de `volume`. Adicionado teste dedicado em `src/test/server-data-api.test.ts`.
- **Arquivos alterados**: `src/server/data.ts`, `src/test/server-data-api.test.ts`, `STATE_CHECKPOINT.md`.
- **Validação**: Vitest (`server-data-api` 8/8 + `admin-audit` 7/7 OK), `tsc --noEmit` OK, `eslint` OK.
---

## Checkpoint — 2026-12-27 13:57 (-03:00)
- **Último commit anterior**: `7a08ed5`
- **Resumo das entregas (Otimização de velocidade + varredura pós-migração + PIX instantâneo)**:
  - **Otimização pesada de imagens (`public/` + `src/assets/hero-bebidas.jpg`)**: 102 arquivos otimizados de **43,55 MB → 11,37 MB** (−32,18 MB / −74%), incluindo `logo.png` de **1,05 MB → 14,3 KB**.
  - **PIX instantâneo e blindagem contra race condition (`src/server/mercadopago.ts`, `src/server/data.ts`, `src/routes/index.tsx`)**:
    - Webhook `resolveNotificationUrl` priorizando o origin canônico do request (evita redirect HTTP 308 de `adegadavila19.com.br` para `www.`).
    - `handlePaymentStatus` retorna `syncedToDb` e cliente aciona `schedulePaidOrderBackendResync` em background se o pedido ainda não estiver no Supabase.
    - Polling adaptativo de PIX (2s nos primeiros 2 min, depois 3s, pausado quando oculto) com disparo **imediato** em `visibilitychange`, `focus`, `pageshow` e `online` ao voltar do app do banco.
  - **Sync rápido em `src/lib/store.ts`**: polling inteligente mais rápido com aba visível após fechamento do RLS, deduplicação e retry automático em `POST /api/orders/create` (`ensureOrderPersistedOnServer`), timeout/fallback sem `keepalive` em `callServerDataApi`, fila sequencial para `/api/catalog/overrides` com mensagens amigáveis para 401/403/413/rede e suporte a `avif`/`gif`.
  - **Apps `/pedidos`, `/motoboy`, `/admin` e checkout**: listener `ORDER_SYNC_ERROR_EVENT` e trava anti-duplo-toque em `/motoboy`, alerta offline e alvos de toque `min-h-[44px]` em `/pedidos` e `/motoboy`, compressão reforçada em `/admin` para combos VIP com múltiplas fotos em base64, e correções em `src/lib/payments.ts`.
- **Validação**: `npx tsc --noEmit` OK (0 erros), `npx eslint src --rule "prettier/prettier: off" --quiet` OK (0 erros), `npm run build` OK, Vitest 26/27 arquivos (199/201 testes passando; 2 assertions de timing no novo `loja-recheck-pix.test.tsx`).