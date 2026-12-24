import unittest

from trading_robot.risk import AccountState, TradeProposal, evaluate_trade


class RiskTests(unittest.TestCase):
    def setUp(self):
        self.account = AccountState(True, True, True, 0.5, 0, 1.0)
        self.proposal = TradeProposal("EURUSD", "long", 1.1, 1.09, 1.12, 0.5, 1.0)

    def test_valid_demo_proposal_passes_prechecks(self):
        self.assertTrue(evaluate_trade(self.account, self.proposal).approved)

    def test_real_account_is_blocked(self):
        account = AccountState(False, True, True, 0.0, 0, 0.0)
        result = evaluate_trade(account, self.proposal)
        self.assertFalse(result.approved)
        self.assertIn("modo demo obrigatorio: conta real bloqueada", result.reasons)

    def test_disconnect_and_invalid_data_block(self):
        account = AccountState(True, False, False, 0.0, 0, 0.0)
        self.assertFalse(evaluate_trade(account, self.proposal).approved)

    def test_daily_loss_limit_blocks(self):
        account = AccountState(True, True, True, 3.0, 0, 0.0)
        self.assertFalse(evaluate_trade(account, self.proposal).approved)

    def test_invalid_stop_loss_blocks(self):
        proposal = TradeProposal("EURUSD", "long", 1.1, 1.11, 1.12, 0.5, 1.0)
        self.assertFalse(evaluate_trade(self.account, proposal).approved)

    def test_position_limit_blocks(self):
        account = AccountState(True, True, True, 0.0, 3, 0.0)
        self.assertFalse(evaluate_trade(account, self.proposal).approved)


if __name__ == "__main__":
    unittest.main()
