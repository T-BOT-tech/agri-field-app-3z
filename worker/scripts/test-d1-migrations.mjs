import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const workerDir = dirname(dirname(fileURLToPath(import.meta.url)));
const tempRoot = mkdtempSync(join(tmpdir(), "agri-field-wrangler-d1-"));
const env = { ...process.env };
for (const key of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY", "CLOUDFLARE_EMAIL", "CLOUDFLARE_ACCOUNT_ID"]) delete env[key];

function wrangler(args, label, options = {}) {
  if (!args.includes("--local") || args.includes("--remote")) throw new Error("Refusing non-local Wrangler invocation");
  const result = spawnSync("pnpm", ["exec", "wrangler", ...args], {
    cwd: workerDir, env, encoding: "utf8", maxBuffer: 10 * 1024 * 1024,
  });
  const output = (result.stdout ?? "") + "\n" + (result.stderr ?? "");
  if (options.expectFailure) {
    if (result.status === 0 || (options.expectedText && !output.toLowerCase().includes(options.expectedText.toLowerCase()))) {
      throw new Error(label + ": did not fail for the expected reason\n" + output);
    }
    console.log("PASS: " + label + " (expected local failure)");
    return;
  }
  if (result.error || result.status !== 0) throw new Error(label + " failed (exit " + result.status + ")\n" + output, { cause: result.error });
  console.log("PASS: " + label);
}
const persist = name => join(tempRoot, name);
const local = path => ["--local", "--persist-to", path];

try {
  const legacy = persist("legacy");
  wrangler(["d1","execute","agri-field-db",...local(legacy),"--file","tests/migrations/legacy_schema.sql"],"Initialize historical schema in isolated local D1");
  wrangler(["d1","execute","agri-field-db",...local(legacy),"--file","tests/migrations/legacy_seed.sql"],"Seed representative legacy rows");
  wrangler(["d1","migrations","apply","agri-field-db",...local(legacy)],"Apply migrations using Wrangler local D1 runner");
  wrangler(["d1","execute","agri-field-db",...local(legacy),"--file","tests/migrations/assert_legacy_upgrade.sql"],"Assert migration results and data preservation");
  wrangler(["d1","migrations","list","agri-field-db",...local(legacy)],"Read local Wrangler migration ledger");

  const fresh = persist("fresh");
  wrangler(["d1","execute","agri-field-db",...local(fresh),"--file","schema.sql"],"Initialize canonical fresh local D1 schema");
  wrangler(["d1","execute","agri-field-db",...local(fresh),"--file","tests/migrations/assert_fresh_schema.sql"],"Assert canonical fresh schema structure");

  const empty = persist("empty");
  wrangler(["d1","migrations","apply","agri-field-db",...local(empty)],"Reject legacy migrations on empty local D1",{
    expectFailure:true, expectedText:"no such table: farmers",
  });
  console.log("All Wrangler local D1 migration checks passed.");
} finally {
  rmSync(tempRoot,{recursive:true,force:true});
}
