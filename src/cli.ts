#!/usr/bin/env node
import { createExporter } from "./server.ts";
import { venues } from "./venues.ts";

const host = process.env.HOST ?? "127.0.0.1";
const port = process.env.PORT ?? "9464";
if (!host || !/^\d+$/.test(port) || Number(port) > 65535) {
  console.error("Expected a nonempty HOST and PORT from 0 to 65535.");
  process.exit(1);
}
const server = createExporter(venues);
server.on("error", () => {
  console.error("Could not start the exporter. Check HOST and PORT.");
  process.exitCode = 1;
});
server.listen(Number(port), host, () => {
  const address = server.address();
  if (address && typeof address === "object") {
    const hostname = address.family === "IPv6" ? `[${address.address}]` : address.address;
    console.log(`Listening on http://${hostname}:${address.port}/metrics`);
  }
});
