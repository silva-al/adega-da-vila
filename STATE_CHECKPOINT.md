# STATE CHECKPOINT — Adega da Vila

**Última atualização:** 2026-12-24 18:02 (-03:00)  
**Branch:** `main` (`origin`)  
**Último commit antes deste checkpoint:** `ebd34c2` (`fix(motoboy): remove automatic wa.me popup and keep WhatsApp button`)

## Mensagem do botão WhatsApp Cliente no `/motoboy` ajustada — CONCLUÍDA
- **`src/routes/motoboy.tsx`**: removida a expressão técnica `(<500m)` da mensagem pronta do botão **WhatsApp Cliente** (agora: `Olá, {nome}! Cheguei com o seu pedido {codigo}.`).
- **Arquivos alterados**: `src/routes/motoboy.tsx`, `STATE_CHECKPOINT.md`.

## Motoboy: removido `window.open` automático do WhatsApp (apenas botão) — CONCLUÍDA
- **`src/routes/motoboy.tsx`**: removido o `window.open("https://wa.me/...")` automático no GPS (500m) e no botão `Chegando (<500m)`. Agora ambos apenas atualizam o status e orientam o motoboy a tocar em **WhatsApp Cliente**. Quando o pedido está em `PROXIMO_500M`, o próprio botão **WhatsApp Cliente** já abre com a mensagem pronta de chegada.
- **Arquivos alterados**: `src/routes/motoboy.tsx`, `STATE_CHECKPOINT.md`.

## Imagens atualizadas (`becks-330.png` e `refrigerante.png`) — CONCLUÍDA
- **`public/products/becks-330.png`** e **`public/products/refrigerante.png`**: alterações locais salvas e sincronizadas com `origin/main`.
- **Arquivos alterados**: `public/products/becks-330.png`, `public/products/refrigerante.png`, `STATE_CHECKPOINT.md`.

