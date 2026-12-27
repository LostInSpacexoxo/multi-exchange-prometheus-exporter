import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import nock from "nock";
import { collect } from "../src/collect.ts";
import { venues } from "../src/venues.ts";

nock.disableNetConnect();
afterEach(() => nock.cleanAll());
after(() => nock.enableNetConnect());

test("all ten SDKs read public BTC perpetual quotes and funding", async () => {
  await import("./fixtures.ts");
  const results = await collect(venues);
  assert.deepEqual(nock.pendingMocks(), []);
  assert.equal(new Set(results.map((r) => r.venue)).size, 10);
  for (const result of results) {
    const extra = result.venue === "kraken" ? { fundingAbsolute: 0.1 } : {};
    assert.deepEqual(
      result.quote,
      { last: 101, bid: 100, ask: 102, funding: 0.001, ...extra },
      result.venue,
    );
  }
});

test("an exchange HTTP failure leaves a second SDK's quote intact", async () => {
  nock("https://api.gateio.ws").get("/api/v4/futures/usdt/tickers").query(true).reply(503);
  nock("https://api.bybit.com")
    .get("/v5/market/tickers")
    .query(true)
    .reply(200, {
      retCode: 0,
      result: {
        list: [
          {
            symbol: "BTCUSDT",
            lastPrice: "99",
            bid1Price: "98",
            ask1Price: "100",
            fundingRate: "0",
          },
        ],
      },
    });
  const results = await collect(venues.filter((v) => ["gateio", "bybit"].includes(v.venue)));
  assert.deepEqual(nock.pendingMocks(), []);
  assert.equal(results.find((r) => r.venue === "gateio")?.quote, undefined);
  assert.equal(results.find((r) => r.venue === "bybit")?.quote?.funding, 0);
});
