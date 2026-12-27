import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { collect, type Venue } from "../src/collect.ts";
import { formatMetrics } from "../src/metrics.ts";
import { createExporter } from "../src/server.ts";

const quote = { last: 101, bid: 99, ask: 101, funding: -0.0001 };
const market = { venue: "gateio", symbol: "BTC_USDT" };
const ok: Venue = { ...market, read: async () => quote };

test("Prometheus gauge metadata, labels, spread, negative funding and final newline", async () => {
  const text = await formatMetrics([{ ...market, quote }]);
  for (const [name, value] of Object.entries({
    up: 1,
    last_price: 101,
    bid_price: 99,
    ask_price: 101,
    spread: 2,
    spread_bps: 200,
    funding_rate: -0.0001,
    funding_up: 1,
  })) {
    assert.ok(text.includes(`# HELP exchange_${name} `), name);
    assert.ok(text.includes(`# TYPE exchange_${name} gauge\n`), name);
    assert.ok(text.includes(`exchange_${name}{venue="gateio",symbol="BTC_USDT"} ${value}\n`), name);
  }
  assert.ok(text.endsWith("\n"));
});

test("absolute funding and missing funding stay distinct from decimal zero", async () => {
  const text = await formatMetrics([
    { ...market, quote: { ...quote, funding: 0 } },
    {
      venue: "kraken",
      symbol: "PF_XBTUSD",
      quote: { ...quote, funding: undefined, fundingAbsolute: -0.0001 },
    },
    { venue: "htx", symbol: "BTC-USDT", quote: { ...quote, funding: undefined } },
  ]);
  assert.match(text, /exchange_funding_rate\{venue="gateio",symbol="BTC_USDT"\} 0\n/);
  assert.match(text, /exchange_funding_absolute\{venue="kraken",symbol="PF_XBTUSD"\} -0.0001/);
  assert.doesNotMatch(text, /exchange_funding_rate\{venue="(kraken|htx)"/);
  assert.match(text, /exchange_funding_up\{venue="htx",symbol="BTC-USDT"\} 0/);
  assert.match(text, /exchange_up\{venue="htx",symbol="BTC-USDT"\} 1/);
});

test("invalid quotes, crossed books, and slow responses fail individually", async () => {
  const results = await collect(
    [
      ok,
      { ...ok, read: async () => ({ ...quote, ask: "Infinity" }) },
      { ...ok, read: async () => ({ ...quote, ask: 90 }) },
      { ...ok, read: async () => ({ ...quote, last: null }) },
      { ...ok, read: async () => ({ ...quote, bid: "" }) },
      { ...ok, read: () => new Promise(() => {}) },
    ],
    20,
  );
  assert.deepEqual(
    results.map((r) => r.error),
    [undefined, "invalid quote", "invalid quote", "invalid quote", "invalid quote", "timeout"],
  );
});

test("health is local and partial scrapes return 200 without stale values or errors", async (t) => {
  let reads = 0;
  const server = createExporter([
    ok,
    {
      venue: "bybit",
      symbol: "BTCUSDT",
      read: async () => {
        if (++reads > 1) throw new Error("upstream diagnostic");
        return quote;
      },
    },
  ]);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = `http://127.0.0.1:${address.port}`;
  assert.equal(await (await fetch(`${base}/health`)).text(), "ok\n");
  assert.equal((await fetch(`${base}/unknown`)).status, 404);
  assert.equal((await fetch(`${base}/metrics`, { method: "POST" })).status, 405);
  assert.equal(reads, 0);
  assert.match(await (await fetch(`${base}/metrics`)).text(), /exchange_last_price\{venue="bybit"/);
  const response = await fetch(`${base}/metrics`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/plain; version=0\.0\.4/);
  const body = await response.text();
  assert.match(body, /exchange_up\{venue="bybit",symbol="BTCUSDT"\} 0/);
  assert.match(body, /exchange_last_price\{venue="gateio",symbol="BTC_USDT"\} 101/);
  assert.doesNotMatch(body, /exchange_last_price\{venue="bybit"|upstream diagnostic/);
});

test("overlapping scrapes share one round of SDK calls", { timeout: 3000 }, async (t) => {
  let reads = 0;
  let requests = 0;
  const gate = Promise.withResolvers<void>();
  const server = createExporter([
    {
      ...ok,
      read: async () => {
        reads++;
        await gate.promise;
        return quote;
      },
    },
  ]);
  server.on("request", () => {
    if (++requests === 2) gate.resolve();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/metrics`;
  const [first, second] = await Promise.all([fetch(url), fetch(url)]);
  assert.equal(first.status, 200);
  assert.equal(await first.text(), await second.text());
  assert.equal(reads, 1);
});
