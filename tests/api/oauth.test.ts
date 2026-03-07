import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHash } from "crypto";

// Mock Redis
vi.mock("../../src/lib/redis.js", () => ({
  getRedis: vi.fn(() => ({
    set: vi.fn().mockResolvedValue("OK"),
    get: vi.fn().mockResolvedValue(
      JSON.stringify({
        clientId: "test-client",
        redirectUri: "https://claude.ai/callback",
        scope: "read",
        codeChallenge: createHash("sha256").update("test-verifier").digest("base64url"),
      })
    ),
    del: vi.fn().mockResolvedValue(1),
  })),
}));

vi.mock("../../src/lib/oauth.js", () => ({
  signToken: vi.fn().mockResolvedValue("signed.jwt.token"),
  verifyToken: vi.fn().mockResolvedValue({ sub: "test-client", scope: "read" }),
  hasScope: vi.fn().mockReturnValue(true),
}));

describe("token endpoint", () => {
  beforeEach(() => {
    process.env["MCP_CLIENT_ID"] = "test-client";
    process.env["MCP_CLIENT_SECRET"] = "test-secret";
    process.env["MCP_BASE_URL"] = "https://example.vercel.app";
    process.env["MCP_SECRET"] = "a".repeat(32);
  });

  it("exchanges a valid auth code for a token", async () => {
    const { exchangeCode } = await import("../../api/oauth/token.js");
    const result = await exchangeCode({
      code: "valid-code",
      codeVerifier: "test-verifier",
      clientId: "test-client",
      clientSecret: "test-secret",
      redirectUri: "https://claude.ai/callback",
    });
    expect(result.access_token).toBe("signed.jwt.token");
    expect(result.token_type).toBe("Bearer");
  });

  it("rejects wrong client credentials", async () => {
    const { exchangeCode } = await import("../../api/oauth/token.js");
    await expect(
      exchangeCode({
        code: "valid-code",
        codeVerifier: "test-verifier",
        clientId: "wrong-client",
        clientSecret: "test-secret",
        redirectUri: "https://claude.ai/callback",
      })
    ).rejects.toThrow("invalid_client");
  });
});
