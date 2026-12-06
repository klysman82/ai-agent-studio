# NEXUS Core Audit — PR #1 + PR #2

## Scope
Review of the merged `main` baseline after PR #1 and PR #2. This audit is intentionally separate from PR #3 validation.

## Findings
1. PR #1 introduced the dashboard, a manual checklist rules engine and a position-size estimate. Its domain logic had no dedicated unit tests in the main branch.
2. The checklist engine is deliberately deterministic and user-input-only. It does not inspect candles or independently detect market structure. The labels must not be interpreted as an automated trade signal.
3. Position sizing relied on inline arithmetic and accepted unbounded/non-finite values. The UI prefilled pip value as 10 USD/lot, which can be wrong for the symbol and account currency.
4. The CI workflow ran only the repository's two pre-existing tests (routing and OAuth return path). Its ESLint step covered only PR #2 contract files, not the PR #1 dashboard or analysis module.
5. The root branch is not protected and does not require status checks; branch protection is a repository administration task.
6. PR #2 adds type contracts only. Knowledge ingestion/retrieval, indicator execution and chart rendering/detection are not implemented by those contracts.
7. PR #3's base SHA is the PR #1 merge commit, while current main includes PR #2. PR #3 must be rebased or recreated from the audited main before its own validation can begin.

## Changes in this audit branch
- Extract position sizing into a pure helper with finite, positive and risk-percentage range checks.
- Remove the misleading default pip value; the user must provide the contract-specific value.
- Add numeric input constraints in the interface.
- Add exhaustive tests for all 64 confluence checklist combinations and tests for position-size edge cases.

## Remaining external validations
- Browser-based visual/interaction testing across supported viewport sizes.
- Supabase project configuration, migrations, auth and RLS require access to the actual connected Supabase environment.
- Live Forex pip-value conversion requires a trusted instrument specification and exchange-rate source.
- Branch protection and required checks must be enabled in GitHub repository settings.

## Acceptance
This audit branch must pass CI (lint, automated tests and production build) before it can be considered ready to merge. PR #3 remains out of scope until this audit is merged and PR #3 is based on the resulting main.
