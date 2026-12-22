import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// ADR-027 / technical-design §23: Radix and the generated primitives are
// reachable only from src/components/ui/.
const primitiveImportMessage =
  "Import Radix and ui/primitives only from files under src/components/ui/ (ADR-027).";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@radix-ui/*"], message: primitiveImportMessage },
            {
              group: ["@/components/ui/primitives/*"],
              message: primitiveImportMessage,
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "src/lib/api/schema.d.ts",
  ]),
]);
