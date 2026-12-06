# NEXUS Market AI — Implementation status

## Added in this branch

- Private Supabase Storage bucket nexus-private-library, 50 MB file limit, user-folder isolation and owner-only storage policies.
- Knowledge document metadata table and passage table, including page number, section, extraction status and vector embedding column.
- Knowledge Library route at /knowledge for authenticated upload and document listing.
- Immutable analysis snapshot schema with market evidence, indicator evidence, chart evidence, retrieved passages, methodology, findings, opposing evidence, decision, limitations and engine/ruleset versions.
- Outcome table that records later review separately from the original analysis.
- Pattern observations and learning proposals with explicit lifecycle states.
- Indicator registry and chart annotation persistence schemas.
- Analysis audit route at /audit for reviewing saved analyses and attaching later outcomes.
- Explainability contracts and descriptive pattern statistics. Small samples are not promoted to trusted rules.

## Important current limitations

This is a working foundation, not the finished AI analyst:
- The SQL migration must be applied to the linked Supabase project before the new screens can read/write.
- Users must be authenticated. The app currently depends on its existing Supabase authentication setup.
- Uploads are private and metadata is stored, but PDF/DOCX/XLSX extraction, OCR, chunking, embeddings and semantic retrieval still require a secured server-side processing worker.
- The knowledge upload UI therefore marks documents as queued; it does not pretend that their contents are already searchable.
- The analysis history screen is ready to review persisted records, but the existing manual checklist screen has not yet been wired to automatically create full audit snapshots.
- Indicator execution/import and chart rendering/drawing still need runtime adapters and UI integration. Database contracts are present, not a Pine Script runtime or live chart engine.
- Automatic outcome tracking requires a trusted historical/live candle feed. No price data is fabricated.
- Pattern statistics are descriptive. Backtesting, out-of-sample validation, costs, approval workflow UI and rollback activation must be implemented before a learned rule can influence live analysis.
- No broker order execution is implemented.

## Safety invariants

1. Never manufacture prices, volume, references, pages, indicator outputs or chart evidence.
2. Separate observed facts, computed values, retrieved passages, model interpretation and unknowns.
3. Preserve the original analysis snapshot; outcomes are separate records.
4. Never promote a repeated pattern directly to an active rule.
5. Require out-of-sample validation and explicit owner approval before changing active rules.
6. Keep uploaded files private and out of Git.
