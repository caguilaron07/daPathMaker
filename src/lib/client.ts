const BASE_URL = "https://api.bland.ai";
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

export type ClientError = {
  code: number;
  message: string;
};

export type BlandClient = {
  /** Make an authenticated request to the BlandAI REST API with retry */
  request: <T = unknown>(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: unknown
  ) => Promise<T>;
};

/** Validate API key and create a client. Throws on missing key. */
export function createClient(): BlandClient {
  const apiKey = process.env["BLAND_API_KEY"];
  if (!apiKey || apiKey.trim().length < 8) {
    throw new Error(
      "BLAND_API_KEY environment variable is required and must be at least 8 characters. " +
        "Set it in your .env file or export it in your shell."
    );
  }

  return {
    request: makeRequest(apiKey),
  };
}

function makeRequest(apiKey: string) {
  return async function request<T = unknown>(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: unknown
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      let response: Response;
      try {
        response = await fetch(`${BASE_URL}${path}`, {
          method,
          headers: {
            authorization: `Bearer ${apiKey}`,
            "content-type": "application/json",
          },
          ...(body !== undefined && { body: JSON.stringify(body) }),
        });
      } catch (networkErr) {
        // Network-level failure (no response) — retry
        lastError = networkErr;
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS * 2 ** (attempt - 1));
          continue;
        }
        break;
      }

      if (response.ok) {
        return response.json() as Promise<T>;
      }

      // 429 or 5xx — retryable
      const isRetryable = response.status === 429 || response.status >= 500;
      let errorBody: unknown;
      try {
        errorBody = await response.json();
      } catch {
        errorBody = { message: response.statusText };
      }
      lastError = {
        status: response.status,
        ...(typeof errorBody === "object" && errorBody !== null
          ? errorBody
          : { message: String(errorBody) }),
      };

      if (!isRetryable || attempt === MAX_RETRIES) {
        throw normalizeError(lastError);
      }

      await sleep(RETRY_DELAY_MS * 2 ** (attempt - 1));
    }

    throw normalizeError(lastError);
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Map any error shape to a normalized ClientError */
export function normalizeError(err: unknown): ClientError {
  if (err === null || err === undefined) {
    return { code: 500, message: "Unknown error" };
  }
  if (typeof err === "string") {
    return { code: 500, message: err };
  }
  if (typeof err === "object") {
    const e = err as Record<string, unknown>;
    const code = typeof e["status"] === "number" ? e["status"] : 500;
    const message =
      typeof e["message"] === "string"
        ? e["message"]
        : typeof e["error"] === "string"
          ? e["error"]
          : "Unexpected error from BlandAI API";
    return { code, message };
  }
  return { code: 500, message: String(err) };
}
