# State Checkpoint — Adega da Vila

- **Data/Hora**: 2026-11-11 18:04 (-03:00)
- **Branch**: `main`
- **Último Commit Base**: `818f69a`

## Últimas Alterações Entregues
1. **Limpeza de Textos Técnicos / Selos de Segurança na Interface**:
   - Removido o selo `TLS 1.3 & LGPD` (e ícone `ShieldCheck`) da barra de localização em `src/routes/index.tsx`.
   - Simplificados textos do checkout, banner de acompanhamento e meta descriptions em `src/routes/index.tsx` e `src/routes/__root.tsx` (removidas menções a `TLS 1.3`, `PostGIS`, `Geofence 500m` e `Gateway Stripe / Mercado Pago`).
   - Removido o rodapé `Ambiente protegido • Criptografia TLS 1.3 & Compliance LGPD` de `src/components/AgeVerificationModal.tsx`.
   - Removido o selo `Anonimização LGPD + TLS 1.3` de `src/components/DriverPanel.tsx`.
2. **Reformulação Mobile-First (anterior)**:
   - App Bar compacta, bottom navigation, checkout bottom sheet e remoção do módulo `Backend & PostGIS`.

## Arquivos Alterados
- `src/routes/index.tsx` (modificado)
- `src/routes/__root.tsx` (modificado)
- `src/components/AgeVerificationModal.tsx` (modificado)
- `src/components/DriverPanel.tsx` (modificado)
- `STATE_CHECKPOINT.md` (atualizado)

## Pendências / Próximos Passos
- Diagnosticar e corrigir erros pré-existentes de ambiente/dependências (`react-hook-form` em `src/components/ui/form.tsx` e tipagens em `src/start.ts`) caso queira rodar `tsc --noEmit` / `npm run dev` localmente.
