/**
 * contract-sync.mjs
 * Copies nhanhVN-be/contracts/openapi.json → nhanhVN-fe/contract/openapi.json
 * and writes contract/contract.lock.json.
 *
 * ADR-004 §5: verbatim copy plus lock record { version, syncedAt,
 * sha256, backendCommit }. Any existing frontend contract is overwritten — the
 * backend snapshot is the single source of truth.
 *
 * Run as: npm run contract:sync  (from nhanhVN-fe/)
 */

import {
  existsSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const feRoot = resolve(__dirname, "..");
const beRoot = resolve(feRoot, "../nhanhVN-be");
const sourceFile = resolve(beRoot, "contracts/openapi.json");
const destDir = resolve(feRoot, "contract");
const destFile = resolve(destDir, "openapi.json");
const lockFile = resolve(destDir, "contract.lock.json");

if (!existsSync(sourceFile)) {
  console.error(
    "[contract:sync] ERROR: nhanhVN-be/contracts/openapi.json not found.",
  );
  console.error(
    "[contract:sync] The backend repository must be present at: " + beRoot,
  );
  process.exit(2);
}

// Read and validate the source document
let srcContent;
let srcVersion;
try {
  srcContent = readFileSync(sourceFile, "utf8");
  const srcDoc = JSON.parse(srcContent);
  srcVersion = srcDoc?.info?.version ?? "0.0.0";
} catch (e) {
  console.error(
    "[contract:sync] FAIL: cannot parse nhanhVN-be/contracts/openapi.json:",
    e.message,
  );
  process.exit(1);
}

// Attempt to get the backend git commit (best-effort; not fatal if unavailable)
let backendCommit = "unknown";
try {
  backendCommit = execSync("git -C " + JSON.stringify(beRoot) + " rev-parse --short HEAD", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  // git not available or not a git repo — leave as "unknown"
}

// SHA-256 of the source content
const sha256 = createHash("sha256").update(srcContent, "utf8").digest("hex");

// Copy
mkdirSync(destDir, { recursive: true });
copyFileSync(sourceFile, destFile);

// Write lock file (ADR-004 §5: version + syncedAt + sha256 are required fields)
const lock = {
  version: srcVersion,
  syncedAt: new Date().toISOString(),
  sha256,
  backendCommit,
};
writeFileSync(lockFile, JSON.stringify(lock, null, 2) + "\n", "utf8");

console.log(
  `[contract:sync] Copied nhanhVN-be/contracts/openapi.json (${srcVersion}) → nhanhVN-fe/contract/openapi.json`,
);
console.log(
  `[contract:sync] Lock written: version=${srcVersion}, backendCommit=${backendCommit}, sha256=${sha256.slice(0, 12)}...`,
);

// Regenerate src/lib/api/schema.d.ts via openapi-typescript (best-effort)
try {
  execSync("npm run contract:types", {
    cwd: feRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  console.log(
    "[contract:sync] Regenerated src/lib/api/schema.d.ts via openapi-typescript.",
  );
} catch (e) {
  console.error(
    "[contract:sync] ERROR: Could not regenerate schema.d.ts automatically.",
  );
  console.error("[contract:sync] Run manually: npm run contract:types");
  if (e.stderr) console.error("[contract:sync]", e.stderr.trim());
  process.exit(1);
}
