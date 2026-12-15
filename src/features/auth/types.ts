/**
 * Auth types re-exported from the generated schema.
 * No hand-written duplicates: source of truth is src/lib/api/schema.d.ts
 * which is generated from contract/openapi.json (foundation-api.md v2, 1.1.0).
 */
import type { components } from "@/lib/api/schema";

export type LoginRequest = components["schemas"]["LoginRequest"];
export type LoginResponse = components["schemas"]["LoginResponse"];
export type CurrentUser = components["schemas"]["CurrentUser"];
export type ProblemDetails = components["schemas"]["ProblemDetails"];
export type HttpValidationProblemDetails =
  components["schemas"]["HttpValidationProblemDetails"];
