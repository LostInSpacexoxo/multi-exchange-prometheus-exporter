if (process.env.RUN_LIVE_TESTS !== "1") {
  console.log("SKIP live reads (set RUN_LIVE_TESTS=1 to enable)");
} else {
  const { collect } = await import("../src/collect.ts");
  const { venues } = await import("../src/venues.ts");
  for (const { venue, symbol, quote, error } of await collect(venues)) {
    if (!quote || quote.funding === undefined) {
      console.error(`FAIL ${venue} ${symbol} ${error ?? "missing funding"}`);
      process.exitCode = 1;
    } else {
      console.log(
        `PASS ${venue} ${symbol} last=${quote.last} bid=${quote.bid} ask=${quote.ask} funding=${quote.funding}`,
      );
    }
  }
}
