import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createClient, normalizeError } from "../src/lib/client.js";

describe("createClient", () => {
  const original = process.env["BLAND_API_KEY"];

  afterEach(() => {
    if (original !== undefined) {
      process.env["BLAND_API_KEY"] = original;
    } else {
      delete process.env["BLAND_API_KEY"];
    }
  });

  it("throws if BLAND_API_KEY is not set", () => {
    delete process.env["BLAND_API_KEY"];
    expect(() => createClient()).toThrow("BLAND_API_KEY");
  });

  it("throws if BLAND_API_KEY is empty string", () => {
    process.env["BLAND_API_KEY"] = "";
    expect(() => createClient()).toThrow("BLAND_API_KEY");
  });

  it("throws if BLAND_API_KEY is too short (< 8 chars)", () => {
    process.env["BLAND_API_KEY"] = "short";
    expect(() => createClient()).toThrow("BLAND_API_KEY");
  });

  it("returns a client when API key is set", () => {
    process.env["BLAND_API_KEY"] = "test-key";
    const client = createClient();
    expect(client).toBeDefined();
    expect(typeof client.request).toBe("function");
  });
});

describe("normalizeError", () => {
  it("extracts message from error object", () => {
    const err = normalizeError({ status: 422, message: "Invalid node data" });
    expect(err.code).toBe(422);
    expect(err.message).toBe("Invalid node data");
  });

  it("handles unknown error shape", () => {
    const err = normalizeError("network failure");
    expect(err.code).toBe(500);
    expect(err.message).toContain("network failure");
  });

  it("handles null/undefined", () => {
    const err = normalizeError(null);
    expect(err.code).toBe(500);
    expect(typeof err.message).toBe("string");
  });
});

describe("client.request retry", () => {
  beforeEach(() => {
    process.env["BLAND_API_KEY"] = "test-key";
  });

  it("retries on 429 and succeeds", async () => {
    const client = createClient();
    let attempts = 0;
    // Mock fetch at the global level
    const mockFetch = vi.fn().mockImplementation(async () => {
      attempts++;
      if (attempts < 3) {
        return new Response(JSON.stringify({ error: "rate limited" }), { status: 429 });
      }
      return new Response(JSON.stringify({ data: "ok" }), { status: 200 });
    });
    vi.stubGlobal("fetch", mockFetch);

    const result = await client.request("GET", "/v1/convo_pathway");
    expect(result).toEqual({ data: "ok" });
    expect(attempts).toBe(3);
    vi.unstubAllGlobals();
  });

  it("throws after max retries exhausted", async () => {
    const client = createClient();
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "server error" }), { status: 500 })
    );
    vi.stubGlobal("fetch", mockFetch);

    await expect(client.request("GET", "/v1/convo_pathway")).rejects.toBeDefined();
    expect(mockFetch).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
  });

  it("does not retry on 4xx non-retryable errors", async () => {
    const client = createClient();
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "not found" }), { status: 404 })
    );
    vi.stubGlobal("fetch", mockFetch);

    await expect(client.request("GET", "/v1/convo_pathway/bad-id")).rejects.toBeDefined();
    expect(mockFetch).toHaveBeenCalledTimes(1); // no retry on 404
    vi.unstubAllGlobals();
  });

  it("sends authorization header with Bearer prefix", async () => {
    process.env["BLAND_API_KEY"] = "my-secret-key";
    const client = createClient();
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    await client.request("GET", "/v1/convo_pathway");
    const callArgs = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = callArgs[1].headers as Record<string, string>;
    expect(headers["authorization"]).toBe("Bearer my-secret-key");
    vi.unstubAllGlobals();
  });
});
