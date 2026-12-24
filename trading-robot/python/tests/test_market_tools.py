import unittest

from trading_robot.fibonacci import retracement_levels
from trading_robot.market_structure import confirmed_pivots, support_resistance_levels


class FibonacciTests(unittest.TestCase):
    def test_uptrend_retracements(self):
        levels = retracement_levels(100, 200, levels=(0, 0.5, 1))
        self.assertEqual(levels, {0.0: 200.0, 0.5: 150.0, 1.0: 100.0})

    def test_downtrend_retracements(self):
        levels = retracement_levels(100, 200, levels=(0, 0.5, 1), direction="down")
        self.assertEqual(levels, {0.0: 100.0, 0.5: 150.0, 1.0: 200.0})

    def test_invalid_swing_is_rejected(self):
        with self.assertRaises(ValueError):
            retracement_levels(200, 100)


class MarketStructureTests(unittest.TestCase):
    def test_pivot_is_only_confirmed_after_right_bars(self):
        highs = [2, 3, 5, 4, 3, 4]
        lows = [1, 2, 3, 2, 1, 2]
        pivots = confirmed_pivots(highs, lows, left=1, right=2)
        top = next(p for p in pivots if p.kind == "high")
        self.assertEqual(top.index, 2)
        self.assertEqual(top.confirmed_at, 4)

    def test_support_and_resistance_are_separated(self):
        highs = [2, 5, 3, 4, 2]
        lows = [1, 3, 2, 0, 1]
        pivots = confirmed_pivots(highs, lows, left=1, right=1)
        levels = support_resistance_levels(pivots)
        self.assertTrue(levels["support"])
        self.assertTrue(levels["resistance"])

    def test_misaligned_candles_are_rejected(self):
        with self.assertRaises(ValueError):
            confirmed_pivots([2, 3], [1])


if __name__ == "__main__":
    unittest.main()
