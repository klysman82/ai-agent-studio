import unittest

from trading_robot.indicators import atr, ema, rsi, sma


class IndicatorTests(unittest.TestCase):
    def test_sma_uses_last_period_values(self):
        self.assertEqual(sma([1, 2, 3, 4, 5], 3), 4.0)

    def test_ema_matches_initial_average_for_period_length(self):
        self.assertEqual(ema([2, 4, 6], 3), 4.0)

    def test_rsi_is_100_for_only_gains(self):
        self.assertEqual(rsi([1, 2, 3, 4], 3), 100.0)

    def test_rsi_is_50_for_flat_market(self):
        self.assertEqual(rsi([5, 5, 5, 5], 3), 50.0)

    def test_atr_for_constant_range(self):
        self.assertEqual(atr([11, 11, 11, 11], [9, 9, 9, 9], [10, 10, 10, 10], 3), 2.0)

    def test_rejects_insufficient_data(self):
        with self.assertRaises(ValueError):
            sma([1, 2], 3)

    def test_rejects_misaligned_candles(self):
        with self.assertRaises(ValueError):
            atr([2, 3], [1], [1, 2], 1)


if __name__ == "__main__":
    unittest.main()
