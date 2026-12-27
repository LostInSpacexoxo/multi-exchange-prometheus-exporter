# Public market exporter v0.1.0

## Goal

Expose keyless BTC market data from Gate.io, KuCoin, Coinbase, Hyperliquid, Kraken, HTX, Binance, Bybit, OKX and Bitget for Prometheus and Grafana.

## Decisions

- Use the published TypeScript SDKs directly with their broker defaults intact. Only call public market data methods. Include no key handling, trading or telemetry.
- Prefer perpetual contracts for funding. Label each venue's native symbol and document price and funding semantics. Omit unavailable values.
- Serve Prometheus text at /metrics and process health at /health. Bound collection time and share simultaneous scrapes. Report per-market success separately so one outage cannot hide other venues.

## Acceptance criteria

All ten venues have typed SDK adapters. Valid quotes yield price, best bid and ask, and spread gauges. Funding is a decimal rate when available. Failed markets report failure without stale prices. The MIT package installs and runs in isolation. The README documents commands, sample output and SDK links.

## Test plan

Exercise real clients against intercepted HTTP responses offline, including partial failure, formatting, timeouts and HTTP endpoints. Run typecheck, lint, build and tests. Inspect the packed archive for sensitive material and smoke-test an isolated installation. Provide an opt-in RUN_LIVE_TESTS=1 public probe with per-venue PASS/FAIL. The standing prohibition on production API access precludes executing that probe against production during this task.
