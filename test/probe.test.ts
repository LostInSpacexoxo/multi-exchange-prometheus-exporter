import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("the public probe skips by default and reports every venue when enabled", () => {
  const run = (gate: string) =>
    spawnSync(process.execPath, ["--import", "./test/fixtures.ts", "test/live.ts"], {
      encoding: "utf8",
      env: { ...process.env, RUN_LIVE_TESTS: gate },
      timeout: 15000,
    });
  const skipped = run("");
  assert.equal(skipped.status, 0);
  assert.match(skipped.stdout, /^SKIP/);
  const probe = run("1");
  assert.equal(probe.status, 0, probe.stderr);
  assert.equal(probe.stdout.match(/^PASS /gm)?.length, 10);
});
