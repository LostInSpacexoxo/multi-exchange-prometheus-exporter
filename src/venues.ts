import { FuturesClient as Htx } from "@siebly/htx-api";
import { RestClient as Hyperliquid } from "@siebly/hyperliquid-api";
import { DerivativesClient as Kraken } from "@siebly/kraken-api";
import { USDMClient as Binance } from "binance";
import { RestClientV2 as Bitget } from "bitget-api";
import { RestClientV5 as Bybit } from "bybit-api";
import { CBAdvancedTradeGlobalClient as Coinbase } from "coinbase-api";
import { RestClient as Gate } from "gateio-api";
import { FuturesClient as Kucoin } from "kucoin-api";
import { RestClient as Okx } from "okx-api";
import type { Venue } from "./collect.ts";

const network = { timeout: 5000 };
const gate = new Gate({}, network);
const kucoin = new Kucoin({}, network);
const coinbase = new Coinbase({}, network);
const hyperliquid = new Hyperliquid({}, network);
const kraken = new Kraken({}, network);
const htx = new Htx({}, network);
const binance = new Binance({}, network);
const bybit = new Bybit({}, network);
const okx = new Okx({}, network);
const bitget = new Bitget({}, network);

export const venues: Venue[] = [
  {
    venue: "gateio",
    symbol: "BTC_USDT",
    async read(contract) {
      const rows = await gate.getFuturesTickers({ settle: "usdt", contract });
      const t = rows.find((row) => row.contract === contract);
      return { last: t?.last, bid: t?.highest_bid, ask: t?.lowest_ask, funding: t?.funding_rate };
    },
  },
  {
    venue: "kucoin",
    symbol: "XBTUSDTM",
    async read(symbol) {
      // The public contract carries the funding rate without authentication.
      const [{ data: t }, contract] = await Promise.all([
        kucoin.getTicker({ symbol }),
        kucoin.getSymbol({ symbol }).catch(() => undefined),
      ]);
      return {
        last: t.price,
        bid: t.bestBidPrice,
        ask: t.bestAskPrice,
        funding: contract?.data.fundingFeeRate,
      };
    },
  },
  {
    venue: "coinbase",
    symbol: "BTC_USDC-PERPETUAL",
    async read(instrument_name) {
      const t = await coinbase.getTicker({ instrument_name });
      return {
        last: t.last_price,
        bid: t.best_bid_price,
        ask: t.best_ask_price,
        funding: t.current_funding,
      };
    },
  },
  {
    venue: "hyperliquid",
    symbol: "BTC",
    async read(coin) {
      const [book, trades, assets] = await Promise.all([
        hyperliquid.getOrderBook({ coin }),
        hyperliquid.getRecentTrades({ coin }),
        hyperliquid.getPerpAssetContexts().catch(() => undefined),
      ]);
      const last = trades.reduce((a, b) => (a.time > b.time ? a : b));
      const index = assets?.[0].universe.findIndex((asset) => asset.name === coin) ?? -1;
      return {
        last: last.px,
        bid: book.levels[0][0]?.px,
        ask: book.levels[1][0]?.px,
        funding: assets?.[1][index]?.funding,
      };
    },
  },
  {
    venue: "kraken",
    symbol: "PF_XBTUSD",
    async read(symbol) {
      const { ticker: t } = await kraken.getTicker({ symbol });
      return {
        last: t.last,
        bid: t.bid,
        ask: t.ask,
        funding: t.relativeFundingRate,
        fundingAbsolute: t.fundingRate,
      };
    },
  },
  {
    venue: "htx",
    symbol: "BTC-USDT",
    async read(contract_code) {
      const [{ tick }, funding] = await Promise.all([
        htx.getLinearSwapTicker({ contract_code }),
        htx.getLinearSwapFundingRate({ contract_code }).catch(() => undefined),
      ]);
      return {
        last: tick.close,
        bid: tick.bid[0],
        ask: tick.ask[0],
        funding: funding?.data.funding_rate,
      };
    },
  },
  {
    venue: "binance",
    symbol: "BTCUSDT",
    async read(symbol) {
      const [t, book, mark] = await Promise.all([
        binance.getSymbolPriceTickerV2({ symbol }),
        binance.getSymbolOrderBookTicker({ symbol }),
        binance.getMarkPrice({ symbol }).catch(() => undefined),
      ]);
      return {
        last: t.price,
        bid: book.bidPrice,
        ask: book.askPrice,
        funding: mark?.lastFundingRate,
      };
    },
  },
  {
    venue: "bybit",
    symbol: "BTCUSDT",
    async read(symbol) {
      const { result } = await bybit.getTickers({ category: "linear", symbol });
      const t = result.list.find((row) => row.symbol === symbol);
      return { last: t?.lastPrice, bid: t?.bid1Price, ask: t?.ask1Price, funding: t?.fundingRate };
    },
  },
  {
    venue: "okx",
    symbol: "BTC-USDT-SWAP",
    async read(instId) {
      const [tickers, rates] = await Promise.all([
        okx.getTicker({ instId }),
        okx.getFundingRate({ instId }).catch(() => undefined),
      ]);
      const t = tickers.find((row) => row.instId === instId);
      return {
        last: t?.last,
        bid: t?.bidPx,
        ask: t?.askPx,
        funding: rates?.find((row) => row.instId === instId)?.fundingRate,
      };
    },
  },
  {
    venue: "bitget",
    symbol: "BTCUSDT",
    async read(symbol) {
      const { data } = await bitget.getFuturesTicker({ symbol, productType: "USDT-FUTURES" });
      const t = data.find((row) => row.symbol === symbol);
      return { last: t?.lastPr, bid: t?.bidPr, ask: t?.askPr, funding: t?.fundingRate };
    },
  },
];
