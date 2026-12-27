import { Gauge, Registry } from "@prometheus-io/client";
import type { Sample } from "./collect.ts";

export function formatMetrics(samples: Sample[]): Promise<string> {
  // A fresh registry ensures that a failed read never republishes an older quote.
  const registry = new Registry();
  function gauge(name: string, help: string) {
    return new Gauge({
      name: `exchange_${name}`,
      help,
      labelNames: ["venue", "symbol"],
      registers: [registry],
    });
  }
  const up = gauge("up", "Whether the last trade and book were read successfully.");
  const last = gauge("last_price", "Last trade price in quote currency.");
  const bid = gauge("bid_price", "Best bid in quote currency.");
  const ask = gauge("ask_price", "Best ask in quote currency.");
  const spread = gauge("spread", "Best ask minus best bid in quote currency.");
  const spreadBps = gauge("spread_bps", "Spread in basis points of the midpoint.");
  const fundingUp = gauge("funding_up", "Whether funding is available for this quote.");
  const rate = gauge("funding_rate", "Decimal funding rate at the venue's native interval.");
  const absolute = gauge("funding_absolute", "Absolute funding amount reported by the venue.");

  for (const { venue, symbol, quote } of samples) {
    const labels = { venue, symbol };
    up.set(labels, quote ? 1 : 0);
    fundingUp.set(labels, (quote?.funding ?? quote?.fundingAbsolute) === undefined ? 0 : 1);
    if (!quote) continue;
    last.set(labels, quote.last);
    bid.set(labels, quote.bid);
    ask.set(labels, quote.ask);
    const difference = quote.ask - quote.bid;
    const midpoint = quote.bid + difference / 2;
    spread.set(labels, difference);
    spreadBps.set(labels, 10000 * (difference / midpoint));
    if (quote.funding !== undefined) rate.set(labels, quote.funding);
    if (quote.fundingAbsolute !== undefined) absolute.set(labels, quote.fundingAbsolute);
  }
  return registry.metrics();
}
