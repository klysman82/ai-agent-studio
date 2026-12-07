# NEXUS Market AI — Architecture and MVP boundaries

## Product objective
A modular research and decision-support workspace for financial markets, initially focused on Forex. The system is designed to explain evidence and protect capital, not to promise returns or execute trades automatically.

## Current MVP
- Responsive workspace shell and navigation.
- Manual technical-confluence checklist.
- Transparent first-pass rules engine in `src/lib/nexus-analysis.ts`.
- Risk/position-size estimator based on user-entered account balance, risk percentage, stop distance, and pip value.
- Explicit empty states where no market-data provider or AI model is connected.
- No fabricated prices, candles, indicators, news, alerts, entries, stops, or targets.
- No broker credentials, order routing, or automatic execution.

## Analysis hierarchy
1. **H4:** primary trend, macro structure, major support/resistance and zones.
2. **H1:** market structure, BOS, CHOCH, MSS and liquidity context.
3. **M15:** points of interest, retracements, Order Blocks and Fair Value Gaps.
4. **M5:** reaction and confirmation at the region of interest.
5. **M1:** entry refinement only after higher-timeframe context and confirmation.

The methodology can combine Price Action, candlestick reading, Smart Money Concepts, liquidity, volume/order-flow evidence, technical indicators, Fibonacci, support/resistance and multi-timeframe context. These inputs must be traceable to chart data or user-supplied evidence.

## Signal discipline
- Never invent or force a setup.
- If evidence is missing, conflicting, or insufficient, return **AGUARDAR**.
- A checklist score is not a trade signal and must not be presented as one.
- A future signal needs explicit direction, evidence, invalidation, risk/reward context, and data timestamp/source.
- Preserve capital and explain uncertainty.

## Market-data foundation
Provider-neutral contracts and deterministic validation are implemented in `src/lib/market-data/types.ts`.
- Normalize provider candles into timestamped OHLCV records.
- Preserve missing volume as `null`; never infer it.
- Validate OHLC relationships and chronological order before analysis.
- Track provider identity, data quality and timestamps.
- Treat live, delayed, cached, simulated and unknown data as distinct states.
- Reject stale or malformed evidence rather than silently repairing it.

No live provider adapter is configured yet. The contracts are not a live feed and do not create market data.

## Module boundaries and integration
NEXUS modules communicate through explicit, typed, versioned contracts. Each module owns its domain logic; consumers depend on public contracts rather than internal implementation details. A fault should be fixed at its source and must not trigger unrelated changes across the application.

The shared contract definitions and registry compatibility checks are in `src/lib/integration/contracts.ts`. The engineering rules, failure-handling expectations, versioning policy and required tests are documented in [NEXUS Module Integration Standard](./NEXUS-MODULE-INTEGRATION-STANDARD.md).

These contracts are an architectural foundation, not proof that every module already uses them. Runtime isolation, health monitoring, queues and circuit breakers remain future implementation work until built and tested.

## Next engineering stages
1. Select and configure a market-data provider; implement symbol mapping, rate-limit handling and timestamp verification.
2. Add candle storage/normalization and indicator calculations with deterministic tests.
3. Build the chart layer with user-adjustable annotations (structure, liquidity, OB, FVG, support/resistance).
4. Add an AI interpretation layer grounded in retrieved candles and computed evidence; model/API key supplied securely by the owner.
5. Add an alert engine with user-configured watchlists, cooldowns and delivery channels.
6. Add optional TradingView/broker integrations, starting read-only and demo-first. Any order execution must be a separate, explicitly authorized phase with safeguards.

## Security and reliability
- Never put API keys or broker secrets in browser code or public Git history.
- Use server-side secrets and least-privilege provider credentials.
- Label delayed, missing, simulated and live data distinctly.
- Test calculations and data adapters before enabling alerts.
- Do not claim live connectivity until a provider is configured and verified.
