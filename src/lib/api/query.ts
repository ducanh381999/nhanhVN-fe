/**
 * buildQuery — assemble a URL query string from a params object.
 * Omits null, undefined and empty string values.
 * Uses URLSearchParams for correct percent-encoding.
 *
 * Returns "" (empty string) when no params remain after filtering.
 * Returns "?a=1&b=x" when at least one param is present.
 */
export function buildQuery(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    usp.append(key, String(value));
  }
  const qs = usp.toString();
  return qs ? `?${qs}` : "";
}
