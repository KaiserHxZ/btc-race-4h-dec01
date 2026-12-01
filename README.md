# BTC Race 4h — Core Grid Bot

[![make.fun](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/KaiserHxZ/btc-race-4h-dec01/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/KaiserHxZ/btc-race-4h-dec01/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000)

Entry for [BTC scalp race on 1-minute bars: race a trading bot live for 4 hours](https://make.fun/bounty/btc-race-4h-20261201-1000) (competition `btc-race-4h-20261201-1000`).

## Strategy

A grid around a core long position, trading Coinbase Wrapped BTC (CBBTC)
against USDC on 1-minute bars through the `agent-fun/bars-replay/v1`
protocol (see `main.ts`, which uses the kit SDK shim in `vendor/`).

1. On the first bar, buy the core with nearly all of the $1,000 starting
   cash and set the grid anchor to that bar's close.
2. When the close rises 22 bps above the anchor, sell one $105 tranche,
   keeping at least a $200 core position; move the anchor to the close.
3. When the close falls 16 bps below the anchor, buy one $105 tranche
   back with idle cash; move the anchor to the close.
4. The anchor moves only when a trade happens, so the bot never buys
   back above the price it last sold at until price truly falls back.

No shorts, no leverage, one position, standard library only, fully
deterministic: no clock, no network, no randomness.

## Measured dev-window numbers

Graded with the kit's `grade-local` command (`--driver process`) on the
published 24-hour dev window (1,440 bars):

- Net PnL: **+$24.32 USDC** (after all fees, slippage and price impact),
  which passes the dev gate (above $0).
- Trades: **41** filled orders, 0 rejected.
- Maximum drawdown: **3.26%** (limit 25%).
- Fees: $2.41. Net PnL at 2x fees: **+$21.90 USDC**.
- Exposure: 93.3% of the window invested.

## Limitation, stated plainly

On the dev window the trades cluster: a long quiet stretch produced no
trades at all, and no rolling 240-bar window reached 20 trades
(minimum 0, median 4, maximum 19). The race guardrail needs at least
20 trades on the 4-hour race window, so whether this entry meets the
bar there depends on how active that window turns out to be. The grid
was kept as graded because every variant that spread trades evenly
across the dev window lost money there.

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript).
- `vendor/makefun-bars.ts` — the kit SDK shim, copied byte-for-byte.
- `LICENSE` — MIT.
- `.makefun/owner.json` — claim file naming the entrant's wallet.
