import nock from "nock";

// Preload with node --import to exercise one full scrape without network access.
nock.disableNetConnect();
nock("https://api.gateio.ws")
  .get("/api/v4/futures/usdt/tickers")
  .query({ contract: "BTC_USDT" })
  .reply(200, [
    {
      contract: "BTC_USDT",
      last: "101",
      highest_bid: "100",
      lowest_ask: "102",
      funding_rate: "0.001",
    },
  ]);
nock("https://api-futures.kucoin.com")
  .get("/api/v1/ticker")
  .query({ symbol: "XBTUSDTM" })
  .reply(200, {
    code: "200000",
    data: { symbol: "XBTUSDTM", price: "101", bestBidPrice: "100", bestAskPrice: "102" },
  })
  .get("/api/v1/contracts/XBTUSDTM")
  .reply(200, {
    code: "200000",
    data: { symbol: "XBTUSDTM", fundingFeeRate: 0.001 },
  });
nock("https://drb.coinbase.com")
  .post("/api/v2", {
    jsonrpc: "2.0",
    id: 1,
    method: "public/ticker",
    params: { instrument_name: "BTC_USDC-PERPETUAL" },
  })
  .reply(200, {
    jsonrpc: "2.0",
    id: 1,
    result: {
      instrument_name: "BTC_USDC-PERPETUAL",
      last_price: 101,
      best_bid_price: 100,
      best_ask_price: 102,
      current_funding: 0.001,
    },
  });
const meta = {
  universe: [
    { name: "ETH", szDecimals: 4 },
    { name: "BTC", szDecimals: 5 },
  ],
};
nock("https://api.hyperliquid.xyz")
  .post("/info", { type: "allPerpMetas" })
  .reply(200, [meta])
  .post("/info", { type: "spotMeta" })
  .reply(200, { universe: [], tokens: [] })
  .post("/info", { type: "perpDexs" })
  .reply(200, [null])
  .post("/info", { type: "metaAndAssetCtxs" })
  .reply(200, [meta, [{ funding: "0" }, { funding: "0.001" }]])
  .post("/info", { type: "l2Book", coin: "BTC" })
  .reply(200, { coin: "BTC", levels: [[{ px: "100" }], [{ px: "102" }]] })
  .post("/info", { type: "recentTrades", coin: "BTC" })
  .reply(200, [
    { coin: "BTC", px: "99", time: 1 },
    { coin: "BTC", px: "101", time: 3 },
    { coin: "BTC", px: "103", time: 2 },
  ]);
nock("https://futures.kraken.com")
  .get("/derivatives/api/v3/tickers/PF_XBTUSD")
  .reply(200, {
    result: "success",
    ticker: {
      symbol: "pf_xbtusd",
      last: 101,
      bid: 100,
      ask: 102,
      fundingRate: 0.1,
      relativeFundingRate: 0.001,
    },
  });
nock("https://api.hbdm.com")
  .get("/linear-swap-ex/market/detail/merged")
  .query({ contract_code: "BTC-USDT" })
  .reply(200, { status: "ok", tick: { close: "101", bid: [100, 5], ask: [102, 7] } })
  .get("/linear-swap-api/v1/swap_funding_rate")
  .query({ contract_code: "BTC-USDT" })
  .reply(200, { status: "ok", data: { contract_code: "BTC-USDT", funding_rate: "0.001" } });
const symbol = "BTCUSDT";
nock("https://fapi.binance.com")
  .get("/fapi/v2/ticker/price")
  .query({ symbol })
  .reply(200, { symbol, price: "101" })
  .get("/fapi/v1/ticker/bookTicker")
  .query({ symbol })
  .reply(200, { symbol, bidPrice: "100", askPrice: "102" })
  .get("/fapi/v1/premiumIndex")
  .query({ symbol })
  .reply(200, { symbol, lastFundingRate: "0.001" });
nock("https://api.bybit.com")
  .get("/v5/market/tickers")
  .query({ category: "linear", symbol })
  .reply(200, {
    retCode: 0,
    result: {
      category: "linear",
      list: [
        { symbol, lastPrice: "101", bid1Price: "100", ask1Price: "102", fundingRate: "0.001" },
      ],
    },
  });
const instId = "BTC-USDT-SWAP";
nock("https://www.okx.com")
  .get("/api/v5/market/ticker")
  .query({ instId })
  .reply(200, { code: "0", msg: "", data: [{ instId, last: "101", bidPx: "100", askPx: "102" }] })
  .get("/api/v5/public/funding-rate")
  .query({ instId })
  .reply(200, { code: "0", msg: "", data: [{ instId, fundingRate: "0.001" }] });
nock("https://api.bitget.com")
  .get("/api/v2/mix/market/ticker")
  .query({ symbol, productType: "USDT-FUTURES" })
  .reply(200, {
    code: "00000",
    data: [{ symbol, lastPr: "101", bidPr: "100", askPr: "102", fundingRate: "0.001" }],
  });
