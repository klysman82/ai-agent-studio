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
- PostgreSQL full-text knowledge retrieval with per-user isolation, ranked passages and document/page citations, connected to the analyzer and immutable audit snapshots.
- Public biquote market-data adapter for closed candles (M1/M5/M15/H1/H4/D1), OHLC validation and deterministic technical calculations; provider quality is explicitly unknown.
- SVG candlestick chart in the analyzer with OHLC bars, swing points, support/resistance and calculated trendline overlays; the TradingView embed remains a separate visual widget.
- Each analyzed market-data run archives the exact normalized OHLC candle series, provider identity, quality label, fetch/data timestamps and warnings inside the user-private audit snapshot; the audit screen shows the source and a recent candle sample.
- Deterministic H4/H1/M15/M5 alignment summarizes macro/micro market-structure bias and archives all four candle series; it never converts alignment into an automatic BUY/SELL decision.
- Deterministic SMC heuristics identify BOS/CHOCH, buy-side/sell-side liquidity sweeps, Fair Value Gaps and Order Blocks; the chart overlays these events and classifies zones as active, mitigated, filled or invalidated.
- Private custom-indicator library supports validated SMA, EMA, RSI and ATR definitions with user-selected periods; calculations use a fixed allowlist and never execute user-supplied scripts.
- Manual chart annotations support horizontal levels, price zones and trendlines; they are saved per authenticated user, symbol and timeframe under RLS and rendered over the NEXUS chart.

## Important current limitations

The current build is a functional research foundation, not a fully autonomous trading analyst:
- The private upload worker extracts text from text-based PDF, DOCX, XLSX, TXT, Markdown and CSV files, chunks the text and stores passages with page references when available. OCR for scanned PDFs and images is not implemented.
- Knowledge retrieval is PostgreSQL full-text (lexical) search, scoped to the signed-in user and ready documents. It returns ranked passages with document/page citations and attaches them to analysis snapshots. It is not vector/semantic search and does not generate answers with an LLM.
- The public market-data adapter uses biquote REST candles for M1, M5, M15, H1, H4 and D1. The provider describes its prices as indicative third-party data, without an SLA or accuracy guarantee. The NEXUS labels data quality as unknown, drops open candles, validates OHLC and requires broker-side confirmation. It must not be treated as an execution price.
- The deterministic technical engine calculates SMA20, EMA20, RSI14, ATR14, swing points, support/resistance, trendlines and market structure from validated candles. The current analyzer still keeps the final decision at AGUARDAR; it does not generate an autonomous trade signal.
- The TradingView embed remains a separate visual widget; it does not synchronize its candles, drawings or account state with NEXUS. The NEXUS SVG chart uses its own indicative biquote candles and calculated overlays.
- Arbitrary PineScript/custom-code import and execution, user-editable drawings for OB/FVG/liquidity/BOS/CHOCH and a local indicator sandbox are not yet implemented. Custom indicators currently use a safe built-in allowlist (SMA/EMA/RSI/ATR) with configurable periods. SMC labels/zones are OHLC-based heuristics, not institutional order-book data or a complete setup/entry signal engine. Multi-timeframe logic compares structure across H4/H1/M15/M5; SMC overlays currently run on the selected chart (H4 when MTF is loaded). Support/resistance and trendline overlays are calculated, not manually editable.
- No LLM interpretation service is connected. No paid API is called by the current retrieval or market-data paths. Do not activate Gemini or another paid service without explicit authorization.
- The legacy `clever-api` Edge Function was redeployed as version 5 with a fixed disabled response (HTTP 410); it no longer reads `GEMINI_API_KEY` or calls Gemini. The secret may remain stored in Supabase, but this function does not use it.
- Manual outcome reports remain unverified and excluded from trusted learning. A trusted broker/feed outcome verifier, backtesting, out-of-sample validation, proposal approval UI and rollback controls are still required before learned patterns can affect rules.
- Alerts, watchlists, continuous monitoring, broker account synchronization and order execution are not implemented. No orders are sent.
- No real NEXUS user or book had been registered/uploaded during the deployment audit. CI covers isolated database security and application builds; a real browser sign-up/login/upload test still requires a controlled account and a test document.

## Verified deployment state (2026-12-11)

- External project status: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Five migrations are registered in the external NEXUS project, including the user-scoped full-text knowledge search migration.
- Eight NEXUS public tables exist with RLS enabled; no anonymous SELECT privileges are granted.
- Private bucket `nexus-private-library` exists with a 50 MB limit and the intended file types.
- `public.rls_auto_enable()` remains attached to its DDL event trigger, but execution is revoked from `PUBLIC`, `anon` and `authenticated`.
- Security and performance advisor checks returned no actionable warnings; informational unused-index notices are expected while the knowledge and analysis tables are empty.
- Full-text search function and GIN index are present. Anonymous execution is denied; authenticated execution is granted. The passage table retains RLS.
- PR #16 passed isolated PostgreSQL/pgvector migration tests, RLS and knowledge-search isolation smoke tests, ESLint, TypeScript, Vitest and production build before merge.
- The provider integration is under a separate PR and must pass the same complete CI before merge.
- No real NEXUS user or uploaded book existed at verification time. Production end-to-end sign-up/login and document upload are not yet proven with a real browser session.

## Migration timestamp alignment

The five local migration files must match the five canonical external NEXUS migration records:

- `20261211001307_nexus_knowledge_audit_learning.sql`
- `20261211002451_nexus_rls_policy_performance.sql`
- `20261211002809_nexus_foreign_key_indexes.sql`
- `20261211145910_nexus_remove_redundant_indicator_index.sql`
- `20261211223942_nexus_knowledge_full_text_search.sql`

Do not use `db push` with the repository's Lovable Cloud project reference. The external NEXUS migration was applied directly and its recorded version was verified.

## Safety invariants

1. Never manufacture prices, volume, references, pages, indicator outputs or chart evidence.
2. Separate observed facts, computed values, retrieved passages, model interpretation and unknowns.
3. Preserve the original analysis snapshot; outcomes are separate records.
4. Never promote a repeated pattern directly to an active rule.
5. Require out-of-sample validation and explicit owner approval before changing active rules.
6. Keep uploaded files private and out of Git.
