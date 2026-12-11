# NEXUS Market AI — Architecture and MVP boundaries

## Product objective
A modular research and decision-support workspace for financial markets, initially focused on Forex. The system is designed to explain evidence and protect capital, not to promise returns or execute trades automatically.

## Current MVP
- Responsive workspace shell and navigation.
- Manual technical-confluence checklist.
- Transparent first-pass rules engine in `src/lib/nexus-analysis.ts`.
- Risk/position-size estimator based on user-entered account balance, risk percentage, stop distance, and pip value.
- Optional public biquote candle adapter for M1/M5/M15/H1/H4/D1; source quality is explicitly unknown and prices are indicative, not broker-guaranteed.
- Deterministic SMA20, EMA20, RSI14, ATR14, swing, support/resistance, trendline and structure calculations on validated closed candles.
- NEXUS SVG candlestick chart that plots those candles, swing points, support/resistance levels and trendline overlays.
- Each audit snapshot stores the full normalized OHLC series plus provider identity, quality, fetch/data timestamps and warnings in the RLS-protected market-evidence JSONB field; audit history displays the source and latest five-candle sample.
- Deterministic H4/H1/M15/M5 analysis compares macro and micro structure bias, records all four series and always keeps the decision at AGUARDAR.
- SMC heuristics identify BOS/CHOCH, liquidity sweeps, FVG and Order Blocks from OHLC candles and render those zones/events as chart overlays. Zone status is derived from subsequent candles.
- Private custom-indicator definitions are stored under RLS and evaluated only through a typed allowlist (SMA/EMA/RSI/ATR); source_code is a canonical description, never eval-executed.
- Manual chart annotations (horizontal line, price zone, trendline) are stored in the RLS-protected annotation table, scoped to the owner, symbol and timeframe, and rendered over the chart.
- Private PostgreSQL full-text knowledge retrieval with per-user isolation and document/page citations.
- No fabricated prices, candles, volume, indicators, news, alerts, entries, stops, or targets.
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

The current optional adapter is biquote REST. It provides indicative third-party candles without an SLA or accuracy guarantee. NEXUS labels the source quality unknown, discards the open candle, validates OHLC and records source/timestamp evidence. Always compare with the intended broker before using the data. The adapter is not an execution feed.

## Knowledge retrieval
The private knowledge worker extracts supported text documents and stores chunks with page references. The analyzer can retrieve top-ranked passages with PostgreSQL full-text search and attach those passages to immutable analysis snapshots. This is lexical retrieval, not vector search or LLM-generated answers. Scanned PDFs/images still require OCR, which is not enabled.

## Module boundaries and integration
NEXUS modules communicate through explicit, typed, versioned contracts. Each module owns its domain logic; consumers depend on public contracts rather than internal implementation details. A fault should be fixed at its source and must not trigger unrelated changes across the application.

The shared contract definitions and registry compatibility checks are in `src/lib/integration/contracts.ts`. The engineering rules, failure-handling expectations, versioning policy and required tests are documented in [NEXUS Module Integration Standard](./NEXUS-MODULE-INTEGRATION-STANDARD.md).

These contracts are an architectural foundation, not proof that every module already uses them. Runtime isolation, health monitoring, queues and circuit breakers remain future implementation work until built and tested.

## Next engineering stages
1. Validate the indicative feed against the actual broker and add an independently sourced fallback where permitted.
2. Add persistent candle caching and automated multi-timeframe aggregation with gap detection.
3. Add user-editable annotations for structure, liquidity, Order Blocks and Fair Value Gaps, plus persistence and chart-drawing tools. Current support/resistance and trendline overlays are calculated automatically but are not manually editable.
4. Improve SMC heuristics with broader test coverage and multi-timeframe event confluence; current OHLC heuristics are not a substitute for institutional order-book data.
5. Add OCR for scanned PDFs and images, then optional vector embeddings if a genuinely free and maintainable local model is selected.
6. Add an AI interpretation layer only after a cost-free, privacy-safe runtime is selected and evaluated; no paid API is enabled by default.
7. Add alerts, watchlists and continuous monitoring with user-configured cooldowns and delivery channels.
8. Add optional TradingView/broker integrations, starting read-only and demo-first. Any order execution must be a separate, explicitly authorized phase with safeguards.

## Security and reliability
- Never put API keys or broker secrets in browser code or public Git history.
- Use server-side secrets and least-privilege provider credentials.
- Label delayed, missing, simulated and live data distinctly.
- Test calculations and data adapters before enabling alerts.
- Do not claim live connectivity until a provider is configured and verified.
