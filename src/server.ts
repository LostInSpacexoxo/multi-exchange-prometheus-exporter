import { createServer } from "node:http";
import { Registry } from "@prometheus-io/client";
import { collect, type Venue } from "./collect.ts";
import { formatMetrics } from "./metrics.ts";

export function createExporter(venues: Venue[]) {
  let pending: Promise<string> | undefined;
  return createServer(async (request, response) => {
    response.setHeader("Content-Type", "text/plain; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET" }).end("method not allowed\n");
      return;
    }
    const path = request.url?.split("?")[0];
    if (path === "/health") {
      response.end("ok\n");
      return;
    }
    if (path !== "/metrics") {
      response.writeHead(404).end("not found\n");
      return;
    }
    try {
      pending ??= collect(venues)
        .then(formatMetrics)
        .finally(() => {
          pending = undefined;
        });
      const body = await pending;
      response.setHeader("Content-Type", Registry.PROMETHEUS_CONTENT_TYPE);
      response.end(body);
    } catch {
      response.writeHead(500).end("metrics unavailable\n");
    }
  });
}
