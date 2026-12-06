export type PositionSizeInput = {
  balance: number;
  riskPercent: number;
  stopPips: number;
  pipValuePerLot: number;
};

export type PositionSizeResult = {
  riskAmount: number;
  lots: number;
};

/**
 * Calculates an estimated position size from user-supplied Forex contract data.
 * Returns null for incomplete, non-finite, zero, negative or out-of-range inputs.
 * The pip value must already be expressed in the account currency per standard lot.
 */
export function calculatePositionSize(input: PositionSizeInput): PositionSizeResult | null {
  const { balance, riskPercent, stopPips, pipValuePerLot } = input;
  const values = [balance, riskPercent, stopPips, pipValuePerLot];

  if (!values.every((value) => Number.isFinite(value) && value > 0)) return null;
  if (riskPercent > 100) return null;

  const riskAmount = (balance * riskPercent) / 100;
  const lots = riskAmount / (stopPips * pipValuePerLot);

  if (!Number.isFinite(riskAmount) || !Number.isFinite(lots) || riskAmount <= 0 || lots <= 0) {
    return null;
  }

  return { riskAmount, lots };
}
