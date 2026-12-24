"""Indicadores tecnicos puros, sem dependencia de corretora ou rede."""

from __future__ import annotations

from collections.abc import Sequence


def _validate_prices(values: Sequence[float], period: int) -> None:
    if period <= 0:
        raise ValueError("period deve ser maior que zero")
    if len(values) < period:
        raise ValueError("dados insuficientes para o periodo solicitado")
    if any(not isinstance(value, (int, float)) for value in values):
        raise TypeError("todos os valores devem ser numericos")


def sma(values: Sequence[float], period: int) -> float:
    """Calcula a media movel simples dos ultimos valores."""
    _validate_prices(values, period)
    sample = values[-period:]
    return float(sum(sample) / period)


def ema(values: Sequence[float], period: int) -> float:
    """Calcula a media movel exponencial, inicializada pela primeira SMA."""
    _validate_prices(values, period)
    alpha = 2 / (period + 1)
    result = float(sum(values[:period]) / period)
    for value in values[period:]:
        result = (float(value) * alpha) + (result * (1 - alpha))
    return result


def rsi(values: Sequence[float], period: int = 14) -> float:
    """Calcula RSI por suavizacao de Wilder; retorna 100 sem perdas."""
    _validate_prices(values, period + 1)
    changes = [float(values[i]) - float(values[i - 1]) for i in range(1, len(values))]
    gains = [max(change, 0.0) for change in changes]
    losses = [max(-change, 0.0) for change in changes]
    average_gain = sum(gains[:period]) / period
    average_loss = sum(losses[:period]) / period

    for gain, loss in zip(gains[period:], losses[period:]):
        average_gain = ((average_gain * (period - 1)) + gain) / period
        average_loss = ((average_loss * (period - 1)) + loss) / period

    if average_loss == 0:
        return 100.0 if average_gain > 0 else 50.0
    relative_strength = average_gain / average_loss
    return 100 - (100 / (1 + relative_strength))


def atr(
    highs: Sequence[float],
    lows: Sequence[float],
    closes: Sequence[float],
    period: int = 14,
) -> float:
    """Calcula ATR com suavizacao de Wilder usando candles alinhados."""
    if period <= 0:
        raise ValueError("period deve ser maior que zero")
    if not (len(highs) == len(lows) == len(closes)):
        raise ValueError("highs, lows e closes devem ter o mesmo tamanho")
    if len(closes) < period + 1:
        raise ValueError("dados insuficientes: ATR exige periodo + 1 candles")
    if any(high < low for high, low in zip(highs, lows)):
        raise ValueError("maxima nao pode ser menor que minima")

    true_ranges = []
    for index in range(1, len(closes)):
        true_ranges.append(
            max(
                float(highs[index] - lows[index]),
                abs(float(highs[index] - closes[index - 1])),
                abs(float(lows[index] - closes[index - 1])),
            )
        )

    result = sum(true_ranges[:period]) / period
    for true_range in true_ranges[period:]:
        result = ((result * (period - 1)) + true_range) / period
    return float(result)
