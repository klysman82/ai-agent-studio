"""Travas deterministicas de seguranca; nunca enviam ordens."""

from dataclasses import dataclass


@dataclass(frozen=True)
class RiskLimits:
    max_daily_loss_pct: float = 3.0
    max_open_positions: int = 3
    max_total_exposure_pct: float = 10.0


@dataclass(frozen=True)
class AccountState:
    is_demo: bool
    connected: bool
    data_valid: bool
    daily_loss_pct: float
    open_positions: int
    current_exposure_pct: float


@dataclass(frozen=True)
class TradeProposal:
    symbol: str
    direction: str
    entry: float
    stop_loss: float
    take_profit: float
    risk_pct: float
    exposure_pct: float


@dataclass(frozen=True)
class RiskDecision:
    approved: bool
    reasons: tuple[str, ...]


def evaluate_trade(
    account: AccountState,
    proposal: TradeProposal,
    limits: RiskLimits = RiskLimits(),
    *,
    demo_only: bool = True,
) -> RiskDecision:
    """Valida pre-condicoes. A aprovacao nao envia nem garante execucao de ordem."""
    reasons: list[str] = []
    if not account.connected:
        reasons.append("corretora desconectada")
    if not account.data_valid:
        reasons.append("dados de mercado invalidos ou incompletos")
    if demo_only and not account.is_demo:
        reasons.append("modo demo obrigatorio: conta real bloqueada")
    if account.daily_loss_pct >= limits.max_daily_loss_pct:
        reasons.append("limite de perda diaria atingido")
    if account.open_positions >= limits.max_open_positions:
        reasons.append("limite de posicoes abertas atingido")
    if account.current_exposure_pct + proposal.exposure_pct > limits.max_total_exposure_pct:
        reasons.append("limite de exposicao total seria excedido")
    if not proposal.symbol.strip():
        reasons.append("ativo nao informado")
    if proposal.direction not in {"long", "short"}:
        reasons.append("direcao deve ser long ou short")
    if proposal.entry <= 0 or proposal.stop_loss <= 0 or proposal.take_profit <= 0:
        reasons.append("precos devem ser positivos")
    elif proposal.direction == "long":
        if not proposal.stop_loss < proposal.entry < proposal.take_profit:
            reasons.append("compra exige stop abaixo da entrada e alvo acima")
    elif proposal.direction == "short":
        if not proposal.take_profit < proposal.entry < proposal.stop_loss:
            reasons.append("venda exige alvo abaixo da entrada e stop acima")
    if proposal.risk_pct <= 0 or proposal.risk_pct > limits.max_daily_loss_pct:
        reasons.append("risco proposto fora do limite permitido")
    if proposal.exposure_pct <= 0:
        reasons.append("exposicao proposta deve ser positiva")
    return RiskDecision(approved=not reasons, reasons=tuple(reasons))
