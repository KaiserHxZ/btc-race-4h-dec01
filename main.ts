// BTC scalp bot: grid around a core long position, 1-minute cbBTC bars.
//
// Idea, in one line: stay invested in the asset by default, and trade a
// small tranche back and forth as price moves a grid step away from the
// last trade, selling strength and buying weakness, never emptying the
// core position. The anchor moves only when a trade happens, so the bot
// never buys back above the price it last sold at until price truly
// falls back. Buys trigger on a smaller fall than sells need to rise,
// because falls in this market reverse sooner than rises extend. No
// shorts, no leverage, one position.
//
// Variant I (core grid, ratchet anchor, asymmetric steps). Parameters
// are tuned only by grading this file on the published dev window
// through the kit's grade-local command; nothing here reads the
// dataset, the clock, or the environment.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// --- Variant I parameters (all in basis points unless noted) ---
const SELL_STEP_BPS = 22;
const BUY_STEP_BPS = 16;
const TRANCHE_QUOTE_UNITS = 105_000_000n;
const CORE_MIN_QUOTE_UNITS = 200_000_000n;
const MAX_SLIPPAGE_BPS = 100;

function qtyForAmount(
  amount: bigint,
  priceScaled: bigint,
  priceScale: number,
  qtyScale: number,
  quoteScale: number,
): bigint {
  return (
    (amount * 10n ** BigInt(qtyScale + priceScale)) /
    (priceScaled * 10n ** BigInt(quoteScale))
  );
}

let anchor: number | null = null;
let started = false;

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];
    if (state.warmingUp) return [];

    const info = state.symbols.get(SYMBOL);
    if (info === undefined) return [];
    const priceScale = info.price_scale;
    const qtyScale = info.qty_scale;
    const quoteScale = state.hello.capital.quote_scale;
    const close = Number(BigInt(bar.c)) / 10 ** priceScale;
    const closeScaled = BigInt(bar.c);

    const pos = state.positions.get(SYMBOL);
    const holding = pos !== undefined && pos.qty > 0n;

    // --- Start: buy the core with nearly all cash on the first bar. ---
    if (!started) {
      started = true;
      anchor = close;
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: (state.cash * 999n) / 1000n,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    if (anchor === null) anchor = close;
    if (!holding) {
      anchor = close;
      if (state.cash < 100_000_000n) return [];
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: (state.cash * 999n) / 1000n,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }

    const moveBps = ((close - anchor) / anchor) * 10000;

    // --- Grid up: sell one tranche, keeping the core intact. ---
    if (moveBps >= SELL_STEP_BPS && pos !== undefined) {
      const trancheQty = qtyForAmount(
        TRANCHE_QUOTE_UNITS,
        closeScaled,
        priceScale,
        qtyScale,
        quoteScale,
      );
      const coreQty = qtyForAmount(
        CORE_MIN_QUOTE_UNITS,
        closeScaled,
        priceScale,
        qtyScale,
        quoteScale,
      );
      const maxSell = pos.qty - coreQty;
      if (maxSell >= trancheQty && trancheQty > 0n) {
        anchor = close;
        return [
          {
            side: 'sell',
            symbol: SYMBOL,
            qty: trancheQty,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
      return [];
    }

    // --- Grid down: buy one tranche back with idle cash. ---
    if (moveBps <= -BUY_STEP_BPS) {
      if (state.cash >= TRANCHE_QUOTE_UNITS) {
        anchor = close;
        return [
          {
            side: 'buy',
            symbol: SYMBOL,
            notional_quote_units: TRANCHE_QUOTE_UNITS,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
      return [];
    }
    return [];
  },
});
