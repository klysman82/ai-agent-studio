# NEXUS Market AI — Implementation status

## Added in this branch

- Private Supabase Storage bucket nexus-private-library, 50 MB file limit, user-folder isolation and owner-only storage policies.
- Knowledge document metadata table and passage table, including page number, section, extraction status and vector embedding column.
- Knowledge Library route at /knowledge for authenticated upload and document listing.
- Immutable analysis snapshot schema with market evidence, indicator evidence, chart evidence, retrieved passages, methodology, findings, opposing evidence, decision, limitations and engine/ruleset versions.
- Outcome table that records manual reviews separately for 24h, 48h and 5d without changing the original analysis. Manual reports are explicitly unverified and excluded from learning.
- Pattern observations and learning proposals with explicit lifecycle states.
- Indicator registry and chart annotation persistence schemas.
- Analysis audit route at /audit for reviewing saved analyses and attaching later outcomes.
- Explainability contracts and descriptive pattern statistics. Small samples are not promoted to trusted rules.

## Important current limitations

This is a working foundation, not the finished AI analyst:
- Four distinct database migration steps are present in the external NEXUS project. Their local filenames are aligned to the four canonical remote timestamps. The remote history currently has an additional duplicate `nexus_foreign_key_indexes` row at version `20261211002810`; it must be removed from migration metadata with a reviewed migration-history repair after this filename-alignment PR passes CI. Do not run `db push` until that repair is verified. The filename alignment itself does not execute or replay SQL; it only makes the repository timestamps agree with the remote migration records. The repository's `supabase/config.toml` still identifies the separate Lovable Cloud project, so any future CLI migration command must explicitly target the external NEXUS project and must never assume the local config is the target.
- The NEXUS workspace, audit route and knowledge route use a dedicated client and independent email/password authentication against the external Supabase project. The main workspace is gated by this account flow. This intentionally does not reuse Lovable Cloud sessions.
- The dedicated client defaults to the external NEXUS project and accepts `VITE_NEXUS_SUPABASE_URL` / `VITE_NEXUS_SUPABASE_PUBLISHABLE_KEY` overrides (see `.env.nexus.example`). The embedded key is a public publishable key; never replace it with a secret/service-role key.
- Uploads are private and metadata is stored, but PDF/DOCX/XLSX extraction, OCR, chunking, embeddings and semantic retrieval still require a secured server-side processing worker.
- The knowledge upload UI therefore marks documents as queued; it does not pretend that their contents are already searchable.
- The manual checklist now saves an immutable audit snapshot marked AGUARDAR and records the criteria as user-provided evidence; it does not claim market confirmation.
- Indicator execution/import and chart rendering/drawing still need runtime adapters and UI integration. Database contracts are present, not a Pine Script runtime or live chart engine.
- Manual review reports are not market-verified. Only a future trusted server-side candle feed can mark 24h outcomes as verified and pass them to pattern statistics. The 48h and 5d reports remain separate audit context.
- Pattern statistics are descriptive. Backtesting, out-of-sample validation, costs, approval workflow UI and rollback activation must be implemented before a learned rule can influence live analysis.
- No broker order execution is implemented.

## Verified deployment state (2026-12-11)

- External project status: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Four migration steps are registered in the external project; `nexus_foreign_key_indexes` has a duplicate metadata row (versions `20261211002809` and `20261211002810`). The local migration filenames have been realigned to the canonical remote timestamps; the extra metadata row remains pending a separately verified repair.
- Eight NEXUS public tables exist with RLS enabled; no anonymous SELECT privileges are granted.
- Private bucket `nexus-private-library` exists with a 50 MB limit and the intended file types.
- `public.rls_auto_enable()` remains attached to its DDL event trigger, but execution is revoked from `PUBLIC`, `anon` and `authenticated`.
- Supabase security/performance/health advisor query returned no security or performance warnings after the RLS policy and foreign-key index migrations. Informational unused-index notices remain because the new NEXUS tables are empty.
- Latest PR CI validates all four migrations in isolated PostgreSQL/pgvector, RLS and learning smoke tests, the seven foreign-key support indexes; the indicator table's owner foreign key is already covered by its unique composite index, ESLint, TypeScript, Vitest and production build.
- No real NEXUS users or uploaded documents existed at deployment verification time. End-to-end sign-up/login and file upload still require a controlled application test; automated CI validates the isolated database, not a real browser session against production.

## Migration timestamp alignment

The four local migration files now use the same versions as the four canonical external NEXUS migration records:

- `20261211001307_nexus_knowledge_audit_learning.sql`
- `20261211002451_nexus_rls_policy_performance.sql`
- `20261211002809_nexus_foreign_key_indexes.sql`
- `20261211145910_nexus_remove_redundant_indicator_index.sql`

The extra remote history row `20261211002810_nexus_foreign_key_indexes` is a duplicate record only. Do not push migrations until the metadata repair is completed and the local/remote migration list is verified.

## Safety invariants

1. Never manufacture prices, volume, references, pages, indicator outputs or chart evidence.
2. Separate observed facts, computed values, retrieved passages, model interpretation and unknowns.
3. Preserve the original analysis snapshot; outcomes are separate records.
4. Never promote a repeated pattern directly to an active rule.
5. Require out-of-sample validation and explicit owner approval before changing active rules.
6. Keep uploaded files private and out of Git.
