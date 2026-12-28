// Solana 1H paper bot: small-slice trend rotation, mostly cash.
//
// Hourly Solana memecoin bars chop hard and the dev window fell
// hard, so capital preservation is the edge: this bot only buys a
// symbol that is (a) above its 18-bar average trend and (b) still
// rising over the last 3 bars, and even then it risks only a small
// slice of equity per symbol, keeping most capital in cash. It
// holds at most two symbols, rebalances every 12 bars, cuts a
// position that falls 5% below cost, and keeps maximum drawdown
// far inside the 25% guardrail while still clearing the 8-trade
// minimum. Fully deterministic: no clock, no randomness, no network.

import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const TREND_BARS = 18;
const DIP_BARS = 3;
const REBALANCE_EVERY = 12; // 8-bar churn lost more to fees in dev grading
const HOLD_TOP = 2;
const STOP_LOSS = 0.95;
// Risk budget: at most 10% of equity per symbol, so even a bad
// window for both holdings cannot drag the book far below cash.
const SLICE_BPS = 1000;
const MAX_SLIPPAGE_BPS = 300;

const history = new Map<string, number[]>();
let nextDecision = TREND_BARS;
let pendingBuys: string[] | null = null;

function mean(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total / values.length;
}

/** Score: uptrend strength plus fresh momentum, capped for spikes. */
function score(symbol: string): number | null {
  const series = history.get(symbol);
  if (!series || series.length <= TREND_BARS) return null;
  const now = series[series.length - 1];
  const trendWindow = series.slice(-TREND_BARS);
  const trend = mean(trendWindow);
  if (now <= trend) return null; // only buy inside an uptrend
  const recentBase = series[series.length - 1 - DIP_BARS];
  const recent = now / recentBase - 1;
  if (recent <= 0) return null; // momentum must still be rising
  const trendStrength = now / trend - 1;
  // Cap the recent-move term so one vertical spike cannot dominate
  // the ranking and get chased at its top.
  return trendStrength + Math.min(recent, 0.08);
}

function targets(state: BarsState): string[] {
  const ranked: { symbol: string; value: number }[] = [];
  for (const { symbol } of state.hello.symbols) {
    const value = score(symbol);
    if (value !== null) ranked.push({ symbol, value });
  }
  ranked.sort((a, b) => b.value - a.value || (a.symbol < b.symbol ? -1 : 1));
  const slots = Math.min(HOLD_TOP, state.hello.caps.max_open_positions);
  return ranked.slice(0, slots).map((r) => r.symbol);
}

function buyOrders(state: BarsState, symbols: readonly string[]): BuyInput[] {
  const { caps, fees } = state.hello;
  const room = Math.min(HOLD_TOP, caps.max_open_positions) - state.positions.size;
  const fresh = symbols.filter((s) => !state.positions.has(s) && state.close(s) !== null);
  const coming = fresh.slice(0, Math.max(0, room));
  if (coming.length === 0) return [];
  const even = state.cash / BigInt(coming.length);
  const cap = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
  const budget = (BigInt(SLICE_BPS) * state.equity) / BPS;
  const slice = [even, cap, budget].reduce((a, b) => (a < b ? a : b));
  if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) return [];
  return coming.map((symbol) => ({
    side: 'buy' as const,
    symbol,
    notional_quote_units: slice,
    max_slippage_bps: MAX_SLIPPAGE_BPS,
  }));
}

await runBars({
  onHello(state) {
    nextDecision = Math.max(TREND_BARS, state.warmupBars);
  },
  onBatch(state, batch) {
    for (const { symbol, price_scale } of state.hello.symbols) {
      const series = history.get(symbol) ?? [];
      const close = state.close(symbol);
      if (close !== null) series.push(Number(close) / 10 ** price_scale);
      history.set(symbol, series);
    }
    if (state.warmingUp) return [];

    // Stop-loss between decisions.
    const stops: OrderInput[] = [];
    for (const [symbol, position] of state.positions) {
      if (state.close(symbol) === null || position.cost === 0n) continue;
      if (Number(state.value(symbol, position.qty)) < STOP_LOSS * Number(position.cost)) {
        stops.push({
          side: 'sell',
          symbol,
          qty: position.qty,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        });
      }
    }
    if (stops.length > 0) {
      pendingBuys = null;
      return stops;
    }

    if (pendingBuys !== null) {
      const orders = buyOrders(state, pendingBuys);
      pendingBuys = null;
      return orders;
    }
    if (batch.seq < nextDecision) return [];
    nextDecision = batch.seq + REBALANCE_EVERY;

    const want = targets(state);
    const sells: OrderInput[] = [...state.positions]
      .filter(([symbol]) => !want.includes(symbol))
      .map(([symbol, p]) => ({
        side: 'sell' as const,
        symbol,
        qty: p.qty,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      }));
    if (sells.length === 0) return buyOrders(state, want);
    pendingBuys = want; // buy next bar, after sell proceeds land
    return sells;
  },
});
