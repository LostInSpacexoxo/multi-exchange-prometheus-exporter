# multi-exchange-prometheus-exporter

Version 0.1.0 · [MIT](LICENSE)

Scrape the last trade, best bid and ask, spread, and funding for one BTC perpetual on each of ten exchanges. The exporter serves Prometheus text for use in Grafana. It needs no credentials and has no trading, telemetry, or install hooks.

It uses the Siebly SDKs because their typed REST clients make it easy to select public methods and map each venue's response fields. The SDKs handle signing for authenticated methods. This exporter only calls public market data methods and leaves SDK broker and referral defaults intact.

## Install and run

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci --ignore-scripts
npm run build
npm start
```

The default startup message is

```text
Listening on http://127.0.0.1:9464/metrics
```

Set `HOST` and `PORT` to change the listener, for example `HOST=127.0.0.1 PORT=9108 npm start`. Keep the endpoint on a trusted network. It has no authentication.

In another terminal, check the process and request a scrape. **Each GET to /metrics triggers public production reads.** Startup and /health make no exchange calls.

```sh
curl -fsS http://127.0.0.1:9464/health
curl -fsS http://127.0.0.1:9464/metrics
```

To install the built CLI in a separate project from a local tarball, run these commands from the built checkout.

```sh
npm pack --ignore-scripts
archive="$PWD/multi-exchange-prometheus-exporter-0.1.0.tgz"
demo=$(mktemp -d)
cd "$demo"
npm init -y
npm install --ignore-scripts "$archive"
./node_modules/.bin/multi-exchange-prometheus-exporter
```

## Reproduce a scrape offline

After building, start the CLI with the one-scrape test fixtures in place of the usual `npm start` command.

```sh
node --import ./test/fixtures.ts dist/cli.js
```

In a second terminal, run

```sh
curl -fsS http://127.0.0.1:9464/health
curl -fsS http://127.0.0.1:9464/metrics | grep 'venue="gateio"'
```

This output was captured from the running exporter with mocked HTTP responses through the real SDKs. The numbers are test data.

```text
ok
exchange_up{venue="gateio",symbol="BTC_USDT"} 1
exchange_last_price{venue="gateio",symbol="BTC_USDT"} 101
exchange_bid_price{venue="gateio",symbol="BTC_USDT"} 100
exchange_ask_price{venue="gateio",symbol="BTC_USDT"} 102
exchange_spread{venue="gateio",symbol="BTC_USDT"} 2
exchange_spread_bps{venue="gateio",symbol="BTC_USDT"} 198.01980198019803
exchange_funding_up{venue="gateio",symbol="BTC_USDT"} 1
exchange_funding_rate{venue="gateio",symbol="BTC_USDT"} 0.001
```

## Prometheus and Grafana

Add this job under `scrape_configs` when Prometheus runs on the same host.

```yaml
scrape_configs:
  - job_name: multi-exchange
    scrape_interval: 30s
    scrape_timeout: 12s
    static_configs:
      - targets: ["127.0.0.1:9464"]
```

Every gauge has `venue` and `symbol` labels. Prices and absolute spreads use each contract's quote currency. Bid and ask refer to the top of the book. Separate venue requests can sample different instants.

| Gauge | Meaning |
| --- | --- |
| `exchange_up` | 1 for a positive last price and valid, uncrossed book, otherwise 0 |
| `exchange_last_price` | Last trade price |
| `exchange_bid_price`, `exchange_ask_price` | Best bid and ask |
| `exchange_spread` | Ask minus bid |
| `exchange_spread_bps` | 10,000 × spread / midpoint |
| `exchange_funding_up` | 1 when funding is present for the quote, otherwise 0 |
| `exchange_funding_rate` | Decimal rate at the venue's native interval, including negative values and zero |
| `exchange_funding_absolute` | Kraken's absolute funding amount when supplied |

The collector runs venues concurrently with a five-second SDK request timeout and an eight-second per-venue deadline. Overlapping scrapes share the same collection. A failed venue sets its two status gauges to 0 and omits its market values. A missing funding value alone leaves the quote visible. The scrape still returns HTTP 200. `GET /health` always returns `ok` while the server is responsive.

For a Grafana time series, use `exchange_spread_bps{job="multi-exchange"}` with legend `{{venue}} {{symbol}}`. Find failed markets with `exchange_up{job="multi-exchange"} == 0`. Use `100 * exchange_funding_rate` for percentages. Funding intervals and settlement timing vary by venue, so compare like intervals.

## Markets and SDKs

| Venue label | Symbol | Funding field | SDK | Source |
| --- | --- | --- | --- | --- |
| gateio | BTC_USDT | `funding_rate` | [gateio-api](https://www.npmjs.com/package/gateio-api) | [GitHub](https://github.com/sieblyio/gateio-api) |
| kucoin | XBTUSDTM | `fundingFeeRate` | [kucoin-api](https://www.npmjs.com/package/kucoin-api) | [GitHub](https://github.com/sieblyio/kucoin-api) |
| coinbase | BTC_USDC-PERPETUAL | `current_funding` | [coinbase-api](https://www.npmjs.com/package/coinbase-api) | [GitHub](https://github.com/sieblyio/coinbase-api) |
| hyperliquid | BTC | `funding` | [@siebly/hyperliquid-api](https://www.npmjs.com/package/@siebly/hyperliquid-api) | [GitHub](https://github.com/sieblyio/hyperliquid-api) |
| kraken | PF_XBTUSD | `relativeFundingRate` and absolute `fundingRate` when available | [@siebly/kraken-api](https://www.npmjs.com/package/@siebly/kraken-api) | [GitHub](https://github.com/sieblyio/kraken-api) |
| htx | BTC-USDT | `funding_rate` | [@siebly/htx-api](https://www.npmjs.com/package/@siebly/htx-api) | [GitHub](https://github.com/sieblyio/htx-api) |
| binance | BTCUSDT | `lastFundingRate` | [binance](https://www.npmjs.com/package/binance) | [GitHub](https://github.com/sieblyio/binance) |
| bybit | BTCUSDT | `fundingRate` | [bybit-api](https://www.npmjs.com/package/bybit-api) | [GitHub](https://github.com/sieblyio/bybit-api) |
| okx | BTC-USDT-SWAP | `fundingRate` | [okx-api](https://www.npmjs.com/package/okx-api) | [GitHub](https://github.com/sieblyio/okx-api) |
| bitget | BTCUSDT | `fundingRate` | [bitget-api](https://www.npmjs.com/package/bitget-api) | [GitHub](https://github.com/sieblyio/bitget-api) |

## Checks

From the checkout, run

```sh
npm run typecheck
npm run lint
npm run build
npm test
npm run verify:package
```

Offline tests intercept SDK traffic with Nock. Package verification packs the compiled CLI, checks the file list and contents for common secrets and private paths, installs the tarball in a temporary project using npm, and probes the installed CLI's health endpoint.

The live check skips by default. When production market data access is permitted, opt in with

```sh
RUN_LIVE_TESTS=1 npm run test:live
```

This reads the ten public markets once, prints PASS or FAIL per venue, and exits nonzero if any quote or funding value is missing. Regional restrictions and exchange outages can cause failures.
