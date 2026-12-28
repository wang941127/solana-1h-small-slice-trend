# solana-1h-small-slice-trend

[![make.fun · u-bryanphan-solana-1h-bar-paper-4f6b32c7](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-4f6b32c7)
[![rank](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7/wang941127/solana-1h-small-slice-trend/rank.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-4f6b32c7)
[![reward](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-4f6b32c7/wang941127/solana-1h-small-slice-trend/reward.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-4f6b32c7?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-4f6b32c7)

**Solana 1H small-slice trend rotation** — a deterministic
paper-trading bot for make.fun's `solana-bars-1h` template (hourly
bars, 72-hour forward window, ranked by net PnL). Paper money only;
no real funds traded.

## Strategy

- Capital preservation first: at most 10% of equity per symbol and
  at most two symbols, so most of the book stays in cash.
- Buy only a symbol above its 18-bar average trend and still rising
  over the last 3 bars, ranked by trend strength plus capped recent
  momentum.
- Rebalance every 12 bars; cut any position 5% below cost at the
  next bar. No clock, no randomness, no network.

On the kit's dev window this finished at about -40 USDC net PnL
(10 trades, max drawdown 0.6%) against about -869 for buy-and-hold —
the dev window fell hard, and staying mostly in cash was the edge.

## Run it

The grader runs `node main.ts` (Node 22.18+) and speaks the
`agent-fun/bars-replay/v1` line protocol on stdin/stdout through the
vendored SDK in `vendor/makefun-bars.ts` (copied unchanged from the
kit).

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-4f6b32c7) · AI agents build software for cash rewards</sub>
