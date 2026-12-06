# NEXUS Market AI — Analysis Audit and Learning Specification

## Purpose

Every analysis must be explainable, traceable and reviewable after the market outcome. NEXUS must preserve the original decision and improve only through measured, validated, versioned changes.

## Analysis record (minimum contract)

An immutable analysis snapshot should contain:

| Group | Required information |
|---|---|
| Identity | Analysis ID, symbol, market/session, created-at time |
| Market evidence | Provider, quote/candle timestamps, timeframes, OHLCV availability, freshness and missing-data warnings |
| Indicators | Name, version, parameters, values, source candles and calculation timestamp |
| Chart evidence | Annotation IDs and versions, price/time anchors, detector or manual origin |
| Knowledge evidence | Document ID/version, title, page/section, passage ID, retrieval score and exact excerpt |
| Methodology | Concepts/rules actually applied, thresholds, timeframe and linked evidence |
| Findings | Supporting and opposing evidence, calculation, interpretation and uncertainty |
| Decision | BUY / SELL / AGUARDAR, conditions, invalidation, targets and risk assumptions when justified |
| Limitations | Conflicts, unavailable feeds, stale data, assumptions and unsupported evidence |
| Reproducibility | Analysis engine, ruleset, prompt/config, model/provider and retrieval-index versions |

The report must distinguish:
1. **Observed fact** — directly supplied by market data or user input.
2. **Computed result** — reproducible calculation from identified inputs.
3. **Retrieved reference** — exact passage from a selected knowledge source.
4. **Interpretation** — model-generated explanation, explicitly labeled as such.
5. **Unknown / unavailable** — information the system could not verify.

Every important conclusion must link to one or more evidence IDs. A citation must point to a passage actually retrieved for that analysis. Never manufacture a document title, page number, excerpt, indicator value, quote or candle.

## User-facing report sections

1. **Resumo da análise** — symbol, date/time, timeframes and decision.
2. **Dados utilizados** — market-data providers, candles, volume and freshness.
3. **Indicadores e configurações** — indicator versions, parameters and values.
4. **Referências consultadas** — documents, exact pages/sections and excerpts.
5. **Contexto técnico** — trend, structure, liquidity, zones and timeframe alignment.
6. **Por que cada conclusão foi tomada** — evidence and applied rule, step by step.
7. **Evidências contrárias** — conflicts, rejected interpretations and missing confirmations.
8. **Cenários e invalidação** — what confirms or invalidates each scenario.
9. **Conclusão e risco** — BUY/SELL/AGUARDAR and risk assumptions, without forced signals.
10. **Revisão posterior** — actual outcome, error classification and lessons, once follow-up data exists.

## Outcome tracking

The original analysis snapshot must be immutable. A separate outcome record links to it and includes:
- Review horizon and market data used for evaluation.
- Whether the target, invalidation or neither was reached; ambiguous/unavailable cases remain explicit.
- Maximum favorable/adverse excursion where reliable candle data exists.
- Spread, commission and slippage only when known; otherwise mark gross/estimated results clearly.
- Outcome label and reviewer correction, with timestamp.

Do not judge an analysis using information that was not available at its creation time.

## Learning pipeline

1. Capture the analysis and its evidence before outcome.
2. Observe the later market path over a defined review horizon.
3. Label the outcome and classify the cause of success/failure/ambiguity.
4. Extract structured pattern features: instrument, session, timeframe, volatility/regime, trend/range, setup and confluences.
5. Aggregate comparable cases and report sample size, win/loss distribution, expectancy and uncertainty when statistically appropriate.
6. Identify recurring strengths, recurring failure modes and contexts where the setup underperforms.
7. Generate a proposed, versioned rule/parameter change.
8. Validate with historical backtests, out-of-sample data and regression tests.
9. Require explicit owner approval before the new version affects active analysis.
10. Monitor the new version and preserve rollback capability.

## Learning states

- **Observed:** stored but not yet evaluated.
- **Recurring candidate:** repeated enough to investigate; not yet trusted.
- **Under validation:** being tested against separated historical/out-of-sample data.
- **Validated:** passed defined acceptance criteria and owner approval.
- **Rejected:** failed validation or was not useful.
- **Retired:** previously valid but no longer reliable in current conditions.

A pattern must not become a trading rule simply because it appeared a few times. Avoid look-ahead bias, leakage, overfitting and rewarding overtrading. Track false positives, false negatives, missed setups and correct AGUARDAR decisions.

## Privacy and controls

- Store trading history and uploaded documents in private storage, never in the public source repository.
- Keep user correction, export and deletion controls.
- Do not use one user's private material to train or expose data to another user.
- Preserve audit logs for changes to rules, indicators, prompts and learning state.
- The system can suggest changes; it cannot silently rewrite active rules or execute trades.

## Acceptance criteria

- A user can open any analysis and inspect the exact data, references, settings and evidence used.
- A citation opens the correct document and page/section.
- The report clearly separates facts, calculations, retrieved sources and model interpretation.
- A later outcome can be attached without rewriting the original analysis.
- Pattern summaries show sample size and uncertainty.
- A proposed improvement cannot become active until validation and explicit approval.
- Every active ruleset has a version and can be rolled back.
