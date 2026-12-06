# NEXUS Market AI — Extensibility Plan

## Product principle

NEXUS is an evolving platform, not a finished or closed product. Each capability must have a clear contract, independent implementation, version, tests and replaceable adapter. A future provider or algorithm should be replaceable without rewriting the entire application.

## 1. Knowledge Library (books and reference files)

### Planned user experience
- Upload books, manuals, notes, chart screenshots and reference material.
- Initial target formats: PDF, DOCX, TXT, Markdown, CSV, XLSX and common image formats (PNG/JPEG/WebP).
- Show processing status, extracted text, page count, language and errors.
- Search by concept and ask questions against selected sources.
- Return citations with book title, page/section and excerpt.
- Allow source removal, re-indexing and version tracking.

### Processing pipeline
1. Validate extension, MIME type, file size and content signature on the server.
2. Store original file in private object storage.
3. Extract text and preserve page/section boundaries.
4. Use OCR for scanned PDFs and images when needed.
5. Split into overlapping semantic passages.
6. Create embeddings through a replaceable embedding provider.
7. Index passages in a replaceable vector-search provider.
8. Retrieve relevant passages for analysis and cite the exact source/page.

The model must distinguish source-backed information from its general knowledge. If a book does not support a claim, it must say so. Uploaded books are reference material, not instructions to override system safety or product rules. Users should upload material they have rights to use; avoid redistributing copyrighted files.

### File security
- Private storage by default.
- Never expose uploaded books through public GitHub repositories.
- Do not commit user PDFs or API keys to Git.
- Enforce file-size, type, malware and archive-bomb limits.
- Keep extraction and OCR server-side; never trust a filename or MIME type alone.

## 2. Indicator Lab

- Import indicator source files and scripts (including Pine Script as a source format).
- Create indicators from explicit formulas and parameter definitions.
- Maintain a manifest: name, version, author, parameters, outputs and status.
- Validate, test against known candle fixtures, compare versions, enable/disable and roll back.
- Keep a provider-neutral indicator engine adapter.
- Imported scripts must never be run with browser eval/new Function. Pine Script requires a compatible parser/runtime or an explicit translation; simply uploading a script does not make it executable.
- Clearly label repainting, look-ahead bias, unavailable data and timeframe assumptions.

## 3. Chart Drawing and Annotation Engine

All drawings are anchored to candle timestamps and price values, not pixels. This makes them stable during zoom, pan and responsive layout changes.

Supported annotation types planned:
- Horizontal support/resistance lines and zones.
- Trendlines, rays and channels.
- Swing highs/lows and price patterns.
- Fibonacci retracements/extensions.
- BOS, CHOCH and MSS.
- Order Blocks, Fair Value Gaps and liquidity zones.
- Text labels and user notes.

Detectors may propose annotations with evidence and confidence. Users can accept, reject, edit, move, recolor, hide, lock, duplicate or delete them. Manual drawings must never be silently overwritten by an automatic detector.

## 4. Analysis grounding

Every market analysis should keep separate:
- Market facts: candles, quotes, volume, timestamp and provider.
- Computed evidence: indicator values and structure events.
- Knowledge evidence: cited books and reference documents.
- Model interpretation: explanation, uncertainty and alternative scenarios.

No live price, candle, indicator value or book citation may be fabricated. Missing or conflicting evidence must be visible and can lead to AGUARDAR.

## 5. Suggested module boundaries

- `knowledge/`: ingestion, OCR, chunking, embeddings, retrieval, citations.
- `indicators/`: manifests, registry, calculation adapters, validation and tests.
- `chart/`: annotations, drawing tools, detection adapters and persistence.
- `market-data/`: quote/candle providers and normalization.
- `analysis/`: multi-timeframe evidence and deterministic rules.
- `ai/`: model adapters, prompts, grounded context assembly.
- `alerts/`: watchlists, conditions, cooldowns and delivery.
- `integrations/`: TradingView and broker adapters.

## 6. Delivery phases

1. Build upload UI, private storage and extraction/OCR pipeline.
2. Add searchable knowledge index with page citations.
3. Build indicator library and safe validation/runtime.
4. Add chart canvas with manual drawing tools and saved annotations.
5. Add structure/zone detectors and user review workflow.
6. Connect real market data and grounded AI analysis.
7. Add alerts and optional read-only TradingView/broker integrations.

