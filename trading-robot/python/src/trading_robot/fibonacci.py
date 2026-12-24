"""Niveis de Fibonacci para um movimento de preco ja identificado."""

from collections.abc import Sequence

DEFAULT_LEVELS = (0.0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0)


def retracement_levels(
    swing_low: float,
    swing_high: float,
    levels: Sequence[float] = DEFAULT_LEVELS,
    *,
    direction: str = "up",
) -> dict[float, float]:
    """Retorna precos de retracao entre dois extremos confirmados.

    Em movimento de alta, nivel 0 fica no topo e 1 no fundo.
    Em movimento de baixa, nivel 0 fica no fundo e 1 no topo.
    """
    if swing_high <= swing_low:
        raise ValueError("swing_high deve ser maior que swing_low")
    if direction not in {"up", "down"}:
        raise ValueError("direction deve ser 'up' ou 'down'")
    if any(level < 0 or level > 1 for level in levels):
        raise ValueError("cada nivel deve estar entre 0 e 1")
    span = swing_high - swing_low
    if direction == "up":
        return {float(level): float(swing_high - span * level) for level in levels}
    return {float(level): float(swing_low + span * level) for level in levels}
