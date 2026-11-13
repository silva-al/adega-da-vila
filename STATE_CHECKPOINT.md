# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-11-13 16:24 (-03:00)  
**Branch:** `main` (`origin`)  

## Últimas funcionalidades e correções entregues
- **Origem fixa da moto na Adega da Vila até o motoboy iniciar o trajeto real (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - `DEFAULT_DRIVER.lat/lng` configurado exatamente nas coordenadas da Adega (`-22.8742, -47.2138` em Hortolândia/SP).
  - Em `src/routes/index.tsx`, `trackingDriverLive` agora inicia a rota da moto sempre na **Adega da Vila** (`ADEGA_ORIGIN`), mostrando a distância real da loja até o cliente e só atualizando a posição da moto para o GPS do celular quando o motoboy estiver em trânsito com sinal ativo.
- **Correção da precisão do pino da casa (`🏠`) no mapa ao pedir no próprio endereço (`src/routes/index.tsx`, `src/lib/geocode.ts`, `src/lib/routeOrder.ts`)**:
  - `useGpsForDelivery` reativado por padrão com sincronização inteligente: ao abrir a sacola/endereço, captura um snapshot único do GPS do cliente (desligado logo após confirmar o pedido).
  - Quando o cliente pede no próprio endereço (`dist <= 400m` se número existir no OSM ou `<= 1000m` ao longo da mesma rua), o pino `🏠` usa o ponto exato onde ele pediu — evitando cair no meio/fim da rua (~113m longe quando o OSM não tem o número da casa). Se pedir longe (trabalho/mercado), descarta o GPS e prioriza o endereço digitado.
  - Melhorado fallback de `geocodeAppAddress` em `src/lib/geocode.ts` usando `postalcode` (CEP) junto da rua para acertar o quarteirão em ruas longas.
- **Rastreamento reformulado: barra fina no rodapé + tela cheia estilo Uber (`src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
  - Substituído o card flutuante grande (que cobria os produtos e repetia o texto da entrega) por uma barra fina discreta no rodapé (`Ver mapa`) sem obstruir a vitrine e sem conflitar com o botão flutuante do WhatsApp.
  - Ao tocar na barra (ou em *Acompanhar Entrega ao Vivo* / *Acompanhar no mapa*), abre um painel amplo estilo Uber (`trackingSheetOpen`) com mapa noturno grande (`42vh`), barra de progresso em 4 etapas (*Recebido → Separando → Em rota → Chegando*), ETA + fila sem repetição (`Entrega X de Y`), nome/GPS do motoboy e endereço.
  - Adicionado `map.invalidateSize()` ao abrir o componente no modal para evitar tiles deslocados.
- **Mapa estilo Uber com fundo noturno real sem `API KEY REQUIRED` (`src/components/LiveDeliveryMap.tsx`)**:
  - Substituídos os tiles da CartoDB (que exibiam marca d'água `API KEY REQUIRED`) por OpenStreetMap com fallback automático para Esri World Street Map e filtro CSS noturno para combinar com o tema da loja sem afetar os pinos (`🛵`, `🏠`) e o traçado em verde brilhante.
  - Adicionado limite mínimo de deslocamento (25m) para evitar reconsultas desnecessárias ao OSRM.
- **Mapa estilo Uber com traçado das ruas (rota em verde) e ícone de moto em tempo real (`src/components/LiveDeliveryMap.tsx`, `src/routes/index.tsx`)**:
  - Substituído o iframe genérico antigo do OpenStreetMap por um componente dinâmico de mapa via Leaflet + OSRM.
  - Desenha a linha verde exata que acompanha o traçado das ruas da cidade ligando a moto do entregador até a casa do cliente.
  - Ícone de moto estilizado com efeito de pulso ao vivo em movimento (`🛵`) e pino de destino na residência (`🏠`), com enquadramento automático do trajeto.
- **Finalização direta no App sem redirecionar para WhatsApp + Tela de Confirmação do Pedido + Botão flutuante de atendimento WhatsApp**:
  - Removido o botão de finalizar via WhatsApp da sacola: o cliente escolhe entre **Pix** e **Cartão na Entrega (Maquininha)** e finaliza diretamente pelo app.
  - Implementada tela modal de **Pedido Confirmado** imediata ao finalizar (`PEDIDO CONFIRMADO`), exibindo código do pedido, endereço, itens e botão direto para **Acompanhar Entrega ao Vivo**.
  - Adicionado botão flutuante oficial do WhatsApp no canto inferior da tela para o cliente tirar dúvidas e falar com a loja a qualquer momento.
  - Sincronização inteligente: o pedido tira uma foto instantânea (snapshot) do GPS no momento do pedido. Se o GPS capturado estiver próximo da residência (<= 800m), ele anexa as coordenadas; se a pessoa estiver longe (trabalho, mercado), prevalece 100% o endereço digitado.
- **Prioridade absoluta para o endereço digitado pelo cliente (GPS apenas como apoio opcional)** em `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/index.tsx` e `src/routes/motoboy.tsx`:
  - `getMapsDestination` agora prioriza **sempre** o endereço digitado completo (rua, número, bairro, cidade/UF e CEP, preservando o número e normalizando `nº`) nas rotas individuais e de múltiplas paradas (`A, B, C...`), usando coordenadas apenas se não houver endereço digitado.
  - Em `src/routes/index.tsx`, `useGpsForDelivery` passa a iniciar desmarcado (opt-in explícito), `handleFinalizeOrder` exige rua + número preenchidos e sempre geocodifica o endereço digitado (`geocodeAppAddress`); mesmo quando o GPS de apoio é anexado, ele é descartado (`force=true`) caso fique a mais de 800m do endereço digitado (ex.: cliente pediu e saiu / pediu de outro lugar).
  - Em `src/routes/motoboy.tsx`, todas as entregas ativas geocodificam o endereço digitado para distância/ordenação, e o pino GPS (quando anexado) aparece apenas como botão secundário de apoio (`Ver pino GPS de apoio`).
- **GPS de precisão cirúrgica + Notificações em segundo plano + Card ao vivo "Pedido em andamento" com fila e mapa do motoboy** em `public/sw.js`, `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx` e `src/routes/index.tsx`:
  - **Localização exata no pedido (`src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: coleta progressiva de GPS via `watchPosition` (até 15s, parando antes com precisão `<= 15m`), mantendo menor margem de erro até `150m`, alerta quando impreciso (`> 150m`) e opção de confirmar uso do GPS salvo no pedido (`accuracyMetros`). No `/motoboy`, coordenadas exatas são enviadas ao Google Maps sem perda por encoding (`%2C` preservado como `,`) e com badge indicando GPS exato vs endereço digitado.
  - **Notificações confiáveis no Android Chrome (`public/sw.js`, `src/routes/index.tsx`)**: Service Worker dedicado (`public/sw.js`) para `ServiceWorkerRegistration.showNotification` com foco ao clicar, botões explícitos de ativação na tela de Checkout, no Card Flutuante e no modal *Meus Pedidos*, além de instruções caso bloqueado (`denied`) e correção de hidratação SSR para `notifPermission`.
  - **Rastreamento ao vivo + Fila exata no App do Cliente (`src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: `/motoboy` envia continuamente a posição GPS do entregador ao Supabase (`updateActiveDeliveriesDriverLocation` com fila sequencial e filtro apenas em `EM_ROTA`/`PROXIMO_500M`); cliente vê card flutuante **Pedido em andamento** com número exato na fila (**"Sua entrega é a Entrega X de Y"** alinhado ao algoritmo `sortOrdersNearestToFarthest`), distância, ETA, frescor do GPS, mapa OpenStreetMap embutido + link de rota no Google Maps.
  - **Correções de auditoria**: remoção do conflito de `sessionStorage` na navegação inicial de `/`, uso consistente de `OrderStatus` (`PENDENTE`/`PREPARANDO`/`EM_ROTA`/`PROXIMO_500M`), chave única nos itens em *Meus Pedidos* e badge de pedidos ativos no header e barra inferior mobile.
- **Blindagem definitiva de todas as 3 abas (`Novos`, `Em Rota`, `Entregues`) e exclusões contra regressão no F5/Realtime** em `src/lib/supabase.ts`, `src/lib/store.ts` e `src/routes/motoboy.tsx`:
  - `keepaliveFetch` em `src/lib/supabase.ts`: requisições `PATCH`, `DELETE`, `POST` e `PUT` (< 60KB) usam `keepalive: true` para não serem abortadas se o usuário atualizar a página logo após clicar.
  - Persistência de `pendingDeletes` (`adega_da_vila_pending_deletes_v1`), `pendingMutations` (`adega_da_vila_pending_mutations_v1`) e `pendingInserts` (`adega_da_vila_pending_inserts_v1`) em `localStorage`, aplicadas em `sanitizeOrders`, `loadInitialState`, `handleExternalSync`, `select("*")` e Realtime `INSERT`/`UPDATE`.
  - Removida a heurística antiga `< 60s` (`missingRecentLocal`) que podia re-inserir pedidos excluídos por outra aba; reenvio agora vale apenas para criações locais ainda não confirmadas (`pendingInserts`) e não excluídas.
  - Fila sequencial por pedido (`orderWriteQueues`) garantindo que atualizações antigas (`PROXIMO_500M` via GPS) nunca sobrescrevam ações mais novas (`ENTREGUE`, `CANCELADO` ou `DELETE`).
  - `Excluir` também habilitado para pedidos concluídos (`isDelivered || isCancelled`) na aba *Entregues*.
- **Precisão máxima de localização da entrega (GPS do cliente)** em `src/lib/geocode.ts` (novo), `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`:
  - Ao abrir o carrinho/endereço, o app pede o GPS do celular do cliente (`enableHighAccuracy`) e salva `lat/lng` no pedido com `cliente.localizacaoPrecisa = true` (precisão ≤ 150m). Botão "Estou em casa: usar minha localização exata (GPS)" para atualizar manualmente.
  - Se o GPS não estiver pronto ao finalizar, o pedido é atualizado depois (`updateOrderClienteCoords`), e enquanto isso usa geocodificação pelo número da casa (Nominatim estruturado: número + rua + cidade + CEP).
  - Número da casa passou a ser obrigatório para finalizar.
  - `/motoboy`: quando o pedido tem GPS do cliente, o Google Maps recebe as coordenadas exatas (`lat,lng`) como parada; distância, ordenação e aviso de 500m também usam essa coordenada.
- **Paradas A, B, C no Google Maps (`Entregar todas as rotas`)** em `src/routes/motoboy.tsx` (`1dcddbc`): cada entrega é convertida para o padrão de endereço do Google (`Rua X, 182 - Bairro, Cidade - UF, 00000-000`), sem complemento nem a palavra `CEP`, para o app do Maps reconhecer cada parada (Entrega 1 = A, Entrega 2 = B, Entrega 3 = C).
- **Correção do F5 no `/motoboy` (pedido aceito voltando para Novos + entrega "fantasma" aparecendo)** em `src/lib/store.ts`:
  - Pedido demo `ped-9841` (status `EM_ROTA`) não é mais renderizado no servidor nem lido do `localStorage` antigo quando o Supabase está configurado.
  - Ações do motoboy (`EM_ROTA`, `PROXIMO_500M`, `ENTREGUE`, `CANCELADO`) ficam salvas em `localStorage` (`adega_da_vila_pending_mutations_v1`) até o Supabase confirmar; após recarregar, o status local é mantido e reenviado automaticamente caso a requisição tenha sido interrompida.
  - Aceitar/cancelar agora faz `update` só do status daquele pedido (com `upsert` completo apenas se o pedido ainda não existir no banco), sem regravar pedidos inteiros a partir de cópias locais antigas.
- **Persistência da página/aba ao atualizar o navegador** em `src/routes/motoboy.tsx` e `src/routes/index.tsx`:
  - `/motoboy`: aba ativa (`novos`, `em_rota`, `entregues`) sincronizada com `?aba=` na URL e `localStorage` (`adega_motoboy_tab`) de forma segura para SSR, mantendo o motoboy exatamente na mesma aba ao dar F5/atualizar.
  - `/`: categoria (`cat`), marca (`selectedBrand`), aba de combos (`comboTab`) e gaveta *Meus Pedidos* (`ordersOpen`) preservados em `sessionStorage` (`adega_home_view_state`) ao atualizar a página.
- **Correção de múltiplas paradas no Google Maps Android (`Entregar todas as rotas`)** em `src/routes/motoboy.tsx`:
  - `buildMultiStopMapsUrl` passou a gerar URL universal por caminho (`https://www.google.com/maps/dir/<origem>/<entrega1>/<entrega2>/...`) em vez de `?api=1&...&waypoints=...|...`, que fazia o app do Google Maps no Android ignorar as paradas intermediárias e abrir só 1 destino.
  - `stripComplementForMaps` passou a substituir `/` (ex: `Hortolândia/SP`) por `, `, evitando que barras extras quebrem os segmentos de parada na URL.
- **Correção definitiva da condição de corrida no Supabase Realtime (`/motoboy` voltando de `Em Rota` para `Novos`)** em `src/lib/store.ts`:
  - Adicionado `STATUS_RANK` + `localMutationAt` + `mergeIncomingOrder` para impedir que eventos atrasados (`select("*")` inicial ou `INSERT` em trânsito com status `PENDENTE`) sobrescrevam pedidos já aceitos localmente (`EM_ROTA`, `PROXIMO_500M`, `ENTREGUE` ou `CANCELADO`).
  - `acceptOrderForDelivery` e `cancelOrderDelivery` agora fazem `upsert` completo do pedido no Supabase quando presente em memória, garantindo persistência mesmo se a inserção original ainda estiver em trânsito.
- **Modelo padrão da mensagem de pedido no WhatsApp e aviso de notificação** em `src/routes/index.tsx`.
  - Incluído o aviso `"Ative a Notificação e Deixe o app em segundo plano pra receber a notificação que está chegando."` no modelo padrão da mensagem do WhatsApp e no banner de *Meus Pedidos*.
- **Correção de pedidos sumindo na inicialização do Supabase + WhatsApp da loja (`5519995518980`)**:
  - `src/lib/store.ts`: quando o Supabase está configurado, `loadInitialState` não exibe mais pedidos demo (`INITIAL_ORDERS`) antes da carga inicial; `initSupabaseRealtime` preserva pedidos locais recém-criados (`<60s`) que ainda não foram confirmados no banco e faz `upsert` automático, evitando que a entrega apareça e desapareça.
  - `src/routes/index.tsx` e `src/lib/store.ts`: atualizado o WhatsApp padrão/destino dos pedidos para `5519995518980` (`(19) 99551-8980`).
- **Disparo automático de 500m por GPS no `/motoboy`** em `src/routes/motoboy.tsx`.
  - Adicionado `navigator.geolocation.watchPosition` enquanto há pedidos em `emRota`: ao se aproximar `<= 500m` das coordenadas do endereço do cliente, dispara `updateOrderDistance` automaticamente (atualizando o Supabase Realtime e notificando o celular do cliente sem precisar clicar em **Chegando (<500m)**).
  - Mantida a origem fixa da Adega (`ADEGA_ORIGIN.address`) nos links do Google Maps e o botão manual **Chegando (<500m)** como fallback.
- **Configuração concluída no Supabase + Vercel (`adega-da-vila`)**:
  - Tabela `public.orders` e Realtime ativados no projeto Supabase (`ofuvrfpkwxwrvaekosvh`).
  - Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configuradas na Vercel (`Production and Preview`) e localmente em `.env.local` (ignorado pelo `.gitignore`).
- **Sincronização em tempo real com Supabase (pronto para Vercel e múltiplos celulares)** em `src/lib/supabase.ts`, `src/lib/store.ts`, `supabase/schema.sql` e `.env.example`.
  - Instalado `@supabase/supabase-js`.
  - Criado `src/lib/supabase.ts` usando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (com fallback seguro para modo local caso ainda não configurado).
  - Criado `supabase/schema.sql` com a tabela `public.orders`, políticas RLS e ativação do `supabase_realtime`.
  - Conectadas todas as ações (`createNewOrder`, `acceptOrderForDelivery`, `updateOrderDistance`, `cancelOrderDelivery`, `deleteOrder`, `clearCancelledOrders`, `resetGeofenceCacheForOrder`) e listener `postgres_changes` em tempo real em `src/lib/store.ts`.
- **Texto do aviso de notificação atualizado** em `src/routes/index.tsx`: `"Ative a notificação para ficar atento na sua entrega!"`.
- **Alertas de 500m sem API externa (Notificação do Navegador + Alerta Visual, Som e Vibração + Sync em tempo real entre abas)** em `src/routes/index.tsx` e `src/lib/store.ts`.
- **Endereço completo da Adega com CEP (`R. Agnaldo Roberto Zanre, 550 - Parque Sao Miguel, Hortolândia - SP, 13184-662`)** atualizado em `ADEGA_ORIGIN.address` (`src/routes/motoboy.tsx`).
- **Cálculo real em km a partir da Adega para cada entrega (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Endereço da Adega fixo como origem no Maps + destaque em vermelho para Entrega 2+ (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Visão geral numerada das entregas ("Entrega 1", "Entrega 2"...) na aba `Em Rota` (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Remoção do complemento apenas na rota do Google Maps (`/motoboy`)** em `src/routes/motoboy.tsx`.
- **Excluir pedidos cancelados da tela do Motoboy (`/motoboy`)** em `src/routes/motoboy.tsx` e `src/lib/store.ts`.

## Arquivos alterados nesta etapa
- `public/sw.js` (novo)
- `src/lib/routeOrder.ts` (novo)
- `src/lib/store.ts`
- `src/routes/motoboy.tsx`
- `src/routes/index.tsx`
- `STATE_CHECKPOINT.md`

## Próximos passos / pendências
- Deploy automático na Vercel em `https://adega-da-vila.vercel.app` após push em `origin/main` e teste real em dois celulares (cliente em `/` e entregador em `/motoboy`) para confirmar permissão de notificação, precisão do GPS e rastreio ao vivo.