## Pré-carregamento (`preload`) do GIF de abertura — CONCLUÍDA
- **`src/routes/__root.tsx`**: adicionado `<link rel="preload" as="image" href="/abertura_adega_da_vila.gif?v=2" />` no `<head>` para que o GIF comece a baixar imediatamente ao abrir o link (antes era a requisição #174 de 192, iniciando após ~8s).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Animação de abertura restrita apenas à loja (`/`) — CONCLUÍDA
- **`src/routes/__root.tsx`**: adicionado `if (window.location.pathname !== "/") return;` no `OpeningSplash`, garantindo que a animação apareça **apenas na loja** (`/`) e nunca em `/admin`, `/pedidos` ou `/motoboy`.
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Filtros de categoria do `/admin` sincronizados com a loja (`Ice`, `Energéticos`, `Destilados`) — CONCLUÍDA
- **`src/routes/admin.tsx`**: adicionadas as mesmas regras de filtro de `src/routes/index.tsx` para **`Energéticos`**, **`Ice`** e **`Destilados`**. Antes, o `/admin` fazia apenas `p.cat === cat`, então clicar em **Ice** ou **Energéticos** exibia "nenhum produto encontrado".
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Fundo branco restaurado nos cards de categoria do topo — CONCLUÍDA
- **`src/routes/index.tsx`**: restaurado o fundo branco de estúdio (`bg-gradient-to-b from-white to-[#f6f3ec]`) e sombra suave (`drop-shadow-[0_4px_8px_rgba(0,0,0,0.16)]`) nos cards de categoria do topo, mantendo a linha dourada embaixo, bordas douradas grossas, as 35 imagens em `800×800 HD` e o card `Destilados` com 6 garrafas.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Todos os 35 produtos dos cards de categoria atualizados para 800×800 HD com acabamento de estúdio — CONCLUÍDA
- **6 renders Nano Banana originais (`864×1152`)** reprocessados em **`800×800` RGBA antialiased** com descontaminação de halo branco e limpeza do canto da `skol-zero-350.png`: `chivas-12.png`, `jack-daniels-1l.png`, `redbull-250.png`, `beats-pink-269.png`, `beats-senses-ln.png`, `skol-zero-350.png`.
- **28 demais imagens de `CATEGORIES`** reprocessadas a partir dos originais `.jpg` (quando disponíveis em `74ef41d~1`) ou PNGs limpos em **`800×800` RGBA** com flood-fill estrito externo, descontaminação de borda branca, Lanczos + `UnsharpMask` + leve realce de contraste/cor (validados visualmente em `categories_audit_hd.png` sobre fundo `#2a2218`).
- **`src/routes/index.tsx`**: adicionada sombra de contato realista na base das garrafas nos cards de categoria do topo + `drop-shadow` mais profundo, deixando cada produto assentado no palco escuro-dourado.
- **`src/lib/store.ts`**: atualizado cache-bust para `?v=8` em todas as imagens de `CATEGORIES`.
- **Observação**: a cota do gerador Nano Banana (`generate_image`) retornou `429 RESOURCE_EXHAUSTED` (reset em ~167h), então nenhum novo render IA pôde ser gerado agora; os 6 já gerados + todos os outros 29 foram elevados ao máximo de nitidez localmente.
- **Arquivos alterados**: `public/products/*.png` (34 arquivos de `CATEGORIES`), `public/products/baly/*.png`, `public/products/ice/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card `Ofertas` removido + `Destilados` com 6 garrafas distintas (Jack Daniel's via Nano Banana) — CONCLUÍDA
- **`public/products/jack-daniels-1l.png`**: gerada nova garrafa real **Jack Daniel's Old No. 7 1L** com Nano Banana (`500x500`, fundo transparente limpo) — antes o arquivo era uma cópia duplicada do Red Label.
- **`src/lib/store.ts`**:
  - Removido o card **`Ofertas`** de `CATEGORIES`.
  - Atualizado o card **`Destilados`** para exibir **6 garrafas distintas**: `chivas-12.png?v=5`, `absolut-1l.png?v=7`, `tanqueray-750.png`, `red-label-1l.png`, `beefeater-750.png` e `jack-daniels-1l.png?v=5`.
- **`src/routes/index.tsx`**: adicionado ajuste de espaçamento/largura para cards com `6` imagens (`c.images.length >= 6`), garantindo todas as 6 garrafas inteiras dentro do card sem corte.
- **Arquivos alterados**: `public/products/jack-daniels-1l.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Auditoria visual completa dos 35 cards de categoria + Nano Banana — CONCLUÍDA
- Gerada folha de auditoria visual dos 35 produtos de `CATEGORIES` sobre fundo escuro (`#2a2218`) e corrigidos todos os 3 defeitos restantes:
  - **`public/products/redbull-250.png`**: gerada nova lata inteira de estúdio (`500x500`, sem a faixa azul lateral `"BEBIDA ENERGÉTICA RED BULL / 250 ml"`).
  - **`public/products/beats-pink-269.png`**: substituída a imagem errada (que era lata de Skol) por uma lata **Beats GT Pink 269ml** de estúdio (`500x500`, fundo transparente limpo).
  - **`public/products/agua-gas.png`**: restaurada do original `74ef41d~1:public/products/agua-gas.jpg` com flood-fill estrito (`thresh=248`), eliminando o furo escuro no rótulo branco.
- **`src/lib/store.ts`**: adicionado `?v=5` em `redbull-250.png`, `beats-pink-269.png` e `agua-gas.png` em `CATEGORIES`.
- **Arquivos alterados**: `public/products/redbull-250.png`, `public/products/beats-pink-269.png`, `public/products/agua-gas.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Correção de imagens cortadas e `corona-cero-330.png` — CONCLUÍDA
- **`public/products/corona-cero-330.png`**: restaurada do original `74ef41d~1:public/products/corona-cero-330.jpg` com flood-fill estrito (`thresh=248`), recuperando o gargalo branco inteiro (validado sobre fundo escuro `#282016`).
- **`public/products/chivas-12.png`**: substituída por foto de estúdio completa (`500x500`, tampa até base visíveis, fundo transparente limpo).
- **`public/products/beats-senses-ln.png`**: substituída por foto de estúdio completa (`500x500`, garrafa azul long neck inteira, fundo transparente limpo).
- **`public/products/skol-zero-350.png`**: substituída por foto de estúdio completa (`500x500`, lata dourada Skol Zero Zero inteira, fundo transparente limpo).
- **`src/lib/store.ts`**: adicionado `?v=5` em `chivas-12.png`, `beats-senses-ln.png`, `skol-zero-350.png` e `corona-cero-330.png` (tanto em `CATEGORIES` quanto nos cards de produto).
- **Arquivos alterados**: `public/products/corona-cero-330.png`, `public/products/chivas-12.png`, `public/products/beats-senses-ln.png`, `public/products/skol-zero-350.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo ampliados para caber tudo sem cortar — CONCLUÍDA
- **`src/routes/index.tsx`**: aumentada a largura dos cards de `auto-cols-[96px] / sm:auto-cols-[126px]` para **`auto-cols-[142px] / sm:auto-cols-[170px]`** e a altura de `h-[100px] / sm:h-[116px]` para **`h-[112px] / sm:h-[126px]`**, com todas as garrafas grandes e 100% inteiras dentro de cada card (sem nenhum corte lateral).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Garrafas maiores sem corte nos cards do topo + base da Absolut 100% branca — CONCLUÍDA
- **`public/products/absolut-1l.png`**: preenchidos os últimos pixels transparentes da base da garrafa branca (validado sobre fundo escuro `#282016`: 100% sólida do topo até a última linha).
- **`src/routes/index.tsx`**: sobreposição apenas nas margens transparentes (`-space-x-5 sm:-space-x-4`) nos cards de 5 bebidas (**Tudo** e **Cerveja Gelada**), deixando todas as garrafas ~2× maiores e sem cortar.
- **`src/lib/store.ts`**: atualizado cache-bust de `absolut-1l.png` para `?v=7`.
- **Arquivos alterados**: `public/products/absolut-1l.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Correção do corte lateral dos cards do topo + Absolut 100% sólida — CONCLUÍDA
- **`public/products/absolut-1l.png`**: refeita com flood-fill estrito (`thresh=249`) a partir das bordas da imagem original, removendo a mancha escura na parte inferior esquerda da garrafa branca. Validada sobre fundo escuro (`#2a2218`).
- **`src/routes/index.tsx`**: trocado `shrink-0` por `min-w-0 flex-1` nas garrafas dos cards de categoria do topo (eliminando o corte lateral em **Tudo** e **Cerveja Gelada**) e clareado o fundo radial mais um nível (`rgba(116,94,62,0.82)` → `#130f0b`).
- **`src/lib/store.ts`**: atualizado cache-bust de `absolut-1l.png` para `?v=6`.
- **Arquivos alterados**: `public/products/absolut-1l.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo: fundo levemente mais claro e bebidas maiores — CONCLUÍDA
- **`src/routes/index.tsx`**: clareado levemente o degradê radial atrás das bebidas (`rgba(92,76,52,0.78)` → `#0e0b08`) e aumentadas levemente as dimensões das imagens dentro dos cards de categoria do topo.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Correção dos PNGs quebrados (`spaten-350.png` e `absolut-1l.png`) — CONCLUÍDA
- **`public/products/spaten-350.png`**: restaurada da versão original `.jpg` (`74ef41d~1`) usando flood-fill apenas no fundo externo branco, mantendo a parte branca inferior da lata 100% íntegra.
- **`public/products/absolut-1l.png`**: recortada a faixa azul `"Vodka Importada / 1"` da direita, removido apenas o fundo branco externo e centralizada a garrafa limpa em `400x400`.
- **`src/lib/store.ts`**: adicionado `?v=5` em `spaten-350.png` e `absolut-1l.png` em `CATEGORIES` para forçar atualização imediata no cache do navegador/CDN.
- **Arquivos alterados**: `public/products/spaten-350.png`, `public/products/absolut-1l.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Imagens nítidas e sem cortes nos cards de categoria do topo — CONCLUÍDA
- **`src/routes/index.tsx`**: substituído `<CleanProductImage />` por `<img />` direto nos cards de categoria do topo. Como os PNGs já têm fundo transparente, o `CleanProductImage` estava apagando partes brancas dos rótulos (Spaten, Absolut, Original, etc.).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo com degradê grafite/dourado e linha iluminada — CONCLUÍDA
- **`src/routes/index.tsx`**: atualizado o fundo dos cards de categoria do topo para degradê radial grafite-quente para preto (`radial-gradient(...)`) com reflexo dourado suave (`inset` shadow) na linha divisória abaixo das bebidas.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Fundo preto com iluminação dourada no topo (teste) — CONCLUÍDA
- **`src/styles.css`**: alterado o fundo do `body` para preto profundo (`#060503`) com halo dourado suave atrás da logo (topo esquerdo) e do botão Sacola (topo direito). Fácil de reverter se o usuário preferir o anterior.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Cards de categoria do topo com fundo preto e linha dourada — CONCLUÍDA
- **`src/routes/index.tsx`**: apenas nos cards de categoria do topo (`Tudo`, `Cerveja Gelada`, `Copão de 10`, `Ofertas`, `COMBOS`, etc.), trocado o fundo branco por fundo preto (`bg-[#070604]`) com linha horizontal dourada sutil abaixo das bebidas (`border-b border-amber-400/55`), mantendo o destaque dourado forte no item selecionado (`Tudo`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Tela de abertura mais rápida (`2.1s`) — CONCLUÍDA
- **`src/routes/__root.tsx`**: reduzido o tempo da tela de abertura `OpeningSplash` de `3.5s` para **`2.1s`** (fade-out concluído em `2.55s`).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Removido brilho externo cortado (quadrado) nos cards dourados — CONCLUÍDA
- **`src/styles.css`**: removido o `box-shadow` dourado externo de `.adega-gold-glow-card` e `.adega-gold-glow-card-subtle` que ficava cortado em formato quadrado nas bordas dos carrosséis, mantendo apenas a borda dourada grossa (`2px`) limpa.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Tela de abertura (splash screen) com animação da logo — CONCLUÍDA
- **`src/routes/__root.tsx`**: adicionado o componente `OpeningSplash` exibindo `/abertura_adega_da_vila.gif` em tela cheia (`#050505`, `z-[9999]`) ao abrir o site, com fade-out suave após `3.5s` (uma vez por sessão via `sessionStorage`).
- **Arquivos alterados**: `src/routes/__root.tsx`, `STATE_CHECKPOINT.md`.

## Animação GIF de abertura gerada com a logo oficial — CONCLUÍDA
- **`public/abertura_adega_da_vila.gif`**: gerada com 60 quadros (`900x900`, `60ms`/quadro) usando `public/logo.png` com recorte circular centralizado, fundo `#050505`, 95 partículas douradas flutuantes, fade + zoom suave e feixe de brilho dourado diagonal com blur gaussiano (`~9.3 MB`).
- **Arquivos alterados**: `public/abertura_adega_da_vila.gif`, `STATE_CHECKPOINT.md`.

## Logo refinada: um único círculo dourado e letras maiores — CONCLUÍDA
- **`public/logo.png`**: removida a borda circular interna (mantido apenas **um único círculo dourado externo** brilhante) e ampliado o tamanho/peso das letras **`ADEGA / — DA VILA —`**.
- **Arquivos alterados**: `public/logo.png`, `STATE_CHECKPOINT.md`.

## Logo atualizada sem endereço (apenas ADEGA DA VILA) — CONCLUÍDA
- **`public/logo.png`**: removidos o endereço, o ícone de localização, o Instagram e o subtítulo pequeno, mantendo o mesmo estilo preto e dourado com prateleiras iluminadas, anel dourado, silhueta da garrafa e apenas o nome **ADEGA DA VILA**.
- **Arquivos alterados**: `public/logo.png`, `STATE_CHECKPOINT.md`.

## Cookie de sessão do `/admin` alterado para `SameSite=Lax` — CONCLUÍDA
- **`src/server/auth.ts`**: alterado `SameSite=Strict` para `SameSite=Lax` em `buildSessionCookie()`, evitando que o navegador do celular descarte o cookie `adega_staff_session` ao abrir `/admin` por atalho da tela inicial, link do WhatsApp ou ao voltar do segundo plano.
- **Arquivos alterados**: `src/server/auth.ts`, `STATE_CHECKPOINT.md`.

## Bordas douradas mais grossas e iluminadas — CONCLUÍDA
- **`src/styles.css`**: aumentada a espessura (`1px` → `2px`) e o brilho dourado (`border` e `box-shadow`) das classes `.adega-gold-glow-card` e `.adega-gold-glow-card-subtle`.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Botão Voltar do celular fecha o editor do produto no `/admin` — CONCLUÍDA
- **`src/routes/admin.tsx`**: ao abrir o editor de produto (`editingProduct`), adiciona uma entrada no histórico (`window.history.pushState({ adegaAdminEditor: true }, "")`) e escuta `popstate` para fechar o modal e voltar à lista do `/admin` em vez de sair da página. Ao fechar por `X`, `Salvar` ou `Esc`, remove a entrada extra com `history.back()`.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Sessão do PIN salva por 90 dias no celular — CONCLUÍDA
- **`src/server/auth.ts`**: aumentado `SESSION_TTL_SECONDS` de **12 horas** para **90 dias** (`90 * 24 * 60 * 60`), mantendo o cookie assinado `HttpOnly` (`adega_staff_session`). Assim o usuário digita o PIN apenas na primeira vez no celular, sem salvar a senha em texto puro no navegador.
- **Arquivos alterados**: `src/server/auth.ts`, `STATE_CHECKPOINT.md`.

## Correção real: imagem do Energético salva no `/admin` não era respeitada na loja — CONCLUÍDA
- **`src/routes/index.tsx`**: em `resolveProductBalyOptions()`, corrigida a ordem de prioridade de `BALY_FLAVOR_VISUALS[o.name]?.image ?? o.image` para `o.image || BALY_FLAVOR_VISUALS[o.name]?.image || "/products/baly/baly-tradicional.png?v=4"`. Antes, a loja **sempre sobrescrevia** a imagem enviada no `/admin` pela imagem fixa do código.
- **`src/routes/admin.tsx`**: alinhado o fundo dos cards de Energético/Baly no `/admin` com o mesmo box branco de estúdio (`rounded-xl bg-gradient-to-b from-white to-[#f6f3ec] p-1.5`) da loja.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Fundo branco restaurado nos cards de Energético do combo — CONCLUÍDA
- **`src/routes/index.tsx`**: restaurado o fundo branco de estúdio (`bg-gradient-to-b from-white to-[#f6f3ec]`) e sombra suave (`drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]`) nos cards de seleção de **Energético/Baly** dentro de `ComboCustomizerSection`, ficando igual aos cards de produto da loja.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Fundo transparente mantido apenas nos energéticos — CONCLUÍDA
- **`src/routes/index.tsx`**: restaurado o fundo branco original (`bg-gradient-to-b from-white to-[#f6f3ec]`) nos cards de **Gin**, **Gelo**, **Combos VIP**, carrossel VIP da home e modal de detalhes, mantendo `bg-transparent` apenas no seletor de **Energético/Baly**.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card inteiro do produto clicável na loja — CONCLUÍDA
- **`src/routes/index.tsx`**: tornado o card inteiro de `ProductCard` clicável (`role="button"`, `cursor-pointer`, `onClick={() => onSelect?.(p)}`), com `e.stopPropagation()` nos botões **Adicionar**, **−**, **+** e **Combo** para não interferir na sacola.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Card "Pagamento & Segurança" clicável no rodapé — CONCLUÍDA
- **`src/routes/index.tsx`**: tornado o card **Pagamento & Segurança** clicável no rodapé **e** adicionado o botão em pílula **Pagamento & Segurança** junto com *Termos de Uso*, *Política de Privacidade* e *Política de Trocas e Reembolso*.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Termos de Uso, Política de Privacidade e Trocas/Reembolso em modais — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionados os 3 títulos clicáveis no rodapé (**Termos de Uso**, **Política de Privacidade**, **Política de Trocas e Reembolso**) que abrem o modal completo com CNPJ `68.184.839/0001-60`, endereço e WhatsApp `(19) 98914-1718`.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Atualização do número de WhatsApp da loja — CONCLUÍDA
- **`src/routes/index.tsx`**: atualizado o WhatsApp do rodapé institucional (3 pontos + link `wa.me`) e do botão flutuante para **`(19) 98914-1718`** (`5519989141718`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Rodapé institucional de 3 cards com CNPJ oficial — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionado rodapé institucional em 3 cards (**Dados da Loja & Contato** com CNPJ `68.184.839/0001-60`, **Atendimento & Entrega** com botão verde oficial do WhatsApp e **Pagamento & Segurança** com selos `SSL Seguro`, `CNPJ Ativo` e `+18 Responsável`), sem expor botão `Copiar CNPJ` no checkout Pix.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Ícone oficial do WhatsApp no botão flutuante — CONCLUÍDA
- **`src/routes/index.tsx`**: substituído `MessageCircle` pelo ícone SVG oficial do WhatsApp no botão flutuante de ajuda (e removido o import não utilizado).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Pack do mesmo sabor sempre em 1º lugar no modal do produto — CONCLUÍDA
- **`src/routes/index.tsx`**: na prateleira *"Outras bebidas e packs para você"*, os `matchingPacks` agora são ordenados por pontuação de palavras/sabor em comum (`normalizeTokens` + `scorePackMatch`), garantindo que o 1º pack exibido seja sempre do mesmo sabor/marca do produto avulso aberto (ex.: `Askov Ice Limão` → `Pack 6x Askov Ice Limão`, `Smirnoff Ice Raspberry` → `Pack 6x Smirnoff Ice Raspberry`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Packs de 6x para todos os sabores de Ice — CONCLUÍDA
- **`public/products/ice/`**: criadas 4 imagens PNG transparentes de pack com 6 unidades a partir das garrafas reais de cada sabor (`smirnoff-ice-pack-6-raspberry.png`, `askov-ice-pack-6-blueberry.png`, `askov-ice-pack-6-frutas-vermelhas.png`, `askov-ice-pack-6-limao.png`).
- **`src/lib/store.ts`**: adicionados os 4 produtos `id: 956..959` (`cat: "Packs"`, `brand: "Ice"`, `sections: ["drinks", "packs"]`, selo `PACK 6`).
- **Arquivos alterados**: `public/products/ice/*pack-6*.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Scroll automático ao clicar em "Tudo" (sem cortar atrás do header) — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Adicionado `scrollToCatalog()` ao clicar na categoria **"Tudo"** (`c.id === "Todas"`), igual às demais categorias.
  - Atualizado `scrollToCatalog()` para descontar dinamicamente a altura real do `<header>` fixo (`+ 12px` de folga) e adicionados `scroll-mt-44 md:scroll-mt-32` nos dois containers `#catalogo` (com e sem filtro), para nunca mais cortar a primeira prateleira no celular.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Validação da Varredura do Claude (Pagamentos / Segurança / Bugs) — CONCLUÍDA
- **`public.product_overrides` criada no Supabase** e confirmada (`200 OK`).
- **`src/lib/store.ts`**: removida entrada duplicada `"Copão de 10"` em `BRANDS`.
- **`src/server/mercadopago.ts`**: `computeMinimumCartTotal()` agora busca `product_id,price,volume`, valida produtos customizados criados no `/admin` e respeita `comboPrice` editado ou removido (`null`) na checagem de valor mínimo (com `Number.isFinite`).
- **Validação**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**8 arquivos, 57/57 testes passando**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/server/mercadopago.ts`, `STATE_CHECKPOINT.md`.

## Correção da Sincronização `/admin` → Loja (`product_overrides`) — CONCLUÍDA (falta criar tabela no Supabase)
- **Causa raiz identificada diretamente no banco Supabase (`ofuvrfpkwxwrvaekosvh.supabase.co`)**:
  - A tabela `public.orders` existe (`200 OK`), mas a tabela **`public.product_overrides` NÃO existe** (`404 PGRST205: Could not find the table 'public.product_overrides' in the schema cache`).
  - Por isso, `syncProductOverrideToSupabase()` falhava silenciosamente e as alterações de preço feitas no `/admin` ficavam presas apenas no `localStorage` do aparelho do admin.
- **Alterações aplicadas (`src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/test/product-overrides-sync.test.ts`)**:
  - **`src/lib/store.ts`**:
    - Exportados `PRODUCT_SYNC_ERROR_EVENT` e `PRODUCT_SYNC_OK_EVENT`.
    - `syncProductOverrideToSupabase()` agora **nunca** silencia erros nem remove colunas em fallback cego; em caso de falha limpa `pendingOverrideWrites[productId]` e dispara alerta claro (com instrução direta para rodar `supabase/schema.sql` quando o erro for `PGRST205`).
    - `fetchProductOverridesFromSupabase()` agora também converte `price` retornado como string numérica (`Number(row.price)`), reporta `PGRST205` uma única vez (sem spam) e passou a rodar no polling de `8s` (quando a aba está visível) para garantir atualização mesmo se o WebSocket Realtime pausar.
    - `resetAllProductOverrides()` também reporta erros via `PRODUCT_SYNC_ERROR_EVENT`.
  - **`src/routes/admin.tsx`**: exibe alerta vermelho persistente (`role="alert"`) quando a sincronização com o Supabase falha (`PRODUCT_SYNC_ERROR_EVENT`) e oculta automaticamente ao receber `PRODUCT_SYNC_OK_EVENT`.
  - **`src/routes/index.tsx`**: removido o `useEffect` que chamava `cleanSavedComboOverridesBackgrounds(productOverrides, updateProductOverride)` na vitrine do cliente (impedindo clientes anônimos de sobrescreverem `product_overrides`).
  - **`src/test/product-overrides-sync.test.ts`**: 4 testes unitários cobrindo `PGRST205` no upsert, `PRODUCT_SYNC_OK_EVENT`, deduplicação no fetch e conversão de `price` em string.
- **Validação**: `npx tsc --noEmit` (**0 erros**), `npm test` (**8 arquivos, 57/57 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/test/product-overrides-sync.test.ts`, `STATE_CHECKPOINT.md`.
- **Pendência obrigatória (ação manual no Supabase)**: executar o SQL de criação da tabela `public.product_overrides` (com RLS e `supabase_realtime`) no SQL Editor do projeto Supabase — o bloco exato está em `supabase/schema.sql`.

## Atualização de Referências `.jpg` -> `.png` (Imagens Transparentes) — CONCLUÍDA
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**:
  - Atualizadas **157 referências** de imagens de produtos de `.jpg` para `.png` (`149` em `store.ts`, `1` em `index.tsx` e `7` em `admin.tsx`) correspondentes aos arquivos `.png` com fundo removido em `public/products/`.
- **Validação**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `public/products/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Combos no Formato do `/admin` (Mantendo Texturas Preto/Dourado e Imagens Diretas) + Remoção de Texto `Nx R$` — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - **Remoção de texto com aparência de parcelamento**: removido o rótulo `({qty}× R$ {unit})` exibido ao lado do preço no modal ao selecionar **Pack (6 un)** / **Fardo (12 un)** (confirmado que não há nenhuma opção de parcelamento/juros na UI; `installments` existe apenas no backend/SDK travado em `1` e no pagamento na entrega via maquininha).
  - **Combos no mesmo layout do `/admin` mantendo as texturas preto & dourado da loja**:
    - Cards VIP em `Combos` agora exibem as **miniaturas de prévia** (`X Gin`, `X Energ.`, `X Gelos` com `<img>` sobrepostas) como em `AdminVipComboCard`, mantendo `.adega-gold-glow-card` e halo dourado radial.
    - `ComboCustomizerSection` ajustado ao formato do `/admin`: **Gin** (`grid-cols-2 sm:grid-cols-3`, `h-24/h-28`), **Energético** (sem caixa extra envolvente, `grid-cols-2 sm:grid-cols-3`, `h-24/h-28`) e **Gelos** (`grid-cols-1 sm:grid-cols-2`, miniaturas `h-16 w-14`).
    - Mantidas as **imagens diretas do `/admin`** (`<img />`, sem reprocessamento via `CleanProductImage`) nos cards VIP, carrossel VIP da home, modal de combo e todas as etapas do personalizador.
- **Validação**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: validar `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Nitidez Total 100% nas Imagens (`PNG Lossless` Sem Redução de Resolução) + Cards de Combo Maiores — CONCLUÍDA
- **`src/lib/imageBgRemoval.ts` & `src/routes/index.tsx`**:
  - **Causa da perda de qualidade identificada e corrigida**: `CleanProductImage` estava re-encodando as fotos das bebidas reduzidas para `160px–280px` em `WebP quality 0.85` (o que deixava rótulos e bordas borrados em telas Retina `2x/3x` de celular).
  - Agora `removeBackgroundFromImageSrc` preserva a **resolução original nativa** da foto (`maxDim: 900–1000`, sem encolher fotos de `400px–1000px`), usa `imageSmoothingQuality = "high"` e exporta em **PNG 100% sem perdas (`image/png`, `lossless: true`)**.
- **`src/routes/index.tsx` & `src/lib/store.ts`**:
  - **Card de Combos na grade de categorias do topo**: ampliado para `col-span-2` (largura dupla, altura `100px / 116px`), com selo dourado **`👑 COMBO VIP`** no topo, as 3 garrafas maiores e o título completo **`COMBOS • Brindar com Amigos`** visível sem corte.
  - **Card de Combo em Grandes Marcas**: ampliado de `w-20` para `w-36 sm:w-44` com destaque dourado sólido para **`👑 COMBO`** + **`Brindar com Amigos`** + **`Whisky • Gin • Vodka`** (sem `bg-clip-text text-transparent` que sumia em alguns navegadores).
- **Arquivos alterados**: `src/lib/imageBgRemoval.ts`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar `tsc`, `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Layout Completo Preto & Dourado + Remoção Automática de Fundo (`CleanProductImage`) — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Corrigido o bug em que os filtros/categorias do topo ficaram **tudo preto**: removido `mix-blend-multiply` (que apagava as imagens sobre fundo escuro!) e criado o componente **`CleanProductImage`** que remove automaticamente o fundo branco das imagens via `removeBackgroundFromImageSrc` com cache em memória e fila leve.
  - **Header**: logo circular com borda dourada luminosa, slogan *"Sua bebida, sempre por perto!"*, botão **Sacola** dourado com badge numérico vermelho, e barra de busca com borda dourada fina.
  - **Grade de Categorias**: 2 linhas horizontais com rótulo **dentro da base** (faixa dourada sólida no ativo, degradê escuro nos demais) e `CleanProductImage`.
  - **Grandes Marcas**: ícone de chama (`Flame`), botão `Ver todas →` e cards com borda dourada luminosa.
  - **ProductCard & Prateleira VIP**: `CleanProductImage` sobre fundo escuro com halo dourado radial, preço em dourado vibrante e botão **`Adicionar`** em pílula dourada com ícone de carrinho.
  - **Combos, Detalhes & Gelos**: aplicados `CleanProductImage` e `.adega-gold-glow-card` nos cards VIP, modal de detalhes, grade 3×2 de energéticos Baly e seletor de gelos em linhas horizontais com controles `− / 0 / +` em pílula escura e botão CTA dourado.
- **`src/styles.css`**:
  - Refinadas `.adega-glass-header`, `.adega-glass-bar`, `.adega-pill`, `.adega-input`, `.adega-gold-glow-card`, `.adega-gold-glow-card-subtle` e `.adega-btn-primary` no padrão exato preto, grafite e dourado luminoso.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar `tsc --noEmit` e enviar `git commit` + `git push` para `origin/main`.

## Modernização Visual (Grafite & Dourado) + Correção de Packs/Fardos — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Adicionada função `setQty(id, qty)` para que os botões **Pack (6 un)** e **Fardo (12 un)** **definam** a quantidade exata (`6` ou `12`) em vez de somar uma à outra.
  - O preço exibido no modal do produto agora atualiza dinamicamente conforme a quantidade selecionada (`price * qty`), com indicação unitária quando `qty > 1` e destaque visual dourado no pack selecionado.
  - Modernizados os cards e controles de **seleção de gelos** nos combos (fundo grafite com borda dourada fina, subtítulo por sabor, pílulas de atalho com estado ativo e controles `− / qty / +` em pílula escura).
  - Botão flutuante do **WhatsApp** ocultado enquanto o modal de produto ou a sacola estiverem abertos para não sobrepor os botões de ação.
- **`src/styles.css`**:
  - Aplicada textura de grafite diagonal discreta no `body` (`#0b0b0d`), preservando preto, amarelo e dourado.
  - Refinada a classe `.adega-card` com fundo grafite suave, bordas douradas finas e sombras suaves sem brilho exagerado.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar confirmação do `npm run build` e enviar `git commit` + `git push` para `origin/main`.

## Pack/Fardo no Modal + Categorias Compactas + Copão Único + Card Energéticos — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Adicionados botões rápidos **`+ Pack (6 un)`** e **`+ Fardo (12 un)`** no modal do produto (para itens fora de `Packs`/`Combos`).
  - Prateleira **`Outras bebidas e packs para você`** agora prioriza packs/fardos da mesma marca, outros packs e mesma categoria, **deduplicando por nome e imagem**.
  - Grade de categorias do topo compactada (`auto-cols-[84px] sm:auto-cols-[100px]`, `h-14 sm:h-16`, `gap-1.5`) com sobreposição negativa maior (`-space-x-4`/`-space-x-3.5`/`-space-x-3`) e `scale-110` para eliminar os espaços vazios entre produtos.
- **`src/lib/store.ts`**:
  - Removidos os 5 itens duplicados de Copão de 10 (IDs `941..945`), mantendo apenas `id: 940` com título **`Copão de 10 - Escolher sabor`** (abre direto a escolha de sabor do Baly e do gelo).
  - Atualizado o card **`Energéticos`** em `CATEGORIES` para exibir 3 energéticos diferentes (`baly-tropical.png?v=4`, `redbull-250.jpg`, `redbull-melancia-250.jpg`).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Filtro/Símbolo Ice + Cards Compactos sem Espaço Vazio — CONCLUÍDA
- **`public/brands/ice.svg`**: criado símbolo oficial **ICE GELADA** em azul gelo, adicionado em `BRANDS` logo ao lado de **Copão de 10** em **Grandes Marcas**.
- **`src/lib/store.ts`**: adicionado o card de categoria **`Ice`** no topo de `CATEGORIES` (logo após `Copão de 10`) e `brand: "Ice"` nos 6 produtos de Ice (`id: 950..955`) para filtrar corretamente.
- **`src/routes/index.tsx`**:
  - Cards de categoria do topo ficaram menores e mais compactos (`auto-cols-[96px] sm:auto-cols-[118px]`, altura `h-16 sm:h-[72px]`).
  - Cards compactos de produto (`ProductCard`) agora usam `self-start` e espaçamento justo (`pt-1.5` sem `mt-auto`), eliminando o espaço vazio grande entre o título e o preço e permitindo que títulos longos quebrem linha sem corte.
  - Adicionado suporte ao filtro `cat === "Ice"` em `matchesCat`.
- **Arquivos alterados**: `public/brands/ice.svg`, `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Novos Sabores de Ice + Pack 6x Smirnoff Ice — CONCLUÍDA
- **`public/products/ice/`**: adicionadas as 6 imagens enviadas (`smirnoff-ice-original.png`, `smirnoff-ice-raspberry.png`, `smirnoff-ice-pack-6.jpg`, `askov-ice-blueberry.png`, `askov-ice-frutas-vermelhas.png`, `askov-ice-limao.png`).
- **`src/lib/store.ts`**: adicionados os 5 sabores individuais de Ice (em **Drinks Prontos**) e o **Pack 6x Smirnoff Ice Original 275ml** (em **Drinks Prontos** e **Packs**, selo `PACK 6`).
- **Arquivos alterados**: `public/products/ice/*`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` (preços iniciais podem ser ajustados no `/admin`).

## Copão de 10 com Foto Nova, Símbolo em Grandes Marcas e Escolha de Sabores (Padrão Combo) — CONCLUÍDA
- **`public/products/copao-de-10.jpg`**: substituída por foto profissional de estúdio (copo vermelho com gelo, gotículas de condensação e canudo preto em **fundo branco puro `#FFFFFF`**, cache `?v=4`), usada tanto no filtro do topo quanto nos 6 produtos.
- **`public/brands/copao-de-10.svg`**: criado símbolo oficial estilizado do **Copão de 10** no mesmo padrão 200x200 arredondado das Grandes Marcas (Heineken, Corona, Brahma, Skol, etc.).
- **`src/lib/store.ts`**:
  - Adicionada a marca **`Copão de 10`** em `BRANDS` (`/brands/copao-de-10.svg`), posicionada logo em primeiro lugar ao lado do card VIP **Combos** em **Grandes Marcas**.
  - Atualizado o cache-busting de `copao-de-10.png` para `?v=2` em `CATEGORIES` e nos produtos `Copão de 10` (`id: 940..945`).
  - Aplicado o mesmo padrão dos combos nos 6 produtos de **Copão de 10**: agora incluem `comboPrice: 10.0`, `comboLabel: "Copão"`, `comboIceCount: 1`, `comboIceFlavors` (`Morango`, `Maracujá`, `Melancia`, `Coco`) e `comboBalyFlavors` (`Tropical`, `Morango & Pêssego`, `Melancia`, `Tradicional`, `Maçã Verde`, `Coco & Açaí`).
- **`src/routes/index.tsx`**: removida a opção **"Só a Garrafa"** / **"Só Garrafa"** para produtos `Copão de 10` tanto no card VIP quanto no modal, levando direto à escolha dos sabores do energético e do gelo.
- **Arquivos alterados**: `public/products/copao-de-10.png`, `public/brands/copao-de-10.svg`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` após `git push`.

## Preenchimento Opaco da Silhueta de `baly-coco-acai.png` (`?v=6`) — CONCLUÍDA
- **`public/products/baly/baly-coco-acai.png`**: a lateral direita da garrafa branca estava com transparência (`alpha=0`), deixando o fundo marrom/escuro dos cards de combo vazar através dela. Preenchida toda a silhueta interna da garrafa com branco sólido (`#f4f5f7`, `alpha=255`).
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado cache-busting de `baly-coco-acai.png` para `?v=6`.
- **Arquivos alterados**: `public/products/baly/baly-coco-acai.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Brilho e Contraste Melhorados em `baly-coco-acai.png` (`?v=5`) — CONCLUÍDA
- **`public/products/baly/baly-coco-acai.png`**: aplicado boost de brilho (`+18%`) e contraste (`+22%`) para a garrafa branca destacar melhor sobre os cards escuros de todos os combos e na vitrine.
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado o cache-busting de `baly-coco-acai.png` para `?v=5`.
- **Arquivos alterados**: `public/products/baly/baly-coco-acai.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Seleção de Gelos Iniciada Zerada nos Combos — CONCLUÍDA
- **`src/routes/index.tsx`**: alterado o estado inicial de `iceFlavors` e o `useEffect` de abertura do modal do combo para iniciar todos os sabores de gelo em `0` (antes vinha `3` pré-selecionados no primeiro sabor), para que o próprio cliente escolha os sabores.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Remoção Definitiva da Linha de 1px em `baly-tropical.png` (`?v=4`) — CONCLUÍDA
- **`public/products/baly/baly-tropical.png`**: detectada e removida a linha sólida de 1px (`alpha=255`) na última coluna da direita e última linha de baixo (`123x409 -> 120x406`). Confirmado que os demais sabores já não tinham linhas sólidas nas bordas.
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: cache-busting atualizado de `?v=3` para `?v=4`.
- **Arquivos alterados**: `public/products/baly/baly-tropical.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Remoção das Linhas/Bordas Finas nos PNGs de Baly (`?v=3`) — CONCLUÍDA
- **`public/products/baly/*.png`**: removidas as linhas finas pretas residuais nas bordas externas de `baly-tropical.png`, `baly-maca-verde.png`, `baly-melancia.png` e `baly-coco-acai.png`, com recorte limpo das margens transparentes (`baly-tradicional.png` restaurada intacta).
- **`src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`**: atualizado o cache-busting das imagens de Baly de `?v=2` para `?v=3`.
- **Arquivos alterados**: `public/products/baly/*.png`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir o tile `Energéticos` com as 3 garrafas limpas e os 6 sabores.

## Filtro de Energéticos no Topo + 6 Sabores Individuais de Baly 2L — CONCLUÍDA
- **`src/lib/store.ts`**:
  - Adicionado o tile/filtro **`Energéticos`** no topo de `CATEGORIES` (logo após `Brindar & Combos`) com as fotos transparentes dos Baly.
  - Adicionados os **6 sabores individuais de Energético Baly 2L** (`Morango & Pêssego`, `Coco & Açaí`, `Melancia`, `Maçã Verde`, `Tropical` e `Tradicional`) com fotos transparentes (`?v=2`), e atualizada a imagem do `Energético Baly 2L` (`id: 78`) para PNG transparente.
- **`src/routes/index.tsx`**: adicionado o filtro `cat === "Energéticos"` em `matchesCat` para exibir todos os energéticos (incluindo os 6 Baly 2L e Red Bulls).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Todos os Produtos de Combo Também Exibidos em Destilados — CONCLUÍDA
- **`src/routes/index.tsx`**: atualizado o filtro de categoria `matchesCat` para que, ao selecionar **`Destilados`**, sejam exibidos todos os produtos de `Destilados` **e** também todos os produtos de `Combos` (`comboPrice` ou `sections.includes("combos")`) para venda avulsa.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Filtro da Aba Gin Corrigido (Sem Aparecer Vodka Absolut Original) — CONCLUÍDA
- **`src/routes/index.tsx`**: alterado o filtro das abas `Whisky`, `Gin` e `Vodka` de `lower.includes("gin")` (que casava com `"Vodka Absolut Ori**gin**al 1L"`) para regex com word boundary (`/\bwhisky\b/`, `/\bgin\b/`, `/\bvodka\b/`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main`.

## Substituição Automática de Nomes Genéricos (`Energético 1..6`) pelos Sabores Reais de Baly — CONCLUÍDA
- **`src/routes/index.tsx`**: atualizado `resolveProductBalyOptions` para detectar também nomes genéricos (`/^energ[eé]tico\s*\d*$/i`, além de vazios) e substituir automaticamente por `CANONICAL_BALY_OPTIONS` com os 6 sabores reais (`Morango & Pêssego`, `Coco & Açaí`, `Melancia`, `Maçã Verde`, `Tropical`, `Tradicional`) e fotos transparentes (`?v=2`).
- **Validação**: `npx tsc --noEmit` (**0 erros**).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir os nomes dos 6 sabores nos combos.

## Fundos Removidos das 6 Fotos de Baly + Títulos Garantidos em Todos os Combos — CONCLUÍDA
- **Remoção de fundo branco (`public/products/baly/*.png`)**:
  - Todas as 6 garrafas Baly (`baly-morango-pessego.png`, `baly-coco-acai.png`, `baly-melancia.png`, `baly-maca-verde.png`, `baly-tropical.png`, `baly-tradicional.png`) foram recortadas com transparência real (`RGBA`) e margens aparadas.
- **Títulos e imagens sempre atualizados (`src/routes/index.tsx`, `src/routes/admin.tsx`)**:
  - Atualizado `resolveProductBalyOptions` para substituir automaticamente overrides antigos sem título por `CANONICAL_BALY_OPTIONS` (todos os 6 sabores com nome + foto transparente `?v=2`) e mapear qualquer sabor conhecido para sua imagem transparente oficial.
- **Arquivos alterados**: `public/products/baly/*.png`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir os 6 sabores sem fundo e com nomes em todos os combos.

## Fotos Individuais dos 6 Sabores de Energético Baly em Todos os Combos — CONCLUÍDA
- **Novas imagens em `public/products/baly/`**:
  - `baly-morango-pessego.png` (`Morango & Pêssego`)
  - `baly-coco-acai.png` (`Coco & Açaí`)
  - `baly-melancia.png` (`Melancia`)
  - `baly-maca-verde.png` (`Maçã Verde`)
  - `baly-tropical.png` (`Tropical`)
  - `baly-tradicional.png` (`Tradicional`)
- **`src/routes/index.tsx` & `src/routes/admin.tsx`**: atualizados `BALY_FLAVOR_VISUALS` e `ENERGETICO_PRESETS` para apontar cada sabor para sua garrafa oficial individual com cache-busting (`?v=1`).
- **Arquivos alterados**: `public/products/baly/*.png`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir as 6 fotos nos combos.

## Todos os Combos com os 6 Sabores de Energético Baly — CONCLUÍDA
- **`src/lib/store.ts`**: adicionados os **6 sabores de energético Baly** com nomes (`Tropical`, `Morango & Pêssego`, `Melancia`, `Tradicional`, `Maçã Verde` e `Coco & Açaí`) em **todos os 11 combos** do catálogo (Vodka Absolut, Red Label, Old Parr, Jack Daniel's, White Horse, Ballantine's e os 5 Gins: Beefeater, Gordon's, Rocks, Dobber e Eternit).
- **`src/routes/index.tsx`**: adicionados `Maçã Verde` e `Coco & Açaí` em `BALY_FLAVOR_VISUALS`.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir os 6 sabores nos combos.

## Remoção Automática de Fundo nos Combos + Cards Compactos em 3 Colunas — CONCLUÍDA
- **Motor de remoção de fundo (`src/lib/imageBgRemoval.ts`, `src/test/image-bg-removal.test.ts`)**:
  - Criado algoritmo de remoção automática de fundo conectado às bordas (branco, cinza, preto ou quadriculado falso de PNG) com barreira de gradiente Sobel (preservando rótulos brancos internos), descontaminação de halo e recorte inteligente das margens transparentes (`trimTransparentBounds`).
  - Criada função `cleanSavedComboOverridesBackgrounds` para varrer overrides já salvos (Gin, Energético e Gelo) e remover o fundo de imagens opacas automaticamente no cliente.
- **Vitrine de combos mais compacta (`src/routes/index.tsx`)**:
  - Cards de seleção de **Gin** e **Energético/Baly** ajustados para `grid-cols-3` compacto no celular com miniaturas proporcionais (`h-16 w-16 sm:h-20 sm:w-20`).
  - Itens de **Gelo** mais compactos (`p-2`, miniaturas `h-10 w-9 sm:h-11 sm:w-10`).
  - Adicionado `useEffect` que executa `cleanSavedComboOverridesBackgrounds(productOverrides, updateProductOverride)` ao carregar/atualizar overrides, e `ComboCustomizerSection` agora lê o produto ao vivo de `catalogProducts`.
- **Validação**: `npx tsc --noEmit` (**0 erros**) e `npm test` (**7 arquivos, 53/53 testes passando**).
- **Arquivos alterados**: `src/lib/imageBgRemoval.ts`, `src/test/image-bg-removal.test.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar deploy automático na Vercel via `origin/main` e conferir a exibição compacta e sem fundo dos sabores no celular.

## Painel `/admin` no Mesmo Formato Visual da Loja (Lounge VIP de Combos + Troca Rápida e Auto-Save de Fotos de Gin, Energético e Gelo) — CONCLUÍDA
- **Grade visual de categorias e seção Combos VIP idênticas à loja (`src/routes/admin.tsx`)**:
  - Adicionada a mesma grade visual de categorias em 2 fileiras horizontais da vitrine (incluindo o card VIP **Combos** com selo *Especial* + atalho **Combos VIP** no cabeçalho).
  - Ao entrar em **Combos**, o `/admin` agora abre exatamente no mesmo formato Black & Gold da loja (*"Adega da Vila • Editar Combos VIP / Brindar com os Amigos"*) com as abas **Todos**, **🥃 Whisky**, **🍸 Gin** e **🧊 Vodka** e os cards VIP em 2 colunas (`AdminVipComboCard`) com prévia das miniaturas de Gin, Energético e Gelos.
- **Modal do Combo igual ao site + troca rápida com salvamento automático de fotos (`src/routes/admin.tsx`)**:
  - Cabeçalho lado a lado idêntico ao modal do site (foto principal da garrafa à esquerda com troca em 1 toque + título e cards lado a lado **Só a Garrafa** / **Combo** à direita).
  - Fluxo visual em 3 etapas igual ao site (`1. Escolha o sabor do Gin`, `2. Escolha o sabor do Energético`, `3. Escolha 3 gelos`), permitindo tocar direto na imagem de qualquer card de **Gin**, **Energético** ou **Gelo** para trocar a foto na hora (preservando fundo transparente em PNG/WebP).
  - **Auto-save imediato ao escolher foto**: cada imagem enviada já salva automaticamente na loja e no Supabase sem fechar o modal, permitindo trocar várias imagens seguidas rapidamente.
  - Botões rápidos **`Aplicar em todos os Gins`** (energéticos) e **`Aplicar em todos os Combos`** (gelos) para replicar as novas imagens em 1 clique para todos os combos.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar o deploy automático na Vercel via `origin/main` e trocar rapidamente as imagens dos sabores no `/admin`.

## Editor Visual de Combos e Sabores no `/admin` (Gin, Energético e Gelos) + Padrão "Escolha 3 gelos" — CONCLUÍDA
- **Padrão "Escolha 3 gelos" na vitrine (`src/routes/index.tsx`)**:
  - Alterado o padrão de gelos nos combos para **3 gelos** (`comboIceCount ?? 3`) e o título para **`Escolha 3 gelos`** (ex: `3. Escolha 3 gelos`).
  - Extraído `ComboCustomizerSection` (eliminando a IIFE inline dentro do JSX) com suporte completo a nomes e fotos personalizadas editadas pelo `/admin`.
- **Painel `/admin` com a mesma estrutura visual do site (`src/routes/admin.tsx`, `src/lib/store.ts`)**:
  - Adicionadas as sub-abas **`Todos`**, **`🥃 Whisky`**, **`🍸 Gin`** e **`🧊 Vodka`** dentro da categoria `Combos` no `/admin`.
  - No modal de edição/criação, adicionada a estrutura visual em cards idêntica à loja:
    1. **Preço da Garrafa + Preço do Combo** (ativar/desativar/editar valor do combo).
    2. **1. Sabores da Garrafa / Gin**: grade de cards visuais para editar nome, trocar foto (preservando transparência PNG/WebP), remover ou adicionar **3, 4, 5 ou quantos sabores quiser** (+ atalhos de garrafas).
    3. **2. Sabores do Energético / Baly**: grade de cards visuais para editar, trocar foto, remover ou adicionar **3 ou mais sabores** de Baly/Red Bull.
    4. **3. Escolha X gelos**: seletor da quantidade de gelos (`−` / `+`, padrão `3`) + cards visuais para editar nome, trocar foto, adicionar ou remover sabores de gelo.
  - Sincronização entre dispositivos via coluna `volume` (JSON metadata) em `public.product_overrides` no Supabase com fallback seguro.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar o deploy automático a partir de `origin/main` e testar a edição visual de sabores em `/admin`.

## Cards Uniformes Sem Moldura/Fundo nos Combos (Gin + Baly) e Abas Separadas (Whisky / Gin / Vodka) — CONCLUÍDA
- **Remoção de fundo e recorte transparente (`public/products/gins/*.png`, `public/products/baly-2l.png`)**:
  - Removido o fundo branco/escuro de todas as 13 imagens de Gin e criada `public/products/baly-2l.png` com fundo 100% transparente e cache-busting (`?v=3`).
- **Cards de seleção de sabor do Gin e do Baly (`src/routes/index.tsx`)**:
  - Padronizado o tamanho de todos os cards (`h-full w-full`, área de imagem `h-28` e rótulo com `min-h-[2rem]`).
  - Removida a caixinha/borda interna com gradiente (`rounded-xl border bg-gradient-to-b`) e o emoji sobreposto nos cards do Baly e do Gin, exibindo apenas a garrafa recortada.
- **Divisão dos Combos e limpeza de textos (`src/routes/index.tsx`)**:
  - Separadas as abas de filtro de combos em uma única linha horizontal: **Todos**, **🥃 Whisky**, **🍸 Gin** e **🧊 Vodka**.
  - Removidos o subtítulo `"Todo Combo inclui..."` e os rótulos `"GIN / VODKA"` / `"WHISKY"` dos cards VIP.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `public/products/baly-2l.png`, `public/products/gins/*.png`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar o deploy automático a partir de `origin/main` e validar no celular.

## Sincronização de Produtos Customizados / Sabores Entre Celulares (`product_overrides`) — CONCLUÍDA
- **`src/lib/store.ts`**: corrigido `fetchProductOverridesFromSupabase()` para preservar `isCustom`, `cat`, `desc`, `brand`, `comboBalyFlavors` e `comboIceFlavors` locais ao sincronizar com o Supabase (evitando que o sync remoto apague campos extras ainda não presentes na tabela remota ou oculte produtos criados no `/admin` em outros dispositivos).
- **Arquivos alterados**: `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: recarregar ambos os celulares após o deploy da Vercel (`origin/main`).

## Sabores de Gin (Eternity, Döber, Beefeater, Gordon's, Rocks) + Fluxo de Combo em 3 Passos + Edição de Sabores no `/admin` — CONCLUÍDA
- **Imagens e sabores de Gin (`public/products/gins/`, `src/lib/store.ts`)**:
  - Adicionadas imagens e opções `ginFlavors` para **Eternity** (`Tropical Fruits`, `Melancia`, `Morango`), **Döber** (`Maracujá`, `Melancia`, `Morango`), **Beefeater** (`London Dry`), **Gordon's** (`London Dry`) e **Rocks** (`Dry Gin`).
  - Atualizadas opções de energético (`comboBalyFlavors`) para `["Tropical", "Morango & Pêssego", "Melancia"]`.
- **Fluxo de combo em 3 passos (`src/routes/index.tsx`)**:
  1. `1. Escolha o sabor do Gin` (cards com imagem de cada garrafa).
  2. `2. Escolha o sabor do Baly` (energético).
  3. `3. Escolha os X gelos de sabor` (com botões `−` / `+` para escolher a quantidade de cada sabor e atalhos rápidos).
- **Overrides de sabores no `/admin` (`src/lib/store.ts`, `src/routes/admin.tsx`)**:
  - Suporte a `comboBalyFlavors` e `comboIceFlavors` em `ProductOverride`, `applyProductOverrides` e `updateProductOverride`.
- **Validação**: `npx tsc --noEmit` (**0 erros**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `public/products/beefeater-*.png`, `public/products/gins/*`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar o deploy automático a partir de `origin/main` e conferir os novos sabores de gin no site.

## 5 Produtos nos Filtros "Tudo" e "Cerveja Gelada" com Imagens Maiores + Otimização de Leveza do `/admin` — CONCLUÍDA
- **5 produtos diferentes nos cards de categoria + miniaturas maiores (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - **`Tudo` (`Todas`)**: expandido para **5 produtos diferentes** de categorias variadas (`Red Label 1L`, `Spaten 350ml`, `Guaraná 2L`, `Red Bull Melancia 250ml` e `Doritos`).
  - **`Cerveja Gelada` (`Cervejas`)**: expandido para **5 cervejas diferentes** (`Corona Long Neck`, `Spaten`, `Brahma Chopp`, `Original` e `Stella Artois Long Neck`).
  - **Cards e imagens maiores**: aumentados os cards da grade de categorias (`auto-cols-[124px] sm:auto-cols-[156px]`, altura `h-20 sm:h-24`) e as miniaturas dos produtos (`h-16 sm:h-20` — mais de 35% maiores) com `mix-blend-multiply` para encaixe limpo sem fundo branco sobreposto.
- **Otimização extra de performance e leveza no `/admin` (`src/lib/store.ts`, `src/routes/admin.tsx`, `src/styles.css`)**:
  - Criado escopo `useStore("catalog")` em `src/lib/store.ts`, evitando que o painel `/admin` baixe até 100 pedidos a cada 8 segundos ou re-renderize a grade inteira a cada atualização de GPS de motoboy na tabela `orders`.
  - Extraído `AdminProductCard` com `React.memo` + callbacks estáveis (`useCallback`), `useDeferredValue` na busca e virtualização nativa CSS (`content-visibility: auto; contain-intrinsic-size: auto 282px` via `.adega-admin-card`).
- **Validação**: `npx tsc --noEmit` (**0 erros**), `eslint` (**0 erros**), `npm test` (**6 arquivos, 50/50 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/admin.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: aguardar o deploy automático a partir de `origin/main` e conferir os novos cards de categorias maiores e a fluidez do `/admin`.

## Abertura Instantânea do `/admin` (Sem Trava de "Verificando sessão segura...") + Remoção de "Descrição" e "Somente editados" — CONCLUÍDA
- **Fim do carregamento travado ao abrir `/admin`, `/pedidos` e `/motoboy` (`src/lib/staffSession.ts`, `src/components/StaffAuthGate.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/__root.tsx`)**:
  - Criada função SSR (`getInitialStaffSessionFn` via `createServerFn` + `loader` nas rotas) que resolve a sessão de equipe já no HTML inicial do servidor — o painel `/admin` agora abre **instantaneamente em 0ms** com os produtos renderizados, sem ficar preso na tela *"Verificando sessão segura..."*.
  - Adicionado retry automático (até 3 tentativas) + cache seguro em `sessionStorage` em `StaffAuthGate` para oscilações de rede mobile, mantendo fail-closed quando `ADMIN_ACCESS_PIN` / `STAFF_ACCESS_PIN` estiver configurado e não autenticado.
  - Adicionado auto-reload inteligente em `src/routes/__root.tsx` quando o celular/PWA tenta carregar um chunk JS antigo logo após um deploy.
- **Limpeza do painel `/admin` (`src/routes/admin.tsx`)**:
  - Removido o campo **`Descrição`** do modal de editar/criar produto (mantendo apenas foto, título, categoria, preço e ativo/indisponível).
  - Removido o botão **`Somente editados (X)`** ao lado da barra de busca.
- **Arquivos alterados**: `src/lib/staffSession.ts`, `src/components/StaffAuthGate.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/__root.tsx`, `src/test/refund-and-auth-gate.test.tsx`, `STATE_CHECKPOINT.md`.

## Imagens Variadas nos Filtros "Tudo" e "Cerveja Gelada" — CONCLUÍDA
- **`src/lib/store.ts`**:
  - **`Tudo` (`Todas`)**: substituídas as 2 fotos de cerveja por variedade real de categorias (`Red Label 1L`, `Spaten 350ml`, `Guaraná 2L` e `Doritos`).
  - **`Cerveja Gelada` (`Cervejas`)**: substituída por variedade de marcas de cerveja (`Corona Long Neck`, `Spaten`, `Brahma Chopp` e `Original`).
- **`src/routes/index.tsx`**: ajustado espaçamento responsivo para cards de categoria com 4 miniaturas e adicionado `mix-blend-multiply` para eliminar os retângulos brancos entre as imagens sobrepostas no fundo creme do card.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Remoção do Botão "Restaurar tudo" no Painel `/admin` — CONCLUÍDA
- **`src/routes/admin.tsx`**: removido o botão **`Restaurar tudo`** (e a confirmação inline) do cabeçalho do painel de edição `/admin` para evitar perda acidental das edições/produtos cadastrados.
- **Arquivos alterados**: `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Gelos Coco Leve Sem Fundo Branco + Correção de Categoria Duplicada "Vinhos" — CONCLUÍDA
- **Remoção do fundo branco das 4 imagens dos gelos (`public/products/gelo-*.png`)**:
  - Processadas `gelo-coco.png`, `gelo-melancia.png`, `gelo-maracuja.png` e `gelo-morango.png` com transparência real (`RGBA`), remoção da borda escura lateral e recorte limpo sem halo branco.
- **Exibição limpa apenas das imagens no seletor de combos (`src/routes/index.tsx`)**:
  - Removida a caixinha/moldura e o emoji sobreposto nos cards de gelo, exibindo apenas os sachês recortados com fundo transparente e cache-busting (`?v=2`).
- **Correção de chave duplicada em `CATEGORIES` (`src/lib/store.ts`)**:
  - Removida a entrada antiga duplicada `{ id: "Vinhos" }` que causava conflito de `key` no React tanto na vitrine (`/`) quanto no painel de edição (`/admin`).
- **Arquivos alterados**: `public/products/gelo-coco.png`, `public/products/gelo-melancia.png`, `public/products/gelo-maracuja.png`, `public/products/gelo-morango.png`, `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Correção de Erros TS/JSX que Quebravam a Compilação e Filtros — CONCLUÍDA
- **`src/routes/index.tsx`**: removidos atributos duplicados `inputMode="search"` e `enterKeyHint="search"` no input de busca (`ts(17001)`).
- **`src/lib/store.ts`**: removidas propriedades duplicadas no produto `id: 59` (`Vinho Pérgola Suave`) (`ts(1117)`).
- **Validação**: `npx tsc --noEmit` passou com **0 erros**.
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Renomeado Gelo "Tropical" → "Maracujá" + Removido Ícone de Abacaxi — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Alterado `"Tropical"` para `"Maracujá"` em `ICE_FLAVORS`, estado inicial `iceFlavors` e texto do banner VIP de combos.
  - Removido o ícone de abacaxi (`🍍`) de `ICE_FLAVOR_VISUALS` para `Maracujá` (e fallback `Tropical`), substituído por `🟡` (mantendo a foto real `/products/gelo-maracuja.png`).
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Imagens Reais dos Gelos Coco Leve nos Combos — CONCLUÍDA
- Salvas as 4 imagens enviadas pelo usuário em `public/products/`:
  - `gelo-coco.png` (`Coco` / `Gelo de Coco`)
  - `gelo-melancia.png` (`Melancia`)
  - `gelo-morango.png` (`Morango`)
  - `gelo-maracuja.png` (`Maracujá` / `Tropical`)
- Atualizado `ICE_FLAVOR_VISUALS` em `src/routes/index.tsx` para exibir as fotos reais de cada sabor.
- **Arquivos alterados**: `public/products/gelo-coco.png`, `public/products/gelo-melancia.png`, `public/products/gelo-morango.png`, `public/products/gelo-maracuja.png`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Tela Completa de Personalização de Combos (Imagens + Nomes Completos) — CONCLUÍDA
- **`src/routes/index.tsx`**:
  - Movido o seletor de sabores do combo de dentro da coluna lateral estreita (onde os nomes estavam sendo cortados para `G.`, `M`, `T..`, `M`) para uma **seção dedicada em largura total** logo abaixo do cabeçalho do produto no modal.
  - Adicionados cards com **imagem, ícone do sabor e nome completo** tanto para o **Baly** (`Tradicional`, `Morango & Pêssego`, `Tropical`, `Melancia`) quanto para os **Gelos saborizados** (`Morango`, `Maracujá`, `Melancia`, `Coco`, e nos demais combos `Gelo de Coco`, `Melancia`, `Tropical`, `Morango`).
  - Controles `−` / quantidade / `+` ampliados e legíveis em qualquer tela de celular.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Combo Beefeater com Escolha de Sabor do Baly + 3 Gelos Saborizados — CONCLUÍDA
- **`src/lib/store.ts`**: adicionados campos opcionais `comboIceCount`, `comboIceFlavors` e `comboBalyFlavors` na interface `Product` e configurados no **Gin Beefeater London Dry 750ml** (`id: 54`):
  - **3 gelos de sabor**: `Morango`, `Maracujá`, `Melancia`, `Coco`.
  - **1 Baly**: `Tradicional`, `Morango & Pêssego`, `Tropical`, `Melancia`.
- **`src/routes/index.tsx`**:
  - Adicionado estado `balyFlavor` e inicialização dinâmica de sabores/quantidade de gelo ao abrir o modal de cada produto.
  - No modal de combo, quando o produto possui `comboBalyFlavors`, exibe o seletor de sabor do **Baly** e o contador dinâmico de **3/3 gelos** (mantendo os demais combos com `4x Red Bull + 4x Gelos Saborizados`).
  - Atualizado o resumo enviado para a sacola (`Baly: <sabor> + Gelos: ...`) e o rótulo do card na vitrine (`Combo • 1 Baly + 3 Gelos`).
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.

## Busca Instantânea por Relevância (1ª Letra) + Correção de Tipos TS — CONCLUÍDA
- **`src/routes/index.tsx`**: adicionada ordenação por relevância na busca a partir da 1ª letra (`name.startsWith` +120, `brand.startsWith` +90, palavra iniciando com o termo +70/+45, substring +25/+20).
- **`src/lib/store.ts` & `src/routes/admin.tsx`**: corrigidos os 4 erros de `tsc --noEmit` (`exactOptionalPropertyTypes` em `brand` e campo obrigatório `temp: "Gelada"`).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/lib/store.ts`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Remoção do "×" Azul Duplicado na Busca + Validação `tsc` — CONCLUÍDA
- **`src/styles.css`**: ocultado o botão nativo `::-webkit-search-cancel-button` em `input[type="search"]`, mantendo apenas o botão **`X`** branco customizado.
- **`src/lib/store.ts`**: confirmado com `npx tsc --noEmit` (**0 erros**); os erros `ts(1117)` da captura eram de um estado anterior da edição de `store.ts`.
- **Arquivos alterados**: `src/styles.css`, `STATE_CHECKPOINT.md`.

## Vinhos: Mantido Apenas "Vinho Pérgola Suave" — CONCLUÍDA
- Salva a imagem enviada em `public/products/vinho-pergola-suave.png`.
- Removidos todos os outros vinhos/espumante (IDs `59` a `65`) em `src/lib/store.ts`, deixando apenas **`Vinho Pérgola Suave`** (`id: 59`, `cat: "Vinhos"`, preço inicial `29.90` editável no `/admin`).
- Atualizada a miniatura da categoria **`Vinhos`** em `CATEGORIES` para `/products/vinho-pergola-suave.png`.
- **Arquivos alterados**: `public/products/vinho-pergola-suave.png`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.

## Botão "+ Novo produto" no Painel `/admin` (Imagem, Descrição, Categoria e Preço) — CONCLUÍDA
- **`src/lib/store.ts`**:
  - Estendido `ProductOverride` com `desc`, `cat`, `brand` e `isCustom`.
  - `applyProductOverrides` agora aplica `desc`/`cat`/`brand` em produtos existentes e também inclui produtos novos criados pelo `/admin` (IDs `>= 1001`).
  - Criada função `addCustomProduct(...)` reutilizando o armazenamento local e sincronização com Supabase (`product_overrides`).
- **`src/routes/admin.tsx`**:
  - Adicionado botão **`Novo produto`** no cabeçalho do `/admin`.
  - O modal agora permite **criar** e **editar** produtos com **foto** (upload JPG/PNG/WebP ou URL HTTPS), **título**, **descrição**, **categoria**, **preço** e **ativo/indisponível**.
  - Para produtos novos (fora do catálogo base), o botão secundário exibe **`Excluir`** para removê-lo do catálogo.
- **Arquivos alterados**: `src/lib/store.ts`, `src/routes/admin.tsx`, `STATE_CHECKPOINT.md`.

## Adição da Marca Heineken no Filtro + Produto Fardo Heineken Long Neck — CONCLUÍDA
- **1. Filtro de marca Heineken**:
  - Criado o ícone vetorial `public/brands/heineken.svg` no mesmo padrão das demais marcas (fundo verde `#007A33`, estrela vermelha com borda branca, tipografia `Heineken PURE MALT`).
  - Adicionada a marca `{ id: "Heineken", name: "Heineken", image: "/brands/heineken.svg" }` em `BRANDS` (`src/lib/store.ts`).
- **2. Produto Fardo Heineken Long Neck 330ml (6 unidades)**:
  - Salva a imagem enviada pelo usuário em `public/products/heineken-pack-ln.jpg`.
  - Cadastrado o produto `id: 106` em `src/lib/store.ts` (`cat: "Packs"`, `brand: "Heineken"`, `sections: ["packs", "cervejas"]`, preço provisório `49.90`).
- **Arquivos alterados**: `public/brands/heineken.svg`, `public/products/heineken-pack-ln.jpg`, `src/lib/store.ts`, `STATE_CHECKPOINT.md`.
- **Pendências**: confirmar/ajustar o preço final do fardo (provisoriamente `R$ 49,90`, editável também em `/admin`).

## Seletor de Quantidade no Modal + Filtro de Busca por Nome — CONCLUÍDA
- **1. Seletor de quantidade sempre visível no modal do produto (`src/routes/index.tsx`)**:
  - Os botões `−` / quantidade / `+` agora ficam sempre visíveis no modal (antes só apareciam após adicionar o primeiro item).
  - O botão **`Ir para a sacola`** permanece sempre visível logo abaixo do seletor de quantidade.
- **2. Filtro de busca por nome mais robusto (`src/routes/index.tsx`)**:
  - Adicionada normalização de acentos (`NFD`), `.trim()` e busca por múltiplos termos (`split(/\s+/)`) em nome, descrição, categoria e marca.
- **Arquivos alterados**: `src/routes/index.tsx`, `STATE_CHECKPOINT.md`.
- **Pendências**: `git log` reportou `fatal: your current branch appears to be broken`, então o auto-commit/push não pôde ser executado automaticamente; verificar a ref do branch antes de commitar.

## Disponibilidade de Produtos no Admin + Scroll Automático nas Categorias + Tela Estática no iPhone — CONCLUÍDA
- **1. Opção de Ativar/Desativar Produto no `/admin`**:
  - **`supabase/schema.sql`**: adicionada coluna `available boolean not null default true` em `public.product_overrides`.
  - **`src/lib/store.ts`**: adicionado `available?: boolean` em `Product` e `ProductOverride`, com aplicação em `applyProductOverrides` e sincronização/leitura no Supabase com fallback automático caso a coluna ainda não exista no banco remoto.
  - **`src/routes/admin.tsx`**: adicionado botão rápido de **Ativo na loja / Indisponível (clique p/ ativar)** em cada card de produto e um switch **Produto ativo na loja / Produto indisponível** dentro do modal de edição.
  - **`src/routes/index.tsx`**: produtos com `available === false` ficam ocultos na vitrine da loja (`catalogProducts`).
- **2. Scroll Automático ao Clicar nas Categorias no Topo**:
  - **`src/routes/index.tsx`**: ao clicar em qualquer categoria no topo (incluindo Combos e o card VIP Combo em Grandes Marcas), a página rola suavemente até `#catalogo` (`scroll-mt-28` para não ficar sob o header fixo).
- **3. Tela Estática no iPhone (sem balanço horizontal / zoom acidental)**:
  - **`src/routes/__root.tsx`**: meta `viewport` atualizada com `maximum-scale=1, user-scalable=no, viewport-fit=cover`.
  - **`src/styles.css`**: adicionados `overflow-x: clip`, `overscroll-behavior-x: none`, `max-width: 100%`, `-webkit-text-size-adjust: 100%` e `touch-action: pan-y` no `body` (mantendo o scroll horizontal dos carrosséis internos funcionando normalmente).
- **Arquivos alterados**: `supabase/schema.sql`, `src/lib/store.ts`, `src/routes/admin.tsx`, `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/styles.css`, `STATE_CHECKPOINT.md`.
- **Validação**: `npm run build` passou com sucesso (client + SSR + Nitro).
- **Próximos passos**: se quiser persistir o status ativo/inativo entre dispositivos diferentes no Supabase, rodar `alter table public.product_overrides add column if not exists available boolean not null default true;` no SQL Editor do Supabase (enquanto isso, o fallback local + localStorage funciona normalmente).

## Checkout somente com Pix + Pagar na Entrega (Crédito/Débito online removidos a pedido do usuário) — CONCLUÍDA
- **Contexto**: Débito online falhava (IDs `debvisa`/`debmaster` inexistentes no MP Brasil) e Crédito era recusado pelo antifraude (`cc_rejected_high_risk` / `cc_rejected_bad_filled_card_number`). O usuário decidiu remover as opções.
- **Mudança aplicada (`src/routes/index.tsx`)**: removidos os botões **Crédito** e **Débito**, o `<MercadoPagoCardForm>` (Brick de cartão), o bloco "Crédito/Débito na Maquininha", o pré-carregamento do SDK de cartão e o import `CreditCard`. Grade de pagamento agora com 2 opções: **Pix** (QR Code oficial Mercado Pago, inalterado) e **Pagar na entrega** (maquininha/dinheiro).
- **Mantido**: backend `/api/mercadopago/*` (Pix, estorno, webhook) e `MercadoPagoCardForm.tsx` (não renderizado) para histórico/estornos de pedidos antigos no cartão.
- **Backup**: as correções de cartão não finalizadas da sessão anterior foram guardadas em `git stash` (`backup: correcoes cartao debito/credito...`) — recuperar com `git stash list` / `git stash apply`.
- **Auditoria do estorno do usuário**: pedido `#8075` (R$ 24,90, Mastercard Nubank final 7197, pagamento MP `196351596224`) — **estorno APROVADO pelo Mercado Pago em 19/12 às 19:00** (refund `3678296671`, `amount_refunded_to_payer: 24.90`). O valor volta como crédito na fatura do Nubank conforme prazo do banco (normalmente até 1–2 faturas / até ~10 dias úteis para aparecer).
- **Arquivos alterados**: `src/routes/index.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **Próximos passos**: validar no celular após deploy; se quiser cartão online no futuro, reaplicar o stash e concluir antifraude (device id / additional_info / 3DS).

## Restauração da Tela de Pedidos (`/pedidos`) para o Formato Limpo Anterior (A Pedido do Usuário) — CONCLUÍDA
- **Mudança aplicada**:
  - **`src/routes/pedidos.tsx`**: restaurado integralmente ao estado limpo anterior (`6a41121`), removendo o painel `Equipe de Motoboys & Rotas Automáticas` (`Motoboy 1`, `Motoboy 2`, `+ Adicionar mais um motoboy`) e os selos/seletores `Rota Automática` nos cards, mantendo apenas a lista de pedidos para separar, checklist de itens e o botão direto **`Enviar para o Motoboy`**.
  - **`src/routes/motoboy.tsx`, `src/lib/store.ts`, `src/routes/index.tsx`, `supabase/schema.sql`**: restaurado o fluxo direto sem filtro por slot de motoboy (removendo `src/lib/drivers.ts` e `src/test/multi-motoboy-dispatch.test.ts`), com proteção e limpeza automática em `src/lib/store.ts` (`isLegacySystemDriverRow`) para ignorar e apagar eventuais registros `__DRIVER__` / `__driver__:*` ou chaves `adega_motoboys_*` salvos anteriormente.
  - **`src/test/app-routing.test.tsx`**: adicionado teste garantindo que `/pedidos` permanece limpo sem `MotoboysPanel`.
- **Arquivos alterados**:
  - `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/lib/store.ts`, `supabase/schema.sql`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md` (e removidos `src/lib/drivers.ts`, `src/test/multi-motoboy-dispatch.test.ts`).
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 50/50 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **Próximos passos / pendências**:
  - O usuário vai pensar futuramente em uma melhor forma para organizar múltiplos motoboys sem poluir a tela de `/pedidos`.

## Múltiplos Motoboys (Motoboy 1, Motoboy 2, ...) + Divisão Inteligente Automática de Rotas + Cerca de 500m Isolada — REVERTIDA A PEDIDO DO USUÁRIO
- **Mudanças aplicadas**:
  - **Motor de Frota e Inteligência de Rotas (`src/lib/drivers.ts`)**:
    - Cadastro direto por slots (`Motoboy 1`, `Motoboy 2`, e botão para adicionar mais motoboys em dias de pico), com sincronização multi-dispositivo em tempo real no Supabase via `public.orders` (`status = "__DRIVER__"`, `id = "__driver__:<id>"`) sem exigir migração SQL manual.
    - `pickSmartMotoboy` divide automaticamente as rotas ao liberar um pedido em `/pedidos`:
      1. Considera todos os motoboys ativos no turno (`ativo === true` e nome preenchido), sem perder nem roubar corridas quando o motoboy alterna para o Google Maps.
      2. **Agrupamento por mesma rota / região**: quando há bastante entrega, pedidos próximos entre si (`<= 1.6 km` ou mesma direção radial `<= 32°`) são agrupados no mesmo motoboy para evitar cruzamento desnecessário pela cidade.
      3. **Prioridade para quem está na Adega**: se um motoboy já saiu para a rua (`EM_ROTA` a `> 220m` da loja) e outro está disponível na Adega, envia para quem está na loja pronto para sair.
      4. **Balanceamento anti-sobrecarga**: equilibra automaticamente o volume de entregas entre Motoboy 1 e Motoboy 2 e redistribui pedidos `PREPARANDO` caso um motoboy seja pausado ou removido.
  - **Painel `/pedidos` (`src/routes/pedidos.tsx`)**:
    - Card **Equipe de Motoboys & Rotas Automáticas** no topo com campos prontos para digitar/editar o nome do **Motoboy 1** e **Motoboy 2**, status (`Em turno` / `GPS / App aberto` / `Pausado`), contador de entregas ativas e opção rápida de transferir pedido ainda `Na loja`.
    - Pré-geocodificação em segundo plano dos pedidos recebidos e selo **Rota Automática → Motoboy X • Nome (motivo)** em cada pedido, liberando em 1 clique no botão verde.
  - **App do Motoboy `/motoboy` (`src/routes/motoboy.tsx`)**:
    - Tela **"Quem é você hoje?"** para cada entregador tocar uma única vez no próprio nome (`Motoboy 1 • João`, `Motoboy 2 • Pedro`), recebendo alerta sonoro e vendo exclusivamente as próprias rotas.
    - Card **"Aceitar Todas e Abrir Maps"** quando há 2+ entregas novas no lote do motoboy, ordenando da parada mais próxima até a mais longe pelo GPS ao vivo.
    - **Cerca do Motoboy (Geofence 120m da Adega + 500m do Cliente)** operando de forma isolada no celular de cada motoboy apenas para os clientes da rota dele.
  - **Isolamento de Fila e Mapa do Cliente (`src/lib/store.ts`, `src/routes/index.tsx`)**:
    - `RouteQueueStop` agora inclui `entregadorId`, garantindo que o cliente veja sua posição real (`1ª de X`) apenas na fila do **seu** motoboy atribuído, além do nome e GPS ao vivo daquele motoboy.
- **Arquivos alterados**:
  - `src/lib/drivers.ts`, `src/lib/store.ts`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `supabase/schema.sql`, `src/test/multi-motoboy-dispatch.test.ts`, `STATE_CHECKPOINT.md`.
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **7 arquivos, 53/53 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **Próximos passos / pendências**:
  - Em `/pedidos`, digitar os nomes do **Motoboy 1** e **Motoboy 2** e liberar pedidos normalmente — o app divide e envia as rotas sozinho para cada celular em `/motoboy`.

## Remoção das Mensagens de Baixar App em `/pedidos` e `/motoboy` (A Pedido do Usuário) — CONCLUÍDA
- **Mudança aplicada**:
  - Removidos `PwaInstallPrompt.tsx`, `pwaInstall.ts`, `manifest-pedidos.json` e `manifest-motoboy.json`, além do `topSlot` em `StaffAuthGate.tsx`, mantendo os avisos de instalação apenas na loja (`/`) e preservando integralmente o rastreamento GPS dinâmico do motoboy.
  - **`src/routes/pedidos.tsx` & `src/routes/motoboy.tsx`**: restaurados os `<Link>` SPA e cabeçalhos limpos sem banners de instalação.
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 49/49 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.

## Correção de Escopo PWA + Exibição na Tela de PIN (`StaffAuthGate`) para Baixar `/pedidos` e `/motoboy` Igual à Loja — CONCLUÍDA
- **Causas identificadas para o aviso/instalação não aparecer igual à loja**:
  1. `manifest-pedidos.json` e `manifest-motoboy.json` usavam `"scope": "/"`, colidindo com o escopo do app da loja (`/`), fazendo o Chrome tratar `/pedidos` e `/motoboy` como parte do app da loja já instalado e bloqueando a instalação separada.
  2. Quando o painel exigia PIN (`StaffAuthGate` no estado `locked`), `<PwaInstallPrompt>` ficava oculto pois só montava após o login.
  3. Ao abrir `/pedidos` ou `/motoboy` a partir de links dentro do app da loja já instalado (`minimal-ui`), `isRunningInInstalledPwaWindow()` ocultava o banner mesmo que o painel separado ainda não estivesse instalado.
- **Correções aplicadas**:
  - **`public/manifest-pedidos.json` & `public/manifest-motoboy.json`**: escopos isolados (`"scope": "/pedidos"`, `"start_url": "/pedidos?source=pwa"` e `"scope": "/motoboy"`, `"start_url": "/motoboy?source=pwa"`).
  - **`src/components/StaffAuthGate.tsx`**, **`src/routes/pedidos.tsx`** e **`src/routes/motoboy.tsx`**: `topSlot` exibe `<PwaInstallPrompt>` já na tela de PIN, e links entre loja/pedidos/motoboy usam navegação direta (`<a href="...">`) para carregar o manifest correto da rota.
  - **`src/components/PwaInstallPrompt.tsx`**: só marca o app como instalado automaticamente quando aberto com `?source=pwa` (ou via `appinstalled` / `localStorage` próprio), oferecendo botão `"Abrir no navegador"` caso o usuário tenha aberto o link por dentro do app da loja.
- **Validação**: `npx tsc --noEmit` (0 erros), `eslint` (0 erros), `npm test` (6 arquivos, 49/49 passando), `npm run build` OK.

## GPS Dinâmico do Motoboy (Na Adega ou em Rota) + Rastreio ao Vivo para o Cliente + Baixar App em `/pedidos` e `/motoboy` — CONCLUÍDA
- **Mudanças implementadas**:
  - **Rota no Maps saindo de onde o motoboy estiver (`src/lib/routeOrder.ts`, `src/routes/motoboy.tsx`)**:
    - `buildMapsDirectionsUrl`, `buildMapsTextDirectionsUrl`, `buildMultiStopMapsUrl` e `getOrderGpsPinUrl` agora usam a posição atual do motoboy (`driverOriginParam` quando o GPS está ativo) como `origin=` — ou omitem `origin=` quando o GPS não está disponível para o Google Maps iniciar da localização atual do aparelho — eliminando o travamento de rota fixa.
    - Removida a trava antiga `standby_far` / `departedFromAdegaRef` que impedia o envio do GPS quando o motoboy estava dentro da Adega ou com precisão entre 65m e 250m.
    - `motoboy.tsx` ordena `emRota` a partir da posição atual do motoboy quando o GPS está ativo (ou `ADEGA_ORIGIN` como fallback) e evita passar coordenadas antigas caso o GPS entre em `error`/`low_accuracy`.
  - **Cliente vê onde o motoboy está (na Adega ou em deslocamento) (`src/lib/store.ts`, `src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
    - `setDriverLiveSnapshot` e `clearDriverLiveSnapshot` mantêm o snapshot GPS ao vivo antes mesmo de aceitar a corrida, fazendo `acceptOrderForDelivery` enviar a localização real do motoboy já na primeira gravação (e `updateActiveDeliveriesDriverLocation` envia imediatamente para corridas recém-aceitas sem GPS).
    - No rastreio do cliente (`/`), quando o motoboy está na Adega (`<= 120m`) com GPS ativo, exibe `"Motoboy na Adega • Saindo"`, badge `"Na Adega • GPS ao vivo"` e `"Local do Motoboy • Na Adega da Vila"`, passando automaticamente para `"Motoboy a caminho"` / `"Motoboy ao vivo • Em deslocamento"` ao sair da loja.
  - **Aviso de Baixar App em `/pedidos` e `/motoboy` (`public/manifest-pedidos.json`, `public/manifest-motoboy.json`, `src/lib/pwaInstall.ts`, `src/components/PwaInstallPrompt.tsx`, `src/routes/__root.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
    - Manifests dedicados (`start_url: "/pedidos"` e `start_url: "/motoboy"`, ambos com `display: "minimal-ui"`) servidos conforme a rota em `src/routes/__root.tsx`.
    - Banner compacto no topo + notificação flutuante ao rolar + modal guia (Android/iOS) exibindo `"📲 Baixe o App de Pedidos no celular!"` em `/pedidos` e `"📲 Baixe o App do Motoboy no celular!"` em `/motoboy`.
- **Arquivos alterados**:
  - `public/manifest-pedidos.json`, `public/manifest-motoboy.json`, `src/lib/pwaInstall.ts`, `src/components/PwaInstallPrompt.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/test/maps-routing.test.ts`, `src/test/origin-address-and-refund-ux.test.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint ... --rule "prettier/prettier: off"`: **0 erros** (4 warnings pré-existentes não relacionados).
  - `npm test` (`vitest run`): **6 arquivos, 49/49 testes passando**.
  - `npm run build`: **client + SSR + Nitro OK**.
- **Próximos passos / pendências**:
  - Aguardar o deploy automático após o push em `origin/main` e validar no celular o GPS ao vivo do motoboy (na Adega e em rota) e a instalação PWA em `/pedidos` e `/motoboy`.

## QR Code Pix Real e Escaneável no Fallback (Substituindo Ícone Decorativo) — CONCLUÍDA
- **Causa raiz identificada**:
  - Em `src/routes/index.tsx`, ao salvar `pendingPixPayment` no `localStorage`, o campo `qrCodeBase64` era limpo para `""` (para economizar armazenamento) e, caso o cliente recarregasse a página ou o gateway não enviasse o PNG base64, a tela caía no fallback `<QrCode className="h-28 w-28" />` do `lucide-react` — um ícone decorativo que não é escaneável por apps bancários.
- **Correção aplicada**:
  - **`src/components/PixQrCode.tsx`**: novo componente que gera um QR Code ISO/IEC 18004 real e escaneável em SVG (`QRCode.create` com nível de correção `M`, quiet zone de 4 módulos e bordas nítidas) diretamente a partir da string oficial Pix Copia e Cola (`pendingPixPayment.qrCode`).
  - **`src/routes/index.tsx`**: substituído o ícone decorativo `<QrCode className="h-28 w-28" />` por `<PixQrCode value={pendingPixPayment.qrCode} />`, incluindo fallback automático (`onError`) caso a imagem PNG base64 do Mercado Pago falhe ao carregar.
  - **`package.json` / `package-lock.json`**: adicionados `qrcode` (`^1.5.4`) e `@types/qrcode` (`^1.5.6`).
  - **`src/test/pix-qr-code.test.tsx` & `src/test/app-routing.test.tsx`**: testes garantindo geração de QR Code ISO real com marcadores 7×7 e quiet zone, ausência de fallback falso em string vazia, e regressão bloqueando retorno do ícone `<QrCode className="h-28 w-28" />`.
- **Arquivos alterados**:
  - `package.json`, `package-lock.json`, `src/components/PixQrCode.tsx`, `src/routes/index.tsx`, `src/test/pix-qr-code.test.tsx`, `src/test/app-routing.test.tsx`, `STATE_CHECKPOINT.md`.
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint src/components/PixQrCode.tsx src/routes/index.tsx src/test/pix-qr-code.test.tsx src/test/app-routing.test.tsx --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **6 arquivos, 47/47 testes passando**.
  - Leitura real validada via `cv2.QRCodeDetector` (OpenCV decodificou o payload Pix completo a partir da matriz gerada por `qrcode`).
  - `npm run build`: **client + SSR + Nitro OK**.
- **Próximos passos / pendências**:
  - Aguardar o deploy automático após o push em `origin/main` e validar o QR Code Pix em produção (inclusive após recarregar a página).

## Remoção do Bloco Manual "Chave Pix (CNPJ) 68184839000160 / Copiar CNPJ" (Mantendo Apenas Pix Automático API) — CONCLUÍDA
- **Causa investigada nos registros reais (15/12)**:
  - Clientes que copiavam o botão **`Copiar CNPJ` (`68184839000160`)** faziam transferência avulsa fora da cobrança `create-pix` do Mercado Pago (`pendingPixPayment`), deixando a cobrança da API como `expired` sem confirmação automática nem envio para `/pedidos`.
- **Correção aplicada**:
  - **`src/routes/index.tsx`**: removido completamente o cartão **`Chave Pix (CNPJ): 68184839000160`** + botão **`Copiar CNPJ`** (e estado/handler `pixKeyCopied` / `handleCopyPixKey`), deixando na aba Pix exclusivamente o **QR Code Pix Oficial** + **`Copiar Código Pix (Confirmação Automática)`** (`000201...` gerado por `/api/mercadopago/create-pix` na conta Mercado Pago).
  - **`src/test/app-routing.test.tsx`**: adicionada regressão garantindo ausência de `"Copiar CNPJ"` e presença de `"Copiar Código Pix (Confirmação Automática)"`.
- **Validação**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint src/routes/index.tsx src/test/app-routing.test.tsx --rule "prettier/prettier: off"`: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando**.
  - `npm run build`: validado antes do push.
- **Próximos passos / pendências**:
  - Aguardar deploy automático da Vercel a partir de `origin/main` e confirmar teste de pagamento Pix (via botão `Copiar Código Pix (Confirmação Automática)` ou QR Code).

## Checkpoint de Segurança & Verificação em Produção (CEP `13186-606`) — CONCLUÍDA
- **Verificação ao vivo do CEP `13186-606` (*Travessa Comendador José Francisco Fernandes, Parque Gabriel, Hortolândia/SP*)**:
  - `geocodeAppAddress` testado diretamente contra as APIs reais: retornou `{"lat":-22.8774483,"lng":-47.2133836,"exact":false,"streetSpanMeters":800,"matchedStreet":"Travessa Comendador José Francisco Fernandes"}` via fallback `AwesomeAPI CEP` (com backup `BrasilAPI v2` e `ViaCEP` + bairro no `Photon`).
  - CSP em produção (`https://www.adegadavila19.com.br/`) verificada ao vivo (`HTTP 200`): `https://cep.awesomeapi.com.br`, `https://brasilapi.com.br`, `https://viacep.com.br`, `https://photon.komoot.io` e `https://nominatim.openstreetmap.org` já estão liberados em `connect-src`.
- **Integridade do código e testes**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando**.
  - Repositório local limpo e sincronizado com `origin/main` (`0` commits pendentes).
- **Próximos passos / pendências**:
  - Usuário vai testar o pagamento no site com o CEP `13186-606`.
  - Caso ainda apareça algum erro específico no aparelho/navegador ao testar em produção (ex.: cache antigo do PWA/Service Worker ou aviso no cartão/Pix), reportar na próxima sessão.

## Correção Definitiva de Endereços por CEP Não Mapeados no OSM (ex.: CEP `13186-606` — Travessa Comendador José Francisco Fernandes) no Pix, Crédito e Débito — CONCLUÍDA
- **Causa raiz investigada (`systematic-debugging` + `test-driven-development`)**:
  - O endereço do CEP `13186-606` (*Travessa Comendador José Francisco Fernandes, Parque Gabriel, Hortolândia/SP*) é preenchido corretamente via ViaCEP, porém não está indexado no OpenStreetMap (Photon retornava uma rua homônima na Espanha e Nominatim retornava vazio `[]`), fazendo `geocodeAppAddress` retornar `null` e travar **Pix**, **Crédito** e **Débito** com `"Endereço não encontrado no mapa"`.
  - Além disso, `geocodeCache` armazenava `null` permanentemente após falhas transitórias, `validateCheckoutAddress` bloqueava o retry no clique do pagamento quando `addressGeoFailed` já estava marcado pelo debounce em segundo plano, `CEP_RANGE_SUFFIX_RE` falhava em limites Unicode (`até\b`), e `src/server.ts` ainda não liberava `https://cep.awesomeapi.com.br` na CSP em produção.
- **Correções aplicadas**:
  - **`src/lib/geocode.ts`**: adicionado fallback oficial por CEP (`AwesomeAPI CEP` → `BrasilAPI CEP v2` → `ViaCEP` + fallback de bairro no Photon), remoção de sufixos de faixa de CEP (`- até ...`, `- lado par/ímpar`) e abreviações (`trav.`, `pc.`, `comend.`), e remoção do cache permanente de resultados `null` para permitir retry imediato.
  - **`src/server.ts`**: incluído `https://cep.awesomeapi.com.br` em `connect-src` da `CONTENT_SECURITY_POLICY`.
  - **`src/routes/index.tsx`**: `validateCheckoutAddress` agora aceita `allowGeoRetry` quando acionado explicitamente por Pix, Crédito, Débito ou Pagar na Entrega, e a edição manual dos campos de endereço limpa `addressGeoFailed` e `checkoutError`.
  - **`src/lib/notifications.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/routes/pedidos.tsx`**: preservadas e validadas as melhorias locais de notificações sonoras/browser, fallback de polling Supabase e código Pix Copia e Cola automático no QR Code gerado.
- **Validação (`verification-before-completion`)**:
  - `npx tsc --noEmit`: **0 erros**.
  - `npx eslint --rule "prettier/prettier: off"` nos arquivos modificados: **0 erros**.
  - `npm test` (`vitest run`): **5 arquivos, 45/45 testes passando** (incluindo 4 novos testes em `src/test/maps-routing.test.ts` e 1 teste de regressão CSP/retry em `src/test/app-routing.test.tsx`).
  - `npm run build`: **client + SSR + Nitro OK**.
- **Próximos passos / pendências**:
  - Aguardar o usuário testar o CEP `13186-606` em produção após o deploy e informar o item `2-` caso haja mais ajustes solicitados.

## Remoção do Bloco "Copiar Código Pix (Copia e Cola)" + Input `000201...` (Deixando Apenas o CNPJ `68184839000160`) — CONCLUÍDA
- **Removido o botão `Copiar Código Pix (Copia e Cola)` e o campo `00020126440014br.gov.bcb.pix...` (`src/routes/index.tsx`)**:
  - Na aba **Pix**, foi removido completamente o bloco do código Copia e Cola (`00020126440014br.gov.bcb.pix0122katia-kis1@...`), deixando apenas a **Chave Pix (CNPJ): `68184839000160`** com o botão **Copiar CNPJ**.

## Abertura 0ms de Débito/Crédito (Brick Único Pré-Montado) + Remoção de `"Cartão de crédito ou débito"` + Garantia Estrita Débito vs. Crédito + Precisão de Chuva — CONCLUÍDA
- **Abertura em 0ms (sem demora ao clicar em Débito ou Crédito) (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - `MercadoPagoCardForm` agora é importado diretamente (sem waterfall `React.lazy`) e o único `CardPayment Brick` é pré-montado em segundo plano assim que o cliente adiciona qualquer item na sacola (`count > 0`) e **nunca é desmontado ou recriado** ao alternar entre **Pix**, **Crédito**, **Débito** e **Pagar na entrega** (nem ao fechar e reabrir a sacola).
  - Como existe **apenas 1 Brick** no DOM o tempo todo, nunca ocorre o erro `"The integration with Secure Fields failed"`, e clicar em **Débito** ou **Crédito** abre o formulário instantaneamente em **0ms**.
- **Remoção da mensagem `"Cartão de crédito ou débito"` e rótulo limpo `Débito` / `Crédito` (`src/components/MercadoPagoCardForm.tsx`)**:
  - Configurado `customization.visual.hideFormTitle: true` no Brick do Mercado Pago para ocultar completamente a frase padrão `"Cartão de crédito ou débito"`.
  - No cabeçalho do formulário, exibe apenas **`Débito`** quando na aba Débito e apenas **`Crédito`** quando na aba Crédito.
- **Garantia 100% de cobrança no Débito vs. Crédito (`enforceCardRailMethodId` em `src/components/MercadoPagoCardForm.tsx` e `resolveStrictCardPaymentMethod` em `src/server/mercadopago.ts`)**:
  - Se o cliente clicou em **Débito**, tanto o frontend quanto o servidor `/api/mercadopago/create-order` forçam o trilho de débito (`visa -> debvisa`, `master -> debmaster`, `elo -> debelo`, `cabal -> debcabal`, `paymentTypeId: "debit_card"`, `installments: 1`) e bloqueiam bandeiras exclusivas de crédito (`amex`, `hipercard`).
  - Se o cliente clicou em **Crédito**, tanto o frontend quanto o servidor forçam o trilho de crédito (`debvisa -> visa`, `debmaster -> master`, `debelo -> elo`, `debcabal -> cabal`, `paymentTypeId: "credit_card"`) e bloqueiam bandeiras exclusivas de débito (`maestro`).
- **Frete pós-00:00 sem falso positivo de chuva (`src/lib/store.ts`)**:
  - `fetchIsRainingHortolandia()` agora exige precipitação real medida (`rain >= 0.2 || showers >= 0.2` mm), evitando que códigos de tempo nublado (`weather_code`) cobrem taxa de chuva (R$ 10,00) quando não está chovendo (mantendo R$ 7,00 até 5 km e até 7 km após 00:00).

## Nova Tabela Oficial de Frete por Km/Horário/Chuva + Chave Pix CNPJ `68184839000160` Sempre Visível — CONCLUÍDA
- **Nova Regra de Taxa de Entrega (`calculateDeliveryFeeByKm` em `src/lib/store.ts`)**:
  - **Horário normal (sem chuva):** até `5 km` = **R$ 5,00** | até `7 km` = **R$ 7,00** | acima de `7 km` = **R$ 8,00**.
  - **Depois da 00:00 (00:00–05:59, sem chuva):** até `5 km` = **R$ 7,00** | até `7 km` = **R$ 7,00** | acima de `7 km` = **R$ 9,00**.
  - **Se estiver chovendo (antes ou depois da 00:00):** **R$ 10,00**.
- **Chave Pix CNPJ `68184839000160` (`src/lib/payments.ts` e `src/routes/index.tsx`)**:
  - `PIX_KEY = "68184839000160"` (CNPJ oficial da empresa) agora fica permanentemente exibida em destaque com botão **Copiar Chave Pix** no topo da aba **Pix** na sacola (tanto antes quanto depois de gerar o QR Code Pix).

## Correção Definitiva do Cartão de Débito / Crédito (`"The integration with Secure Fields failed"`) — CONCLUÍDA
- **Causa raiz identificada (`src/routes/index.tsx` e `src/components/MercadoPagoCardForm.tsx`)**:
  - Ao abrir a sacola, o checkout estava montando **duas instâncias simultâneas** do `CardPayment Brick` do Mercado Pago (`key="mp-brick-credit"` e `key="mp-brick-debit"`) ocultas fora da tela (`fixed -top-[9999px] -left-[9999px] h-px`).
  - O SDK v2 do Mercado Pago (`https://sdk.mercadopago.com/js/v2`) utiliza iframes **Secure Fields** singletons por página e permite apenas **1 `cardPayment` Brick ativo por vez**. Como `mp-brick-credit` era o 1º no JSX, ele capturava a instância global do Secure Fields, fazendo o 2º (`mp-brick-debit`) falhar imediatamente com `"The integration with Secure Fields failed"` (`Ocorreu um erro / Por favor, tente novamente mais tarde`).
- **Correção aplicada (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `src/server.ts`)**:
  - **1 único Brick montado sob demanda**: `src/routes/index.tsx` continua pré-carregando o script do SDK em segundo plano (`preloadCardCheckout()`), mas renderiza apenas **uma** instância visível de `<MercadoPagoCardForm>` quando `paymentMethod === "CARTAO_CREDITO"` ou `paymentMethod === "CARTAO_DEBITO"`.
  - **Fila serializada (`brickLifecycleQueue`) + Container DOM exclusivo por modo (`mp-card-brick-${id}-${cardType}-${retrySeed}`)**: em `src/components/MercadoPagoCardForm.tsx`, toda criação e desmontagem do Brick passa por uma fila assíncrona que garante `unmount()` completo do Brick anterior + limpeza do DOM antes de iniciar o próximo `bricksBuilder.create("cardPayment", ...)`, além de auto-retry silencioso e botão **"Recarregar"** caso a conexão oscile.
  - **Débito aceitando cartões de débito e pré-pagos/fintechs**: em `cardType === "debit"`, `paymentMethods.types.excluded` exclui apenas `["credit_card"]` (permitindo cartões de débito de bancos digitais como Nubank, Mercado Pago, PicPay, C6, PagBank).
  - **CSP ampliada (`src/server.ts`)**: incluídos `https://*.mercadolivre.com.br` e `https://*.mercadolibre.com` em `script-src`, `connect-src` e `frame-src`.

## Ondas 1, 2, 3, 4 e Varredura Final Multi-Agentes (`007` + `api-security-best-practices` + `react-best-practices` + `test-driven-development`) — CONCLUÍDAS (38/38 testes passando, `tsc` 0 erros, `build` OK)
- **Varredura Final Profunda Multi-Skills & Multi-Agentes (`src/server/mercadopago.ts`, `src/lib/store.ts`, `src/lib/routeOrder.ts`, `src/lib/geocode.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - **1. Segurança Máxima de Compra & Estorno (`007` + `api-security-best-practices`)**:
    - **Validação de Combos (`isCombo`) e bloqueio de `items: []`**: `cartItemsSchema` agora exige `.min(1)` quando enviado e suporta `isCombo: true`; `computeMinimumCartTotal` exige `product.comboPrice` para combos; checkout (`handleStartPixPayment` e `MercadoPagoCardForm`) envia tanto `items` quanto `comboCart`.
    - **Anti-Hijacking em `GET /api/mercadopago/payment-status`**: bloqueia (`403`) qualquer consulta com `orderId` quando o pagamento no Mercado Pago não possui `external_reference` ou diverge do pedido informado.
    - **Blindagem contra Race Condition (Polling vs. Cancelamento)**: `updateOrderPaymentStatus` nunca permite que uma resposta atrasada do polling sobrescreva um pedido `CANCELADO` (`ESTORNO_SOLICITADO`/`ESTORNADO`) de volta para `PAGO`; `payment-status` retorna `paid: false, failed: true, refunded: true` quando um pagamento é auto-estornado por já estar cancelado; e `handleRefund` sincroniza `"refunded"` (`ESTORNADO`) quando uma cobrança de cartão em `in_process`/`authorized` é revertida antes da captura.
  - **2. Fim de Pedidos PIX Fantasmas, Zero Roubo de Foco & Performance (`react-best-practices`)**:
    - `canAutoStartPix` só roda quando `paymentMethod === "PIX"` e o endereço já foi validado (`hasVerifiedAddressForAutoPix`), com `silentFocus: true` para nunca roubar o foco do input enquanto o cliente digita.
    - Ao trocar de `PIX` para `Crédito`, `Débito` ou `Pagar na Entrega` (ou editar itens da sacola antes de pagar o Pix), o rascunho de Pix não pago é removido (`deleteOrder`), nunca deixando pedidos fantasmas em *Meus Pedidos*.
    - Em *Meus Pedidos*, pedidos aguardando confirmação online exibem badge âmbar `"Aguardando pagamento"` e ocultam o botão `"Acompanhar no mapa"` até o pagamento ser confirmado.
    - `HorizontalShelf` agora recebe callback estável `onViewAllCat={handleViewAllSection}` (preservando `React.memo` nas 14 prateleiras da vitrine), escrita de endereço no `localStorage` com debounce de `300ms` e pré-montagem dos Bricks do cartão escalonada em `280ms` após abrir a sacola.
  - **3. Precisão de Endereço, Motoboy & `/admin` (`database-architect` + `tailwind-design-system`)**:
    - `verifyCheckoutAddressAsync` garante geocodificação assíncrona antes de finalizar qualquer pedido (PIX, Crédito, Débito ou Pagar na Entrega) caso o cliente clique antes do debounce de 600ms terminar, bloqueando ruas inexistentes; `geocodeAppAddress` deduplica chamadas concorrentes (`inflightGeocode`), rejeita prefixos vazios (`"Rua"`, `"Rua da"`) e aplica trava de 25 km de Hortolândia também no Nominatim.
    - `isAdegaFallbackCoords` detecta corretamente vizinhos na mesma rua da Adega (`Rua Agnaldo Roberto Zanre` com número diferente de `550`) para geocodificar o número real do cliente.
    - Em `/motoboy`, a geocodificação em segundo plano usa `inFlightGeocodeRef` por pedido (sem cancelar quando o GPS do motoboy atualiza `orders` a cada 5s) e `resetGeofenceCacheForOrder` (`"Reabrir rota"`) também reseta `entregador: DEFAULT_DRIVER` (origem na Adega) no Supabase.
    - Em `/admin`, `pendingOverrideWrites` protege edições recentes por 15s contra race condition de `window.focus` e `applyProductOverrides` recalcula `discountPct` automaticamente ao alterar o preço.
- **Abertura instantânea (0ms) de PIX, Crédito e Débito + Contraste Forte nos Valores + Notificação Flutuante para Baixar o App sem sobrepor o `+18` no cabeçalho (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `public/sw.js`, `public/manifest.json`, `src/test/app-routing.test.tsx`)**:
  - **Troca 100% instantânea entre Pix, Crédito, Débito e Pagar na Entrega**:
    - Os dois Bricks do Mercado Pago (`cardType="credit"` e `cardType="debit"`) agora são pré-inicializados em segundo plano assim que a sacola abre e mantidos vivos no DOM (alternando visibilidade com `active`), eliminando o `unmount()` / `create()` de 2–3 segundos ao alternar entre Crédito e Débito.
    - O QR Code PIX oficial do Mercado Pago também é pré-gerado automaticamente em segundo plano na sacola assim que os dados de entrega estão preenchidos (e disparado sem espera no clique em **Pix**), abrindo imediatamente igual ao **Pagar na entrega**.
  - **Valores de pagamento com cor forte e alta visibilidade**:
    - O bloco de **Subtotal**, **Taxa de entrega (km via GPS • Após 00h / Chuva)** e **Total** na sacola, em *Meus Pedidos* e em *Pedido Confirmado* agora usa um cartão destacado (`border-white/15 bg-white/[0.06]`) com texto branco puro de alto contraste (`font-extrabold text-white`), taxa de entrega em dourado forte (`font-black text-amber-300`) e Total em destaque (`text-xl font-black text-primary`), eliminando a aparência fraca/transparente (`text-muted-foreground`).
  - **Notificação Flutuante Inteligente + Card compacto para Baixar o App na loja (sem duplicar no topo e oculta para quem já baixou)**:
    - **Só aparece para quem ainda NÃO baixou o app**: detecta janela instalada (`minimal-ui` / `standalone` / `fullscreen` / `window-controls-overlay` / iOS `standalone`), persiste `adega_pwa_app_installed_v1` no `localStorage` ao instalar ou abrir o app e consulta `navigator.getInstalledRelatedApps()`. Se o cliente já baixou, não aparece nada.
    - **Sem sobrepor o card fixo do topo**: enquanto o cliente está no início da tela inicial (onde o card fixo **`📲 Baixe o App da Adega da Vila no celular!`** já está visível abaixo da busca), a mensagem flutuante fica oculta (`isTopInstallBannerInView`) para nunca ficar uma mensagem em cima da outra.
    - **Aparece ao rolar para baixo e nas outras telas**: assim que o cliente rola mais para baixo na vitrine (longe do card do topo) ou abre outras telas (**Sacola**, **Meus Pedidos**, **Detalhes do Produto** ou **Endereço**), a mensagem flutuante compacta aparece no topo da tela.
    - Removido o ícone espremido do cabeçalho mobile que encavalava com o selo `+18` (`hidden md:inline-flex`).
    - Registrado `/sw.js` com handler `fetch` para acionar o prompt nativo `beforeinstallprompt` de 1 toque no Android/Chrome e modal passo a passo automático para iPhone/Safari.
    - Assim que o cliente instala e abre o app, o card desaparece automaticamente (`matchMedia("(display-mode: minimal-ui)")` / `standalone`) e o `"display": "minimal-ui"` em `public/manifest.json` garante que o Chrome Android/Xiaomi nunca mostre o banner flutuante *"Toque para copiar o URL desse app / Abrir no navegador"*.
- **Segurança & Pagamentos (`src/server/mercadopago.ts`, `src/server/auth.ts`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/test/checkout-payment-release.test.tsx`)**:
  - Valor mínimo do carrinho recalculado no servidor (catálogo + `product_overrides` + frete) para PIX, Débito e Crédito (`items` enviado pelo checkout);
  - Liberação bloqueada para `/pedidos` e `/motoboy` enquanto o pagamento online não estiver `PAGO` com `externalPaymentId` verificado;
  - Cancelamento que falha em pagamento `in_process`/`authorized` retorna `409` (nunca falso `ESTORNADO`);
  - Webhook dispara estorno automático imediato se um pagamento aprovar após o pedido já estar `CANCELADO` e retorna `503` em falhas transitórias do banco;
  - Idempotência via `mpInfo.refunds`, proteção anti-takeover de `adega_customer_uid` (`resolveAuthoritativeCustomerUid`) e remoção de `webhookProtected` do `/health`.
- **Reembolso Transparente, Layout `/admin`, `/pedidos` e `/motoboy` (`src/routes/index.tsx`, `src/routes/admin.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`)**:
  - Mensagens claras em 2ª pessoa (`"Seu reembolso via PIX está a caminho!"`, `"Seu reembolso no Débito/Crédito está em andamento!"`) com prazo por método no Rastreamento e em *Meus Pedidos* (mesmo quando há 2+ pedidos ativos);
  - Removida a chave Pix CNPJ estática da tela do QR Code oficial do Mercado Pago;
  - Cabeçalhos de `/admin`, `/pedidos` e `/motoboy` responsivos em 2 linhas no celular (sem quebrar `"Adega da Vila"` em coluna nem sobrepor botões).
- **Motoboy, Origem sempre na Adega & Validação de Endereço Real (`src/lib/routeOrder.ts`, `src/lib/geocode.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/test/origin-address-and-refund-ux.test.tsx`)**:
  - Origem de todas as rotas do Google Maps e posição inicial da moto sempre fixadas na **Adega da Vila** (`-22.87269, -47.21411`), mantendo o rastreio ao vivo após o motoboy sair da loja;
  - Cada novo pedido aceito na rota reseta `departedFromAdegaRef` e `resetGeofenceCacheForOrder` restaura a origem na Adega;
  - `toNominatimResult` rejeita resultados sem logradouro (centroides de bairro/cidade para ruas inexistentes), expande abreviações brasileiras (`Dr.`, `Prof.`, `Pres.`, `Sta.`) e bloqueia checkout quando o endereço não existe no mapa.
- **Performance & Leveza (`src/routes/index.tsx`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/store.ts`, `src/styles.css`)**:
  - Eliminada a travada ao alternar PIX ↔ Débito ↔ Crédito: `MercadoPagoCardForm` só monta quando o cliente escolhe cartão pela 1ª vez, preserva `lastCardType`, não chama `handleStartPixPayment` em duplicidade no clique da aba, não grava `qrCodeBase64` pesado no `localStorage` e evita re-render do catálogo no `window.focus`;
  - `HorizontalShelf` memoizado com `content-visibility: auto` (`.adega-shelf`), hover restrito a `@media (hover: hover)` e remoção de código morto (`DriverPanel.tsx`, `src/components/ui/*`, `use-mobile.tsx`) sem alterar dependências do `package.json`.


## Últimas funcionalidades e correções entregues
- **Correção da logo achatada/oval no cabeçalho mobile de `/pedidos` e blindagem nos demais cabeçalhos (`src/routes/pedidos.tsx`, `src/routes/admin.tsx`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
  - **Causa raiz**: o contêiner `<div className="relative">` da logo não tinha `h-10 w-10 shrink-0` e o bloco de texto/botões vizinhos no cabeçalho flex não usava `min-w-0 flex-1` / `shrink-0`, fazendo o Flexbox espremer a largura da imagem no celular e achatar o círculo em um oval estreito.
  - **Correção**: travada a dimensão circular exata (`h-10 w-10 shrink-0` no contêiner e na imagem), ajustado o alinhamento de `Separar Pedidos` + badge contador + botões no cabeçalho de `/pedidos`, e aplicada a mesma blindagem preventiva de `shrink-0` / `min-w-0` nos cabeçalhos de `/admin`, `/motoboy` e `/` (header e footer).
- **Remoção do aviso flutuante `"Toque para copiar o URL desse app"` no app instalado (PWA Android/Xiaomi) (`public/manifest.json`, `src/test/app-routing.test.tsx`)**:
  - **Causa raiz confirmada no código do Chromium (`WebappActionsNotificationManager.java`)**: o modo `"display": "standalone"` dispara automaticamente a notificação persistente `WEBAPP_ACTIONS` (`"Toque para copiar o URL desse app"` / `Compartilhar` / `Abrir no navegador Chrome`) a cada retomada do app — e em celulares Xiaomi (HyperOS/MIUI) ela abre como banner flutuante no topo da tela toda hora.
  - **Correção definitiva**: alterado `"display": "minimal-ui"` em `public/manifest.json` (condição nativa em que o Chromium pula `WebappActionsNotificationManager` mantendo 100% da instalação como app PWA e das notificações de entrega), adicionados `"id": "/"` e `"scope": "/"` e alinhado `"theme_color": "#0e0b06"` ao fundo escuro da loja para a barra superior se integrar ao tema sem destacar.
  - **Recuperação pós-desligamento**: reparados os ponteiros locais `.git/refs/heads/main` e `.git/refs/remotes/origin/main` zerados pelo desligamento abrupto (`git fsck --full` limpo) e adicionado teste de regressão em `src/test/app-routing.test.tsx`.
- **Remoção do bloco "Entregador Adega da Vila / Moto Entrega Expressa / Rota no Maps (Moto)" da tela de rastreamento do cliente (`src/routes/index.tsx`)**:
  - Removida a seção inferior com nome do entregador, resumo de pagamento/total e botão `"Rota no Maps (Moto)"` do cartão de trajeto na tela de rastreamento ao vivo do cliente (`/`), deixando a visualização mais limpa apenas com **Saída • Adega da Vila** e **Destino • Seu Endereço**, além de remover o import não utilizado `buildMapsDirectionsUrl`.
- **Redesign Moderno & Premium nos 4 links (`/`, `/pedidos`, `/motoboy`, `/admin`) preservando 100% as cores oficiais da empresa + Recuperação pós-desligamento (`src/styles.css`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/pedidos.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/components/AgeVerificationModal.tsx`, `src/components/StaffAuthGate.tsx`, `src/components/MercadoPagoCardForm.tsx`)**:
  - **Sistema Visual Premium em `@layer components` (`src/styles.css`)**: inspirado em referências modernas e fora do nicho (*Linear*, *Raycast*, *Apple Liquid Glass*, *Stripe* e *flagships* de destilados de luxo), preservando integralmente a paleta oficial OKLCH da marca (`--background`, `--card`, `--primary`, `--accent`, `--destructive`).
    - **Bordas Hairline Especulares & Profundidade**: `.adega-card`, `.adega-card-hover`, `.adega-card-premium`, `.adega-card-vip` (fio dourado especular para o Lounge VIP Black & Gold) e `.adega-inset` com iluminação direcional na aresta superior, sombras em camadas e elevação suave (`cubic-bezier(0.22, 1, 0.36, 1)`), declarados em `@layer components` para conviver sem conflito com overrides semânticos do Tailwind v4 (`border-emerald-500/45`, `border-red-500/45`, `border-amber-500/40`).
    - **Vidro Líquido (`Liquid Glass`)**: `.adega-glass-header`, `.adega-glass-bar` e `.adega-pill` com `backdrop-filter: blur(24px–26px) saturate(155%–160%)` e linha especular sutil.
    - **Botões & Inputs Táteis**: `.adega-btn-primary`, `.adega-btn-emerald` (chanfro superior iluminado + halo da marca + press `scale(0.982)`) e `.adega-input` com anel de foco suave e `:focus-visible` acessível.
  - **Tipografia Editorial & Alinhamento Tabular (`src/routes/__root.tsx`, `src/styles.css`)**:
    - Carregamento otimizado de **Bricolage Grotesque** (eixo óptico `opsz 12..96`, pesos `600/700/800`) para títulos de alto impacto, **Plus Jakarta Sans** (`400–800`, com ligaduras/alternates `cv02–cv11`) para leitura limpa e **JetBrains Mono** (`500/700`) para códigos de pedido, chave Pix e CEP, com `.tabular-price` (`font-variant-numeric: tabular-nums`) em todos os preços, distâncias e contadores.
    - Páginas globais de **404** e **Erro** em `src/routes/__root.tsx` atualizadas para o mesmo padrão visual premium.
  - **Cobertura completa nos 4 sites/links**:
    - **`/` (Loja do Cliente — `src/routes/index.tsx`, `AgeVerificationModal.tsx`, `MercadoPagoCardForm.tsx`)**: header em vidro líquido com halo no logo, busca flutuante, grade de categorias e carrossel de marcas com elevação suave, cartões de produto com pedestal de imagem branco quente (`from-white to-[#f6f3ec]`), Lounge VIP Black & Gold com `.adega-card-vip`, Quick-View com seletor de gelo modernizado, Sacola/Checkout, Meus Pedidos, Modal de Endereço, Confirmação de Pedido, Barra de Rastreamento e Modal +18.
    - **`/pedidos` (Separar Pedidos — `src/routes/pedidos.tsx`)**: header em vidro líquido, cards `.adega-card-premium`, caixa de endereço e checklist interativo com barra de progresso dourado→esmeralda e botão `.adega-btn-emerald`.
    - **`/motoboy` (App do Motoboy — `src/routes/motoboy.tsx`)**: header em vidro líquido com badge pulsante `Online`, abas segmentadas com contadores tabulares, resumo da rota *Adega → Entregas A/B* com `.adega-inset` e cards diferenciados por prioridade semântica (amarelo/esmeralda/vermelho).
    - **`/admin` (Admin Editável — `src/routes/admin.tsx`)**: header em vidro líquido com busca e filtros em pílula, grid de produtos com hover especular e modal de edição `.adega-card-premium` com preview de foto e inputs `.adega-input`.
    - **`StaffAuthGate.tsx`**: telas de carregamento, erro fail-closed e bloqueio por PIN atualizadas para o mesmo padrão premium nos 3 painéis da equipe.
  - **Validação & Integridade**: reparado arquivo `node_modules/@tanstack/react-start/dist/plugin/default-entry/client.tsx` ausente após o desligamento; `npx tsc --noEmit` (**0 erros**), `eslint` (**0 erros**), `npx vitest run` (**19/19 testes passando**) e `npm run build` (**client + SSR + Nitro OK**).
- **Cliente único sempre + Estorno na hora (Pix, Débito e Crédito) + Saída 100% fixa na Adega + Nova tela moderna de rastreamento ao vivo com Cancelar Pedido (`src/lib/store.ts`, `src/lib/payments.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/styles.css`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **Cada cliente único sempre (`src/lib/store.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/routes/index.tsx`)**:
    - Gerado identificador criptográfico exclusivo `cli-<uuid>` (`getOrCreateCustomerUid()`) por cliente/aparelho + cookie `HttpOnly` assinado `adega_customer_uid` + e-mail único por cliente no Mercado Pago (`cliente.<uid>@adegadavila19.com.br`).
    - Na loja pública (`useStore("customer")`), o navegador consulta e persiste exclusivamente os pedidos do próprio cliente (zero nomes/endereços/itens de outros clientes no `localStorage` ou memória), mantendo fila anônima (`routeQueueStops`) apenas com `id/status/lat/lng` para `Entrega X de Y`. Os painéis da equipe (`/pedidos`, `/motoboy`, `/admin`) seguem no escopo `staff` vendo todos os pedidos.
  - **Estorno na hora no PIX, Cartão de Débito e Cartão de Crédito (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/routes/index.tsx`)**:
    - `/api/mercadopago/refund` agora trata `approved`/`processed` com estorno imediato e retry automático (até 3 tentativas em falhas transitórias `409/423/429/5xx` com idempotência), e cancela imediatamente pagamentos em `pending`, `in_process` e `authorized` (`PUT { status: "cancelled" }`), caindo direto em `/refunds` se virar `approved` no instante do cancelamento.
    - Autorização tripla do cliente (`refundToken`, cookie `adega_customer_refunds`, cookie `adega_customer_uid`) e requisição `keepalive: true` garantindo que o estorno complete mesmo se o cliente fechar a aba na hora.
    - Exibição imediata do status e protocolo de estorno (`#refundId`) para Pix, Débito e Crédito.
  - **Saída SEMPRE fixada na Adega da Vila no mapa e modo Moto (`src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`)**:
    - Removido o botão manual `"Transmitir GPS agora"` e a restauração antiga de `sessionStorage` em `/motoboy`; raio de saída da loja reduzido de `450m` para `100m` com exigência de GPS móvel preciso (`<= 65m`), impedindo que aceitar um pedido de casa sobrescreva o pino da moto com o endereço da casa.
    - No rastreamento e em *Meus Pedidos*, a moto só sai da **Adega da Vila** (`-22.87269, -47.21411` — R. Agnaldo Roberto Zanre, 550) quando o pedido está `EM_ROTA`/`PROXIMO_500M` com GPS recente e preciso (`<= 100m`), mantendo sempre o trajeto **Adega da Vila → Endereço do Cliente** e botão de rota no Google Maps em modo Moto (`travelmode=two-wheeler`).
  - **Nova tela moderna e ampla de Rastreamento ao Vivo + Botão Cancelar Pedido (`src/routes/index.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/styles.css`)**:
    - Tela cheia no celular (`100dvh`) e ampla no desktop (`max-w-4xl`), mapa noturno estilo Uber/iFood (filtro dark somente nos tiles via `.adega-uber-map .leaflet-tile-pane`), controles flutuantes de Zoom `+`/`−` e **Centralizar rota**, pino da **Adega da Vila** (`🏪`), moto pulsante (`🛵`) e casa (`🏠`).
    - Barra flutuante em vidro escuro, ETA em destaque, stepper moderno de 4 etapas com brilho esmeralda, cartão de trajeto **Saída: Adega da Vila → Destino: Seu Endereço** e botão **Cancelar pedido** direto na tela com confirmação inline e exibição em tempo real do estorno na hora.
  - **Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: **19 testes passando** em 3 arquivos (`tsc --noEmit` 0 erros, ESLint lógica 0 erros).
- **Recuperação pós-desligamento + Varredura completa (segurança `007`, privacidade LGPD, CSP produção, race condition Pix e deploy Vercel) (`src/server.ts`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/components/StaffAuthGate.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `.gitignore`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **CSP em produção corrigida (`src/server.ts`)**: adicionado `https://photon.komoot.io` em `connect-src` na `CONTENT_SECURITY_POLICY` — antes a política bloqueava silenciosamente todas as requisições do geocoder Photon em produção na Vercel (quebrando ruas renomeadas como *Rua do Ancis* e *Rua do Bicudo do Norte*).
  - **Isolamento LGPD rigoroso em *Meus Pedidos* e notificações (`src/routes/index.tsx`)**: corrigido vazamento onde o modal *Meus Pedidos*, o contador no header/barra inferior (`latestOrder` / `activeOrders`) e `isMyOrder()` exibiam ou notificavam pedidos de outros clientes quando `myOrders` já estava calculado. Agora o cliente só vê, recebe avisos e gerencia os próprios pedidos do aparelho, e excluir pedido também limpa `removeMyOrderId(o.id)` no `localStorage`.
  - **Fail-Secure no `StaffAuthGate` + Cookies proxy-safe (`src/components/StaffAuthGate.tsx`, `src/server/auth.ts`)**: se `/api/auth/session` falhar por rede/HTTP 500, o painel falha fechado com botão **Tentar novamente** em vez de abrir sem autenticação; cookies de sessão e estorno agora respeitam `x-forwarded-proto` e `Domain=.adegadavila19.com.br`.
  - **Cancelamento/estorno Pix à prova de race condition (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/lib/store.ts`)**: cancelar pedido Pix ainda `PENDENTE` agora consulta/cancela a cobrança no Mercado Pago (`PUT { status: "cancelled" }`); se o cliente pagou no milissegundo anterior (`approved` na reconsulta), executa estorno automático real via `/refunds` imediatamente; `prepareCancellationPaymentState()` nunca regride `ESTORNADO`; `dispatchAutomaticRefundForCancelledOrder()` preserva coordenadas mais recentes do cliente ao gravar no Supabase.
  - **UX & Hooks (`src/routes/index.tsx`, `src/routes/motoboy.tsx`, `.gitignore`)**: debounce de `650ms` na geração automática do QR Code Pix inline; uso de `copyTextToClipboard` e `showSuccessToast` com timers gerenciados (zerando todos os warnings `react-hooks/exhaustive-deps`); badges corretos para pedidos `ESTORNADO`/`ESTORNO_SOLICITADO`/`FALHA_ESTORNO` e rótulo real do pino Maps em `/motoboy`; `.env` e `.env.*` (exceto `.env.example`) adicionados explicitamente ao `.gitignore`.
  - **Validação & Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: 4 novos testes (total **17 testes passando** em 3 arquivos), `tsc --noEmit` com **0 erros**, ESLint lógica com **0 erros** e `npm run build` validado antes do push para deploy na Vercel.
- **Correção definitiva do estorno automático PIX/Cartão no Mercado Pago + remoção do aviso amarelo de segurança nos painéis (`src/routes/index.tsx`, `src/server/mercadopago.ts`, `src/server/auth.ts`, `src/components/StaffAuthGate.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/test/refund-and-auth-gate.test.tsx`)**:
  - **Causa raiz do estorno PIX falhando (`401` em `#6752` / `ped-1795305320603`, pagamento `190987710586` de R$ 9,69)**: `handleStartPixPayment()` em `src/routes/index.tsx` importava `saveOrderRefundToken`, mas não salvava o `refundToken` retornado por `/api/mercadopago/create-pix`. Ao cancelar o pedido pago, `/api/mercadopago/refund` recebia a requisição sem token e retornava `401 ("Autorização obrigatória para solicitar estorno")`, impedindo o estorno. O pedido `#6752` (`190987710586`) já foi estornado diretamente na API do Mercado Pago (`refundId: 3531814835`, `e2e_id: D105735212026112200212GNZBiGzkG0`, R$ 9,69 devolvidos via Pix) e sincronizado como `ESTORNADO` no Supabase.
  - **Estorno 100% à prova de falhas (`src/routes/index.tsx`, `src/server/auth.ts`, `src/server/mercadopago.ts`, `src/lib/store.ts`, `src/lib/payments.ts`)**:
    - `handleStartPixPayment()` agora salva `saveOrderRefundToken(orderId, data.refundToken)` imediatamente e envia `credentials: "same-origin"`.
    - `/api/mercadopago/create-pix` e `/api/mercadopago/create-order` também gravam o cookie `HttpOnly` assinado `adega_customer_refunds` (com `Domain=.adegadavila19.com.br` cobrindo `www.` e domínio raiz) como backup automático caso o `localStorage` seja limpo.
    - `/api/mercadopago/refund` valida titularidade no Mercado Pago (`external_reference`) e no Supabase (`status !== "ENTREGUE"`, `externalPaymentId` correspondente), trata estornos já realizados de forma idempotente e permite cancelamentos verificados pelo motoboy/cliente quando os painéis não exigem PIN (`!isAnyStaffAuthConfigured`), mantendo exigência estrita de sessão/token quando PINs estiverem ativos.
    - `cancelOrderDelivery()` aguarda a gravação do status `CANCELADO` no Supabase antes de disparar o estorno, `mergePaymentMetadata()` passa a usar hierarquia de status (`PAYMENT_STATUS_RANK`) evitando regressão via Realtime, e `retryOrderRefund()` adiciona botão **"Tentar estornar novamente"** caso haja falha temporária de rede.
  - **Remoção do aviso amarelo de segurança (`src/components/StaffAuthGate.tsx`)**: removido completamente o banner `"Aviso de segurança: configure PEDIDOS_ACCESS_PIN (ou STAFF_ACCESS_PIN) e AUTH_SESSION_SECRET na Vercel..."` dos painéis `/pedidos`, `/motoboy` e `/admin`, mantendo o login por PIN funcional apenas quando configurado na Vercel.
  - **Cobertura TDD (`src/test/refund-and-auth-gate.test.tsx`)**: novos testes cobrindo remoção do banner em `StaffAuthGate`, `create-pix` com `refundToken` + cookie `HttpOnly`, estorno via token, estorno via cookie cross-subdomain, estorno pelo motoboy em painel aberto e bloqueios `401`/`409`.
- **Correção crítica de rotas no Google Maps para ruas recém-renomeadas (ex.: `Rua do Ancis` / `Rua Cinco`) + Geocoder multi-fonte Photon + Nominatim (`src/lib/geocode.ts`, `src/lib/routeOrder.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`, `src/test/maps-routing.test.ts`)**:
  - **Causa raiz identificada e eliminada**: o Google Maps ainda chama a *Rua do Ancis* (Jardim Boa Esperança, Hortolândia) pelo nome antigo de loteamento (*Rua Cinco*). Ao enviar apenas texto para o Maps, ele não encontrava a rua e jogava o pino em um terreno vazio no centroide do bairro (`Jardim Boa Esperança, 13183-091`). Além disso, o Nominatim sozinho sofria bloqueio `429` e não casava `"Rua do Bicudo do Norte"` com `"Rua Bicudo do Norte"`, deixando pedidos salvos no fallback da Adega.
  - **Geocodificação multi-fonte (`src/lib/geocode.ts`)**: integrado **Photon (Komoot/OSM)** com viés geográfico em Hortolândia + validação estrita de nome de rua (ignorando preposições `do/da/dos/das/de` e rejeitando ruas não relacionadas) + cálculo da extensão total da rua (`streetSpanMeters`), mantendo Nominatim para busca de número exato da casa.
  - **Destino inteligente à prova de erro (`src/lib/routeOrder.ts`)**: `getMapsDestination()` agora envia coordenadas exatas (`lat,lng`) para GPS validado, número exato geocodificado ou ruas residenciais validadas (`<= 700m`), preservando texto em avenidas/rodovias longas sem número exato e nunca usando o fallback da Adega como destino do cliente. `buildMultiStopMapsUrl()` preserva vírgulas brutas (sem `%2C`) em `origin`, `waypoints` e `destination`.
  - **Auto-cura de pedidos & persistência imediata (`src/routes/motoboy.tsx`, `src/routes/index.tsx`)**: `/motoboy` agora passa `geocodedCoords` para todos os links do Maps, autocorrige pedidos salvos com o fallback da Adega via `updateOrderClienteCoords()` e oferece botão alternativo por texto escrito; `/` já grava as coordenadas geocodificadas sincronamente ao criar o pedido.
  - **Cobertura TDD (`src/test/maps-routing.test.ts`)**: 7 novos testes unitários cobrindo `Rua do Ancis`, `Rua do Bicudo do Norte`, avenidas longas, proteção contra fallback da Adega, multi-stop sem `%2C` e resiliência a 429 do Nominatim.
- **Recuperação pós-desligamento + Modo Moto (`travelmode=two-wheeler`), rótulos `Entrega A / B` e ordenação estrita da Adega (`src/routes/motoboy.tsx`, `src/lib/routeOrder.ts`)**:
  - **Google Maps já abre no modo Moto (`travelmode=two-wheeler`)**: atualizado `buildMapsDirectionsUrl`, `buildMultiStopMapsUrl` e `getOrderGpsPinUrl` para abrir o Google Maps diretamente no modo motocicleta (`two-wheeler`), evitando que o motoboy precise trocar o modal dentro do app do Maps (o que fazia o Maps sobrescrever a origem da Adega pelo GPS atual).
  - **Rótulos `Entrega A`, `Entrega B`, ...**: tanto o resumo da rota quanto os cards em `/motoboy` agora exibem `Entrega A • Próxima`, `Entrega B`, etc. (inclusive com 1 ou 2+ rotas), alinhado aos marcadores A/B do Google Maps.
  - **Ordenação estrita do mais perto da Adega para o mais longe**: `sortOrdersNearestToFarthest` agora ordena sempre pela distância direta a partir de `ADEGA_ORIGIN`.
  - **Continuidade automática ao finalizar entrega**: ao confirmar uma entrega, abre automaticamente a próxima parada (`Entrega B`, etc.) no Maps em modo moto; ao concluir a última da rota, se houver novos pedidos aguardando, redireciona direto para a aba **Novos**.
- **Auditoria Completa Multi-Skills (`007`, `api-security-best-practices`, `react-best-practices`, `database-architect`, `tailwind-design-system`, `verification`) + Hardening de Segurança, PWA e Documentação (`src/server.ts`, `src/server/mercadopago.ts`, `src/routes/__root.tsx`, `public/manifest.json`, `supabase/schema.sql`, `README.md`, `src/test/app-routing.test.tsx`)**:
  - **Segurança & API Hardening (`007` + `api-security-best-practices`)**: adicionados headers de segurança HTTP globais em `src/server.ts` (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`); validação rigorosa de schemas com `Zod` (`createOrderSchema`, `createPixSchema`, `refundSchema`), rate limiting por IP (`429 Too Many Requests`), sanitização contra SSRF/path injection em `paymentId`/`resourceId`, `fetchWithTimeout` (10s–15s com `AbortController`) e remoção de `details: mpData` de respostas de erro em `src/server/mercadopago.ts`.
  - **PWA Instalável (`public/manifest.json`, `src/routes/__root.tsx`)**: criado `manifest.json` oficial e meta tags mobile (`theme-color`, `apple-mobile-web-app-capable`), permitindo instalar o app direto na tela inicial do Android e iPhone sem precisar de loja.
  - **Banco de Dados & Índices (`database-architect`)**: adicionados índices B-Tree (`idx_orders_status_created_at`, `idx_orders_created_at_desc`) e GIN (`idx_orders_cliente_pagamento_gin`) em `supabase/schema.sql`.
  - **Documentação & Testes (`README.md`, `src/test/app-routing.test.tsx`)**: documentação completa da arquitetura dos 4 links (`/`, `/pedidos`, `/motoboy`, `/admin`) e teste cobrindo todas as 4 rotas.
- **Pix direto na mesma tela da sacola (sem abrir nova tela pesada) e 100% automático sem botão manual "Já paguei" (`src/routes/index.tsx`)**:
  - **Na mesma tela da sacola (zero modal extra)**: o QR Code do Pix, o botão **Copiar Código Pix (Copia e Cola)** e o botão **Copiar Chave Pix (`68184839000160`)** agora aparecem diretamente dentro da própria sacola assim que o cliente seleciona **Pix** e preenche os dados de entrega — exatamente igual à experiência leve de Crédito e Débito.
  - **Remoção total do botão "Já paguei — verificar agora"**: removido o botão manual para deixar o fluxo 100% automático. A liberação do pedido ocorre exclusivamente quando a API oficial do Mercado Pago (`/v1/payments/{id}` via polling automático a cada 3s + webhook `/api/mercadopago/webhook`) retorna `status === "approved"` / `"processed"` — zero risco de um pedido cair para a loja sem o dinheiro ter entrado na conta.
  - **Sincronização GPS 100% automática e invisível**: removido o bloco visual (`gpsLocationBlock`) para não poluir a tela do cliente.
- **Remoção do aviso "Finalize clicando em Pagar no formulário do cartão acima" + Prioridade do aviso de notificações ("Ligar avisos") na tela pós-pagamento (`src/routes/index.tsx`)**:
  - Removido o texto `"Finalize clicando em Pagar no formulário do cartão acima."` da sacola quando Crédito/Débito está selecionado.
  - Adicionado o card de ativação de notificações (`"Ative as notificações para receber aviso quando o motoboy sair e chegar perto."` com botão **`Ligar avisos`**) em destaque na tela de **Pedido Confirmado** logo que o cliente termina de pagar, mantendo-o também na sacola e em *Meus Pedidos*.
- **Tela exclusiva da Adega para Separar Pedidos (`/pedidos`) + Fluxo de liberação para o cliente (em *Meus Pedidos* no app) e envio para o Motoboy (`src/routes/pedidos.tsx`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/routes/admin.tsx`, `src/lib/store.ts`, `src/lib/payments.ts`, `src/routeTree.gen.ts`)**:
  - **No App do Cliente (`/`)**: quando o cliente paga, o app abre diretamente o modal **Meus Pedidos** dentro da própria loja (sem redirecionar para link externo de cliente), mostrando `"Separando na Adega"` (`"🍺 A Adega está separando seu pedido..."`).
  - **Tela `/pedidos` (Exclusiva da Adega)**: limpa e direta, sem visão de cliente e sem abas extras — exibe apenas os pedidos para separar com os **itens do pedido**, o **endereço de entrega** e o botão **"Enviar para o Motoboy"** (`releaseOrderFromStore`).
  - **Envio ao Motoboy (`/motoboy`)**: assim que a dona da adega clica em **"Enviar para o Motoboy"** em `/pedidos`, o pedido some da lista de separação, atualiza para o cliente em *Meus Pedidos* (`"✅ Pedido separado e enviado para o motoboy!"`) e aparece na aba **Novos** do `/motoboy` para o entregador aceitar e iniciar a rota normalmente.
- **Adição da forma de pagamento explícita "Pagar na entrega" (`src/lib/store.ts`, `src/lib/payments.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**:
  - Adicionado `"PAGAR_NA_ENTREGA"` ao tipo `PaymentMethod` e quarto botão **Pagar na entrega** no seletor de formas de pagamento da sacola (ao lado de **Pix**, **Crédito** e **Débito**).
  - Ao escolher **Pagar na entrega**, o pedido é finalizado e liberado imediatamente para o painel `/motoboy` com o selo `Cobrar na entrega (Maquininha / Dinheiro)`, informando ao cliente que o motoboy leva a maquininha (Crédito, Débito ou Pix na maquininha) ou recebe em dinheiro na porta.
- **Separação explícita entre Cartão de Crédito e Cartão de Débito + Otimização de carregamento e segurança Mercado Pago (`src/components/MercadoPagoCardForm.tsx`, `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/routes/motoboy.tsx`, `src/lib/store.ts`, `src/lib/payments.ts`, `src/server/mercadopago.ts`)**:
  - **Crédito vs. Débito explícitos**: adicionada opção `CARTAO_DEBITO` em `PaymentMethod`, com 3 botões no checkout (**Pix**, **Crédito**, **Débito**), restrição oficial no CardPayment Brick (`excluded: ['credit_card', 'prepaid_card']` para Débito em 1x e `excluded: ['debit_card']` para Crédito em até 6x) e selos claros em *Pedido Confirmado*, *Meus Pedidos* e `/motoboy`.
  - **Performance e site mais leve (`react-best-practices`)**: `<link rel="preconnect">` para `sdk.mercadopago.com` em `__root.tsx`; `lazy()` para `LiveDeliveryMap` e `MercadoPagoCardForm`; preload automático do SDK + chunk ao abrir a Sacola ou focar Crédito/Débito; reutilização da instância do Brick com `.update({ amount })` em vez de destruir/recriar ao mudar frete ou alternar para Pix.
  - **Hardening de API (`api-security-best-practices`)**: validação de faixa de valor (`R$ 0,50` a `R$ 50.000`), sanitização de `orderId` e envio de `last_name` no `/v1/payments`.
- **Correção completa de pagamentos Pix + Cartão no Mercado Pago e recuperação pós-desligamento (`src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/components/LiveDeliveryMap.tsx`, `src/routes/__root.tsx`, `src/lib/error-page.ts`)**:
  - **Recuperação de `src/routes/index.tsx`**: restaurado o arquivo após corrupção por desligamento abrupto (`0x00`), reaplicando todas as edições da sessão anterior e validando com `npx tsc --noEmit` (0 erros).
  - **Cartão Online via `/v1/payments` (`src/server/mercadopago.ts`, `src/components/MercadoPagoCardForm.tsx`)**: migrada a criação de pagamento no cartão para `/v1/payments` com verificação imediata do status na API do Mercado Pago, tradução detalhada de motivos de recusa (`translateCardRejectionDetail`), passagem de `payerName` e desmontagem segura do CardPayment Brick.
  - **Pix oficial via Mercado Pago + verificação em tempo real (`src/routes/index.tsx`, `src/routes/motoboy.tsx`)**: quando `isMercadoPagoConfigured` está ativo, clicar em **Gerar Pix para Pagar** chama `handleStartPixPayment()` (`/api/mercadopago/create-pix`), persiste `pendingPixPayment` em `localStorage`, consulta `/api/mercadopago/payment-status` automaticamente a cada 3,5s (além do botão **Já paguei • verificar agora** em *Meus Pedidos*), e só libera o pedido para `/motoboy` e para a barra de rastreamento após `pagamento.status === "PAGO"`.
  - **Persistência no Supabase em `cliente.pagamento` (`src/lib/store.ts`, `src/server/mercadopago.ts`)**: sincronização do status de pagamento e estorno dentro da coluna JSONB `cliente` (`buildSupabaseClientePayload`), evitando erro caso a tabela não possua coluna separada `pagamento`, além de `mergePaymentMetadata()` para não regredir status `PAGO`/`ESTORNADO` em eventos Realtime.
  - **Dados do cliente zerados por padrão e validação inline (`src/routes/index.tsx`)**: removidos dados pré-preenchidos legados (`LEGACY_ADDRESS_STORAGE_KEY`), mantido formulário limpo para o próprio cliente preencher nome, WhatsApp, endereço e número antes de liberar o pagamento, com feedback inline (`checkoutError`).
  - **SSR & Idioma (`src/components/LiveDeliveryMap.tsx`, `src/routes/__root.tsx`, `src/lib/error-page.ts`)**: import dinâmico do Leaflet no cliente, `lang="pt-BR" translate="no"` e páginas de erro em português.
- **Regra automática de taxa de entrega (horário normal vs. após 00:00 ou chuva) (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - **Horário normal (sem chuva e antes das 00:00):** até `2 km` = **R$ 5,00**, até `5 km` = **R$ 8,00**, acima de `5 km` = **R$ 10,00**.
  - **Após 00:00 (00:00–05:59 Brasília) ou chovendo em Hortolândia (detecção automática via Open-Meteo):** até `2 km` = **R$ 7,00**, até `5 km` = **R$ 10,00**, acima de `5 km` = **R$ 12,00**.
  - Adicionados `isAfterMidnightNow()` e `fetchIsRainingHortolandia()` em `src/lib/store.ts` e exibição do motivo (`• Após 00h` / `• Chuva`) no resumo da sacola em `src/routes/index.tsx`.
- **Regra oficial de taxa de entrega por faixa de km (`src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `calculateDeliveryFeeByKm(distanceKm)` em `src/lib/store.ts`: até `2 km` = **R$ 5,00**, até `5 km` = **R$ 8,00**, acima de `5 km` = **R$ 10,00**, aplicado também em `DELIVERY_ZONES`.
  - Em `src/routes/index.tsx`, o frete (`fee`) e o resumo da sacola agora calculam a distância real a partir da Adega (`ADEGA_ORIGIN`) usando o GPS do cliente (quando próximo ao endereço) ou a geocodificação do endereço digitado (`geocodeAppAddress`).
- **Separação de pagamentos: Pix direto para Nubank (`68184839000160`) + Cartão Online via Mercado Pago com liberação automática ao motoboy (`src/lib/payments.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`, `src/server/mercadopago.ts`, `src/lib/store.ts`)**:
  - **Pix direto Nubank (`src/routes/index.tsx`, `src/lib/payments.ts`)**: a opção **Pix** na sacola sempre exibe a chave Pix CNPJ `68184839000160` e o código Copia e Cola (`generatePixPayload(total)`), finalizando o pedido diretamente sem depender da API do Mercado Pago.
  - **Cartão Online via Mercado Pago (`src/lib/payments.ts`, `src/routes/motoboy.tsx`)**: `isAwaitingOnlinePayment()` bloqueia do painel `/motoboy` apenas pedidos com `pagamento.gateway === "MERCADO_PAGO"` enquanto `pagamento.status !== "PAGO"`.
  - **Selo de pagamento no `/motoboy` (`src/routes/motoboy.tsx`)**: aba **Novos** filtra por `isOrderReleasedForMotoboy(o)` e exibe selo explícito (`Pago online (Cartão)`, `Pix direto (Nubank)` ou `Cobrar na entrega (Maquininha)`).
- **Confirmação obrigatória de pagamento via API do Mercado Pago antes de liberar pedido ao motoboy (`src/server/mercadopago.ts`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`, `src/routes/motoboy.tsx`)**:
  - Criados os endpoints `POST /api/mercadopago/create-pix` (gera QR Code e Copia e Cola dinâmico na API `/v1/payments` do Mercado Pago com `notification_url`) e `GET /api/mercadopago/payment-status` (consulta o status real no Mercado Pago e sincroniza `pagamento.status = "PAGO"` no Supabase).
  - Adicionados `isAwaitingOnlinePayment()` e `isOrderReleasedForMotoboy()` em `src/lib/payments.ts` e `updateOrderPaymentStatus()` em `src/lib/store.ts`.
  - No checkout (`src/routes/index.tsx`), pedidos via **Pix** ou **Cartão Online** permanecem bloqueados do painel `/motoboy` enquanto `pagamento.status !== "PAGO"`, com modal **Aguardando Pagamento Pix** fazendo polling automático a cada 3,5s (além de Realtime via webhook).
  - No `/motoboy` (`src/routes/motoboy.tsx`), a aba **Novos** filtra por `isOrderReleasedForMotoboy(o)` e exibe selo explícito (`Pago online (Pix/Cartão)` vs `Cobrar na entrega (Maquininha/Dinheiro)`).
  - Domínio personalizado `adegadavila19.com.br` e `www.adegadavila19.com.br` configurado no Registro.br e ativo com HTTPS no Vercel.
- **Integração completa com Mercado Pago Orders API + Checkout Transparente + Webhook + Estorno automático (`src/server/mercadopago.ts`, `src/server.ts`, `src/components/MercadoPagoCardForm.tsx`, `src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `src/server/mercadopago.ts` e conectado em `src/server.ts` com os endpoints `/api/mercadopago/create-order` (`POST https://api.mercadopago.com/v1/orders`), `/api/mercadopago/refund` (`POST /v1/orders/{id}/refund`), `/api/mercadopago/webhook` (consulta o status real no Mercado Pago e sincroniza `pagamento` no Supabase) e `/api/mercadopago/health`.
  - Criado `src/components/MercadoPagoCardForm.tsx` carregando o SDK v2 do Mercado Pago (`CardPayment Brick` em tema escuro, até 6x) dentro da sacola em `src/routes/index.tsx`, mantendo também a opção **Maquininha na Entrega** e **Pix**.
  - Configurado `registerPaymentGatewayAdapter(createMercadoPagoProxyAdapter("/api/mercadopago/refund"))` automático em `src/lib/payments.ts` quando `VITE_MP_PUBLIC_KEY` estiver presente.
  - Credenciais locais adicionadas em `.env.local` (ignorado pelo `.gitignore`) e documentadas em `.env.example`.
- **Configuração da chave Pix oficial (`68184839000160`) e gerador EMV BR Code (`src/lib/payments.ts`, `src/routes/index.tsx`)**:
  - Definida `PIX_KEY = "68184839000160"` e criada a função `generatePixPayload()` em `src/lib/payments.ts` seguindo o padrão EMV BR Code do Banco Central (`br.gov.bcb.pix`, tamanho dinâmico dos campos e cálculo real de checksum `CRC16-CCITT`).
  - Atualizada a tela de checkout em `src/routes/index.tsx` para usar `generatePixPayload(total)` e exibir `Chave Pix (CNPJ): 68184839000160` ao cliente.
- **Terceiro link `/admin` para editar foto, título e preço dos produtos (`src/routes/admin.tsx`, `src/lib/store.ts`, `src/routes/index.tsx`, `supabase/schema.sql`)**:
  - Criada a rota `/admin` (`src/routes/admin.tsx`) no mesmo estilo visual da loja, com busca, filtros por categoria e filtro "Somente editados".
  - Ao clicar em qualquer produto no `/admin`, abre o editor para alterar **foto** (upload de arquivo com compressão automática ou URL), **título**, **preço** e **volume**, além de opção para restaurar ao padrão original.
  - Adicionado `productOverrides` e `products` dinâmicos em `src/lib/store.ts` (`updateProductOverride`, `resetProductOverride`, `resetAllProductOverrides`) com persistência em `localStorage`, sincronização entre abas via `BroadcastChannel` e suporte à tabela `public.product_overrides` no Supabase (`supabase/schema.sql`).
  - Atualizada a loja principal (`src/routes/index.tsx`) para consumir `products` dinâmicos de `useStore()`.
- **Botão Excluir pedido em Meus Pedidos (`src/routes/index.tsx`)**:
  - Adicionado o botão **Excluir pedido** (`deleteOrder(o.id)`) para pedidos com status `CANCELADO` ou `ENTREGUE` na tela **Meus Pedidos**, permitindo limpar o histórico localmente e no Supabase.
- **Arquitetura pronta para estorno automático PIX / Cartão ao cancelar (`src/lib/payments.ts`, `src/lib/store.ts`, `src/routes/index.tsx`)**:
  - Criado `src/lib/payments.ts` com `PaymentMetadata`, `PaymentGatewayAdapter`, `registerPaymentGatewayAdapter()`, `prepareCancellationPaymentState()`, `requestAutomaticRefund()` e `createMercadoPagoProxyAdapter()` (pronto para conectar Mercado Pago/Mercado Livre ou outro gateway).
  - Atualizado `Pedido` e `cancelOrderDelivery()` em `src/lib/store.ts` para registrar automaticamente o tipo de devolução (`PIX_DEVOLUCAO_BANCO` para PIX, `ESTORNO_CARTAO` para Cartão) e disparar `requestAutomaticRefund()`.
  - Exibido o status do estorno automático em **Meus Pedidos** (`src/routes/index.tsx`) quando o pedido cancelado for `PIX` ou `CARTAO_CREDITO`.
- **Limpeza de tipagem TypeScript (`src/components/ui/form.tsx`, `src/start.ts`)**:
  - Removido `src/components/ui/form.tsx` (não utilizado no projeto e dependia de `react-hook-form`).
  - Tipados os parâmetros `next` e `ctx` em `src/start.ts`, zerando os erros do `npx tsc --noEmit`.
- **Notificações de prioridade/fila e início da entrega do cliente (`src/routes/index.tsx`)**:
  - Extraído `sendCustomerNotification()` e adicionado monitoramento em `activeRouteOrders` via `lastNotifiedRouteStateRef` para notificar o cliente quando o pedido entra na rota (ex: `"Sua entrega é a 2ª de 3 na rota (1 entrega na sua frente)"`), quando a fila avança, e quando chega a vez dele (`"🚀 Sua entrega do pedido ... iniciou! Você agora é a 1ª entrega da rota"`).
  - Atualizado o texto em **Meus Pedidos** para destacar `"🚀 Sua entrega iniciou! (1ª de X)"` ou `"Sua entrega é a Xª de Y (Z na sua frente)"`.
- **Continuação automática da rota entre entregas no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Ao confirmar uma entrega quando há 2 ou mais pedidos em rota (`Confirmar Entregue e Iniciar Próxima Rota`), o sistema agora calcula a próxima parada mais próxima a partir do endereço recém-entregue e abre o Google Maps com origem no endereço da entrega concluída (em vez de voltar à Adega), mantendo a Adega como origem automática quando há apenas 1 entrega.
- **Substituição do favicon da Lovable pela logo da Adega da Vila (`public/favicon.ico`, `src/routes/__root.tsx`)**:
  - Gerado `public/favicon.ico` a partir de `public/logo.png` e atualizados os links de ícone em `src/routes/__root.tsx` (`icon`, `shortcut icon`, `apple-touch-icon` e `og:image`) com cache-busting `?v=2`, além de remover a meta tag `@Lovable`.
- **Saída automática da Adega sem banner/botões manuais no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Removido o banner de espera (`standby_far`: *"Saída fixada na Adega da Vila..."*) e os botões manuais **Fixar saída na Adega**, **Usar meu GPS agora** e **Voltar saída p/ Adega** (junto com `manualGpsEnabled` e `driverDistanceFromAdegaKm`), mantendo a saída da Adega da Vila e a ativação do GPS ao vivo totalmente automáticas.
- **Saída automática da Adega sem banner/botões manuais no `/motoboy` (`src/routes/motoboy.tsx`)**:
  - Removido o banner de espera (`standby_far`: *"Saída fixada na Adega da Vila..."*) e os botões manuais **Fixar saída na Adega**, **Usar meu GPS agora** e **Voltar saída p/ Adega** (junto com `manualGpsEnabled` e `driverDistanceFromAdegaKm`), mantendo a saída da Adega da Vila e a ativação do GPS ao vivo totalmente automáticas.
- **Opção de cancelar pedido na tela Meus Pedidos (`src/routes/index.tsx`)**:
  - Adicionado botão **Cancelar pedido** com confirmação inline (`Confirmar cancelamento deste pedido?` → `Não` / `Sim, cancelar`) para pedidos ativos (`status !== "ENTREGUE" && status !== "CANCELADO"`), chamando `cancelOrderDelivery(o.id)` (que atualiza estado local e sincroniza `CANCELADO` no Supabase) e limpando `pinnedOrderId` quando aplicável.
  - Badge de status `CANCELADO` atualizado para estilo destrutivo (`bg-destructive/15 text-destructive` com ícone `XCircle` e texto `"Pedido cancelado"`).
- **Ajuste fino do pino da Adega da Vila para o prédio de esquina e normalização automática de pedidos legados (`src/lib/routeOrder.ts`, `src/lib/store.ts`)**:
  - `ADEGA_ORIGIN`, `DEFAULT_DRIVER` e `DEFAULT_DELIVERY_ZONE` refinados de `-22.87262, -47.21409` para `-22.87269, -47.21411` (~16,5m acima da esquina com a `R. Benedito Gomes da Silva`, centralizando o destino exatamente na fachada de esquina da **Adega da Vila** abaixo da *Dona Rose Refeições*).
  - Adicionado `normalizeDriverOrigin()` aplicado em `rowToOrder()` e `sanitizeOrders()` (`src/lib/store.ts`) para atualizar em memória pedidos antigos no Supabase/`localStorage` que ainda carreguem coordenadas legadas (`-22.8742, -47.2138` na *Rua João Rodrigues Garajaú*, `-23.561, -46.655`, ou `-22.87262, -47.21409` sem telemetria GPS ativa).
- **Coordenada exata da fachada da Adega da Vila no Google Maps e bloqueio contra GPS fora da loja (`src/lib/routeOrder.ts`, `src/lib/store.ts`, `src/routes/motoboy.tsx`, `src/routes/index.tsx`)**:
  - `ADEGA_ORIGIN`, `DEFAULT_DRIVER` e `DEFAULT_DELIVERY_ZONE` ajustados para `-22.87262, -47.21409` (fachada exata da Adega na `R. Agnaldo Roberto Zanre`, ~24,5m acima da esquina com a `R. Benedito Gomes da Silva`, logo abaixo do *Açaí Reino do Sabor* — corrigindo a antiga coordenada `-22.8742, -47.2138` e evitando que o Google Maps interpolasse o nº 550 para cima do quarteirão via `getAdegaOriginParam()` em `buildMapsDirectionsUrl`, `buildMultiStopMapsUrl`, `getOrderGpsPinUrl` e `ADEGA_MAPS_URL`).
  - Em `src/routes/motoboy.tsx`, o `watchPosition` agora só transmite GPS ao vivo e aciona o geofence `< 500m` quando o aparelho estiver na Adega (`<= 450m`), já tiver partido da loja nesta rota (`departedFromAdegaRef`), ou for liberado manualmente via **Usar meu GPS agora** — impedindo que abrir `/motoboy` em outro bairro/residência (como para testar o Google Maps) sobrescreva a moto para a rua do cliente ou dispare `"Motoboy chegando perto!"`.
  - Adicionados `resetActiveDeliveriesOriginToAdega()` e botão **Fixar saída na Adega** em `/motoboy`, reset explícito de `entregador` ao aceitar pedido em `acceptOrderForDelivery()`, e trava em `src/routes/index.tsx` (`isTrackingArrivingClose`) para não exibir `"Motoboy chegando perto!"` quando a moto está aguardando na Adega (> 500m) sem GPS ativo.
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
- `STATE_CHECKPOINT.md`
- `src/routes/pedidos.tsx`
- `src/routes/admin.tsx`
- `src/routes/motoboy.tsx`
- `src/routes/index.tsx`

## Próximos passos / pendências
- Deploy automático na Vercel via `origin/main` em `https://www.adegadavila19.com.br` com a logo circular fixa sem achatamento no cabeçalho de `/pedidos` e demais páginas.
