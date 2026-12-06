# NEXUS Market AI — Module Integration Standard

## Purpose

Keep modules independently maintainable. A fault or change in one module must not trigger unrelated edits across the application. Integrations are explicit, versioned, observable and testable.

This document defines the engineering standard. It does not claim that runtime isolation, queues, circuit breakers or every adapter have already been implemented.

## 1. Module boundaries

Each domain module owns its business rules and data transformations. Other modules must use its public contract rather than importing internal implementation files.

Initial domain boundaries:

- Analysis: confluence evaluation and evidence interpretation.
- Risk: position sizing and risk calculations.
- Market data: provider adapters, normalized symbols, candles and timestamps.
- Indicators: manifests, validation and calculation adapters.
- Chart: annotations, chart coordinates and drawing adapters.
- Knowledge: private documents, passages, citations and retrieval.
- Audit and learning: immutable analysis records, outcomes and descriptive pattern statistics.
- Alerts and external integrations: delivery channels and third-party adapters.

A module may depend only on declared public contracts. Avoid circular dependencies. Shared primitives belong in a small integration or domain-contract layer, not in UI components.

## 2. Communication contract

All cross-module requests must define:

- Source module and target module.
- Payload type and validation rules.
- Contract version.
- Correlation ID for tracing one request across modules.
- Timestamp and explicit data provenance where market data is involved.
- A typed success/failure result.

Use `src/lib/integration/contracts.ts` for the shared envelope, result and module-registry validation types. Do not pass untyped objects or silently reinterpret missing values as valid data.

Errors must be explicit and classified. Retry only transient failures (for example, timeouts or temporary unavailability); do not automatically retry validation, permission or conflict errors.

## 3. Version compatibility

Every module declares a contract version independently from its package/release version.

- Compatible, backward-compatible changes may keep the same contract version.
- Breaking payload, behavior or required-field changes require a new contract version.
- Consumers declare the minimum and, where needed, maximum contract version they support.
- Incompatible versions block integration before deployment.
- Do not silently change a shared contract used by existing modules.

Contract version increments and compatibility declarations must be reviewed in the same pull request as the change.

## 4. Failure isolation

A module must not directly modify another module's internal state or database tables.

- Use adapters/interfaces at external boundaries.
- Validate input at the receiving boundary.
- Apply timeouts to remote calls and bounded retries only for retryable errors.
- A degraded optional dependency should produce a visible degraded state, not a false success.
- Critical dependencies must fail closed: no fabricated market data, no fabricated citations and no trading signal when required evidence is unavailable.
- Keep UI rendering separate from provider, database and domain logic.
- Server-only secrets and privileged database operations must remain server-side.

Runtime circuit breakers, queues, health endpoints and process-level isolation are future implementation work and must be introduced with their own tests before being described as active protections.

## 5. Required test layers

Every module change must include relevant tests:

1. Unit tests for its own rules, calculations and validation.
2. Contract tests for public inputs, outputs and error cases.
3. Integration tests for each affected module boundary.
4. Regression tests for previously fixed failures.
5. Security tests for authorization, tenant isolation and sensitive data.
6. Production build and lint checks.

For a change that does not alter a dependency, do not rewrite or retest unrelated modules beyond the agreed regression suite. The pull request must identify affected modules and explain why each integration test is relevant.

## 6. Change and release workflow

1. Create a short-lived feature branch from the current `main`.
2. Identify the owner module, public contracts and dependent modules.
3. Make the smallest change that fixes the cause.
4. Run unit, contract, integration, security and build checks applicable to the change.
5. Review database migrations separately; never point staging tests at production.
6. Merge only when checks pass, conflicts are resolved and the PR has been reviewed.
7. Monitor the release and retain a tested rollback path.

A failure in one module is not a reason to edit every module. Expand the change only when evidence proves a shared contract or dependent consumer must change.

## 7. Pull request checklist

- [ ] Module owner and affected dependents are identified.
- [ ] Public contract changes are documented and versioned.
- [ ] No circular dependency or internal-module import was introduced.
- [ ] Inputs and outputs are validated.
- [ ] Errors are typed and correlated.
- [ ] Unit and contract tests pass.
- [ ] Affected integration and regression tests pass.
- [ ] Authorization and data isolation are verified where applicable.
- [ ] No secrets or production data are exposed.
- [ ] Build and lint pass.
- [ ] Rollback impact is understood.

## 8. Current implementation status

The shared TypeScript contracts and registry compatibility validator in this change are implemented and unit-tested. They are foundations for future adapters and service boundaries. They do not yet create runtime service isolation or automatically enforce dependency declarations across all modules. Each new module integration must adopt these contracts and add real boundary tests.
