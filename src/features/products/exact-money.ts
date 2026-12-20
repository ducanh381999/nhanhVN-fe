/**
 * Money goes up to 999 999 999 999 999 999 (BR-044), beyond the exact range of a JS number, and
 * `response.json()` would round it. These reads keep such an amount as its digit string.
 */
import { ApiError, type ApiClient } from "@/lib/api/client";

// A quote inside a user's text is escaped in JSON, so only real keys match.
const LONG_AMOUNT = /"(costPrice|sellPrice|purchasePrice|wholesalePrice)":\s*(\d{16,})(?=\s*[,}\]])/g;

export function parseExactMoney<T>(json: string): T {
  const quoted = json.replace(LONG_AMOUNT, (match, key: string, digits: string) =>
    Number.isSafeInteger(Number(digits)) ? match : `"${key}":"${digits}"`,
  );
  return JSON.parse(quoted) as T;
}

/** GET through `requestBlob`, which gives the raw body with the same auth and error handling. */
export async function getExactMoney<T>(client: ApiClient, path: string): Promise<T> {
  const result = await client.requestBlob(path);
  if (!result) return undefined as T;
  const body = await result.blob.text();
  try {
    return parseExactMoney<T>(body);
  } catch {
    throw new ApiError("Unexpected response from server", 200, {
      type: "",
      title: "Unexpected response",
      status: 200,
      traceId: "",
    });
  }
}
