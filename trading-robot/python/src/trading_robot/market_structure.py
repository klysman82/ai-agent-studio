"""Pivos confirmados para mapear possiveis suportes e resistencias."""

from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class Pivot:
    index: int
    price: float
    kind: str
    confirmed_at: int


def confirmed_pivots(
    highs: Sequence[float],
    lows: Sequence[float],
    *,
    left: int = 2,
    right: int = 2,
) -> list[Pivot]:
    """Identifica topos/fundos locais e informa quando ficam confirmados.

    Um pivô na barra i só é retornado como confirmado em i + right.
    Empates são descartados para evitar marcar vários pivôs iguais em sequência.
    """
    if len(highs) != len(lows):
        raise ValueError("highs e lows devem ter o mesmo tamanho")
    if left < 1 or right < 1:
        raise ValueError("left e right devem ser maiores que zero")
    if any(high < low for high, low in zip(highs, lows)):
        raise ValueError("maxima nao pode ser menor que minima")

    pivots: list[Pivot] = []
    for index in range(left, len(highs) - right):
        high_window = highs[index-left:index+right+1]
        low_window = lows[index-left:index+right+1]
        high = highs[index]
        low = lows[index]
        if high == max(high_window) and high_window.count(high) == 1:
            pivots.append(Pivot(index, float(high), "high", index + right))
        if low == min(low_window) and low_window.count(low) == 1:
            pivots.append(Pivot(index, float(low), "low", index + right))
    return sorted(pivots, key=lambda pivot: (pivot.confirmed_at, pivot.index, pivot.kind))


def support_resistance_levels(pivots: Sequence[Pivot]) -> dict[str, list[float]]:
    """Separa precos de fundos (suportes potenciais) e topos (resistencias)."""
    return {
        "support": [pivot.price for pivot in pivots if pivot.kind == "low"],
        "resistance": [pivot.price for pivot in pivots if pivot.kind == "high"],
    }
