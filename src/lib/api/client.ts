/**
 * Minimal typed fetch wrapper for nhanhVN-fe.
 * Used by auth and all future features. No external HTTP library.
 * EP-004..EP-006, foundation-api.md v2.
 */

export interface ApiClientConfig {
  /** Base URL for all requests. Defaults to NEXT_PUBLIC_API_URL or empty string. */
  baseUrl?: string;
  /**
   * Returns auth headers when a token is available.
   * Called for every request except those with skipUnauthorizedHandler=true.
   */
  getAuthHeaders?: () => Record<string, string>;
  /**
   * Called when any authenticated request returns 401.
   * Should clear the auth store and redirect to /login.
   * NOT called for login requests (they set skipUnauthorizedHandler=true).
   */
  onUnauthorized?: () => void;
}

/** Typed error thrown by the API client for non-2xx responses. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly problem: {
    type: string;
    title: string;
    status: number;
    traceId: string;
    detail?: string;
    instance?: string;
    errors?: Record<string, string[]>;
  };

  constructor(
    message: string,
    status: number,
    problem: ApiError["problem"],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

export function createApiClient(config: ApiClientConfig = {}) {
  const baseUrl =
    config.baseUrl ??
    (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_URL ?? "" : "");

  /**
   * Make a typed HTTP request.
   * @param skipUnauthorizedHandler When true, a 401 is NOT forwarded to onUnauthorized.
   *   Use this for login (EP-004) so the caller can handle 401 inline.
   */
  async function request<T>(
    path: string,
    options: RequestInit & { skipUnauthorizedHandler?: boolean } = {},
  ): Promise<T> {
    const { skipUnauthorizedHandler = false, ...fetchOptions } = options;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    // Merge caller-supplied headers
    if (fetchOptions.headers) {
      const supplied = fetchOptions.headers as Record<string, string>;
      Object.assign(headers, supplied);
    }

    // Attach auth headers for authenticated endpoints
    if (!skipUnauthorizedHandler && config.getAuthHeaders) {
      Object.assign(headers, config.getAuthHeaders());
    }

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        ...fetchOptions,
        headers,
      });
    } catch {
      // Network failure (offline, DNS, CORS, etc.)
      const err = new ApiError(
        "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
        0,
        { type: "network-error", title: "Network error", status: 0, traceId: "" },
      );
      throw err;
    }

    // 401 on authenticated endpoint → trigger onUnauthorized
    if (res.status === 401 && !skipUnauthorizedHandler) {
      config.onUnauthorized?.();
      let problem: ApiError["problem"] = {
        type: "https://tools.ietf.org/html/rfc9110#section-15.5.2",
        title: "Unauthorized",
        status: 401,
        traceId: "",
      };
      try {
        const body = (await res.json()) as ApiError["problem"];
        problem = body;
      } catch {
        // Ignore parse errors
      }
      throw new ApiError("Unauthorized", 401, problem);
    }

    // 204 No Content
    if (res.status === 204) {
      return undefined as T;
    }

    // Parse body
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiError(
        `Unexpected response from server (status ${res.status})`,
        res.status,
        {
          type: "",
          title: "Unexpected response",
          status: res.status,
          traceId: "",
        },
      );
    }

    if (!res.ok) {
      const problem = body as ApiError["problem"];
      throw new ApiError(
        problem.title ?? "Request failed",
        res.status,
        problem,
      );
    }

    return body as T;
  }

  /**
   * Download a binary/text body (e.g. CSV export). Same base URL and auth header
   * as `request`. Resolves null on 204; throws ApiError (JSON problem body) on
   * other non-2xx; calls onUnauthorized on 401.
   */
  async function requestBlob(
    path: string,
    options: RequestInit = {},
  ): Promise<{ blob: Blob } | null> {
    const headers: Record<string, string> = {};
    if (options.headers) {
      Object.assign(headers, options.headers as Record<string, string>);
    }
    if (config.getAuthHeaders) {
      Object.assign(headers, config.getAuthHeaders());
    }

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, { ...options, headers });
    } catch {
      throw new ApiError(
        "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
        0,
        { type: "network-error", title: "Network error", status: 0, traceId: "" },
      );
    }

    if (res.status === 204) return null;

    if (res.status === 401) {
      config.onUnauthorized?.();
    }

    if (!res.ok) {
      let problem: ApiError["problem"] = {
        type: "",
        title: res.status === 401 ? "Unauthorized" : "Request failed",
        status: res.status,
        traceId: "",
      };
      try {
        problem = (await res.json()) as ApiError["problem"];
      } catch {
        // Non-JSON error body: keep the fallback problem.
      }
      throw new ApiError(
        res.status === 401 ? "Unauthorized" : (problem.title ?? "Request failed"),
        res.status,
        problem,
      );
    }

    return { blob: await res.blob() };
  }

  /**
   * POST multipart/form-data (e.g. category file upload, EP-050). Same base URL and auth
   * header as `request`. No Content-Type header is set: the browser adds the multipart
   * boundary. 401 → onUnauthorized; non-2xx → ApiError from the problem body; 204 → undefined.
   */
  async function requestForm<T>(path: string, formData: FormData): Promise<T> {
    const headers: Record<string, string> = {};
    if (config.getAuthHeaders) {
      Object.assign(headers, config.getAuthHeaders());
    }

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, { method: "POST", headers, body: formData });
    } catch {
      throw new ApiError(
        "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
        0,
        { type: "network-error", title: "Network error", status: 0, traceId: "" },
      );
    }

    if (res.status === 401) {
      config.onUnauthorized?.();
    }
    if (res.status === 204) return undefined as T;

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiError(
        res.status === 401 ? "Unauthorized" : `Unexpected response from server (status ${res.status})`,
        res.status,
        { type: "", title: res.status === 401 ? "Unauthorized" : "Unexpected response", status: res.status, traceId: "" },
      );
    }

    if (!res.ok) {
      const problem = body as ApiError["problem"];
      throw new ApiError(res.status === 401 ? "Unauthorized" : (problem.title ?? "Request failed"), res.status, problem);
    }
    return body as T;
  }

  return { request, requestBlob, requestForm };
}

export type ApiClient = ReturnType<typeof createApiClient>;
