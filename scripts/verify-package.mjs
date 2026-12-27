import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { list } from "tar";

const name = "multi-exchange-prometheus-exporter";
const expected = new Set([
  "package/package.json",
  "package/LICENSE",
  "package/README.md",
  ...["cli", "collect", "metrics", "server", "venues"].map((file) => `package/dist/${file}.js`),
]);

const sensitive = [
  /[/\\](?:home|Users|workspace|private[/\\]var|root|tmp)[/\\]/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:gh[pousr]_|github_pat_|npm_|AKIA|ASIA)[A-Za-z0-9_]{16,}/,
  /(?:api[_-]?(?:key|secret)|password|passphrase|access[_-]?token|authorization|private[_-]?key|secret)["']?\s*[:=]\s*["']?[^\s"']{4,}/i,
  /https?:\/\/[^/\s]+:[^/\s]+@/i,
];

async function inspect(file) {
  const contents = new Map();
  let unexpected = false;
  await list({
    file,
    strict: true,
    onReadEntry(entry) {
      const chunks = [];
      entry.on("data", (chunk) => chunks.push(chunk));
      entry.on("end", () => {
        if (entry.type !== "File" || !expected.delete(entry.path)) unexpected = true;
        contents.set(entry.path, Buffer.concat(chunks).toString("utf8"));
      });
    },
  });
  assert.equal(unexpected, false, "Unexpected archive entry");
  assert.equal(expected.size, 0, "Incomplete package");
  for (const [path, body] of contents) {
    if (sensitive.some((pattern) => pattern.test(body)))
      throw new Error(`Potential secret or private path in ${path}`);
  }
  const manifest = JSON.parse(contents.get("package/package.json"));
  assert.equal(manifest.name, name);
  for (const hook of ["preinstall", "install", "postinstall"])
    assert.equal(manifest.scripts[hook], undefined);
  console.log(`PASS archive scan (${contents.size} files)`);
}

async function smokeTest(cwd) {
  const child = spawn(join(cwd, "node_modules", ".bin", name), [], {
    cwd,
    env: { PATH: process.env.PATH, HOST: "127.0.0.1", PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 15000,
  });
  const closed = once(child, "close");
  try {
    let output = "";
    for await (const chunk of child.stdout) {
      output += chunk;
      const match = output.match(/Listening on (http:\/\/127\.0\.0\.1:\d+)\/metrics/);
      if (!match) continue;
      const response = await fetch(`${match[1]}/health`, { signal: AbortSignal.timeout(3000) });
      assert.equal(response.status, 200);
      assert.equal(await response.text(), "ok\n");
      console.log("PASS isolated install, CLI and /health");
      return;
    }
    throw new Error("Installed CLI failed to start");
  } finally {
    child.kill();
    await closed;
  }
}

const cwd = mkdtempSync(join(tmpdir(), "exporter-"));
try {
  const filename = execFileSync(
    "npm",
    ["pack", "--silent", "--ignore-scripts", "--pack-destination", cwd],
    { encoding: "utf8" },
  ).trim();
  const file = join(cwd, filename);
  await inspect(file);
  writeFileSync(join(cwd, "package.json"), '{"private":true}');
  execFileSync(
    "npm",
    ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund", file],
    { cwd, stdio: "inherit" },
  );
  await smokeTest(cwd);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
