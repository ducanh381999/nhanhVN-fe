/**
 * contract-check.mjs
 * ADR-004 §6 drift check (strict equality).
 *
 * Exit codes:
 *   0 — IN SYNC: frontend contract matches backend contract exactly
 *   1 — MISMATCH: any version or content difference detected
 *   2 — NOT CHECKED: nhanhVN-be/contracts/openapi.json not found
 *
 * The check requires exact version equality and deep content equality on
 * the full paths and components objects (AC-011-7, ADR-004 §6).
 *
 * Run as: npm run contract:check  (from nhanhVN-fe/)
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const feRoot = resolve(__dirname, "..");
const feContract = resolve(feRoot, "contract/openapi.json");
const beRoot = resolve(feRoot, "../nhanhVN-be");
const beContract = resolve(beRoot, "contracts/openapi.json");

/**
 * Canonical JSON: recursively sorts object keys so that two semantically
 * equivalent objects always produce the same string regardless of key
 * insertion order.
 */
function canonicalJson(val) {
  if (val === null || typeof val !== "object") return JSON.stringify(val);
  if (Array.isArray(val))
    return "[" + val.map(canonicalJson).join(",") + "]";
  const keys = Object.keys(val).sort();
  return (
    "{" +
    keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(val[k])).join(",") +
    "}"
  );
}

// 1. Check if backend contract exists (exit 2 if not)
if (!existsSync(beContract)) {
  console.error(
    `[contract:check] NOT CHECKED: backend repository not found at ${beRoot}`,
  );
  process.exit(2);
}

// 2. Frontend contract must exist
if (!existsSync(feContract)) {
  console.error(
    "[contract:check] MISMATCH: nhanhVN-fe/contract/openapi.json does not exist. " +
      "Run npm run contract:sync first.",
  );
  process.exit(1);
}

// 3. Parse backend contract
let beDoc;
try {
  beDoc = JSON.parse(readFileSync(beContract, "utf8"));
} catch (e) {
  console.error(
    "[contract:check] FAIL: nhanhVN-be/contracts/openapi.json is not valid JSON:",
    e.message,
  );
  process.exit(1);
}

// 4. Parse frontend contract
let feDoc;
try {
  feDoc = JSON.parse(readFileSync(feContract, "utf8"));
} catch (e) {
  console.error(
    "[contract:check] MISMATCH: nhanhVN-fe/contract/openapi.json is not valid JSON:",
    e.message,
  );
  process.exit(1);
}

const beVersion = beDoc?.info?.version ?? "0.0.0";
const feVersion = feDoc?.info?.version ?? "0.0.0";

console.log(`[contract:check] backend version: ${beVersion}`);
console.log(`[contract:check] frontend version: ${feVersion}`);

// 5. Version check: strict equality — any mismatch fails (AC-011-7)
if (feVersion !== beVersion) {
  const direction =
    feVersion > beVersion
      ? `frontend (${feVersion}) is ahead of backend (${beVersion})`
      : `frontend (${feVersion}) is behind backend (${beVersion}) — run npm run contract:sync`;
  console.error(`[contract:check] MISMATCH: ${direction}`);
  process.exit(1);
}

// 6. Deep content equality: paths
const bePathsJson = canonicalJson(beDoc?.paths ?? {});
const fePathsJson = canonicalJson(feDoc?.paths ?? {});
if (bePathsJson !== fePathsJson) {
  console.error(
    `[contract:check] MISMATCH version ${feVersion}: content differs in paths object. ` +
      "Run npm run contract:sync to update frontend contract.",
  );
  process.exit(1);
}

// 7. Deep content equality: components
const beComponentsJson = canonicalJson(beDoc?.components ?? {});
const feComponentsJson = canonicalJson(feDoc?.components ?? {});
if (beComponentsJson !== feComponentsJson) {
  console.error(
    `[contract:check] MISMATCH version ${feVersion}: content differs in components object. ` +
      "Run npm run contract:sync to update frontend contract.",
  );
  process.exit(1);
}

console.log(
  `[contract:check] IN SYNC ${feVersion}: frontend contract matches backend contract exactly.`,
);
process.exit(0);