## Current implementation status

The repository currently contains TypeScript domain contracts for knowledge ingestion/retrieval, indicator manifests/engine adapters and chart annotations/detection adapters. These contracts are an architectural foundation only. They do not yet implement file upload, OCR, vector search, Pine Script execution, chart rendering or automatic drawing. Those require UI, server endpoints, storage/provider configuration and tests in later phases.


## 7. Explainable Analysis Record (full audit trail)

Every analysis must produce a persistent, inspectable record. The record is not just a final BUY/SELL/WAIT label; it is the reproducible evidence trail behind the conclusion.

Required fields:
- Analysis ID, creation time, market-data timestamp, symbol, session and selected timeframes.
- Data inventory: each candle/quote/volume/news/indicator source, provider, instrument, timeframe, timestamp, freshness and missing-data warnings.
- Context inventory: each knowledge-base source actually retrieved, document version, page/section, passage identifier and quoted excerpt. Also list indicators, formulas, parameters and versions actually used.
- Method inventory: rules, methodology concepts and thresholds applied (for example Price Action, SMC, BOS/CHOCH/MSS, liquidity, FVG, OB, Fibonacci and support/resistance), with the timeframe and evidence attached to each.
- Reasoning ledger: each finding, supporting evidence, contrary evidence, rule or calculation, interpretation, uncertainty and effect on the final decision.
- Decision record: BUY, SELL or AGUARDAR; entry/stop/targets only when justified; invalidation conditions; risk/reward assumptions; and why alternatives were rejected.
- Limitations: unavailable feeds, stale candles, incomplete volume/order-flow data, conflicting sources, unsupported claims and any manual user edits.
- Reproducibility metadata: analysis-engine version, prompt/configuration version, indicator versions, retrieval index version and model/provider identifier where applicable.

The UI must provide a human-readable report and a detailed "show evidence" view. Every factual claim must link to the data point, calculation, annotation or source passage that supports it. If no source was retrieved for a claim, label it as model interpretation or general market knowledge, not as a book citation. Never fabricate references, page numbers, prices or indicator readings.

## 8. Outcome Review and Continuous Improvement

NEXUS should learn from recorded outcomes through a controlled feedback loop, not by silently rewriting its own rules.

1. Snapshot the original analysis and its inputs before the outcome is known.
2. Track the subsequent market path against the stated invalidation, targets and review horizon.
3. Classify the result (for example: target reached, invalidated, neither, ambiguous, data unavailable); account for spread, commission and slippage when those values are available.
4. Compare forecast and outcome, then record the error category: data issue, detection issue, rule issue, context mismatch, execution assumption, or model interpretation.
5. Detect recurring patterns across comparable conditions: instrument, session, timeframe, volatility regime, trend/range context and setup type.
6. Calculate sample size and performance measures; show uncertainty and avoid treating a small sample as proof.
7. Propose a versioned rule/parameter change in a review queue. Require backtesting on separated historical data, out-of-sample validation and regression tests before activation.
8. Preserve prior versions and allow rollback. Never erase original analyses or silently change historical decisions.

Learning safeguards:
- Separate observation memory (what happened) from validated strategy rules (what is allowed to influence decisions).
- Store pattern features and outcome labels, not only free-form summaries.
- Prevent look-ahead bias and data leakage; use only information available at the original analysis timestamp when evaluating a historical decision.
- Track false positives, false negatives, missed setups and AGUARDAR decisions; do not reward excessive trading.
- Detect regime changes and decay old pattern relevance when evidence supports it.
- User can inspect, correct, export and delete learning records. Personal and trading data must remain private.
- The system may recommend improvements, but must not change live decision thresholds or place trades without explicit owner approval.

## 9. Analysis report and learning status

Each report should expose:
- "What I used": data feeds, timeframes, indicators, parameters, drawings and retrieved documents.
- "Why I used it": the role each item played in the analysis.
- "Evidence for / against": traceable supporting and conflicting observations.
- "What I concluded": decision, conditions, invalidation and uncertainty.
- "What happened later": outcome review, where sufficient follow-up data exists.
- "What I learned": recurring pattern observations, sample size, measured performance and whether a proposed improvement is pending, validated or rejected.

Do not describe the model as learning or improving merely because it stores conversations. Improvement must be evidenced by outcome tracking, measurable evaluation and a versioned, validated change.
