import { describe, it, expect, beforeEach } from "vitest";

describe("signToken / verifyToken", () => {
  beforeEach(() => {
    process.env["MCP_SECRET"] = "test-secret-that-is-at-least-32-chars-long!!";
    process.env["MCP_BASE_URL"] = "https://example.vercel.app";
  });

  it("signs a token and verifies it successfully", async () => {
    const { signToken, verifyToken } = await import("../../src/lib/oauth.js");
    const token = await signToken({ sub: "client-abc", scope: "read" });
    const payload = await verifyToken(token);
    expect(payload.sub).toBe("client-abc");
    expect(payload.scope).toBe("read");
  });

  it("verifyToken throws on tampered token", async () => {
    const { signToken, verifyToken } = await import("../../src/lib/oauth.js");
    const token = await signToken({ sub: "client-abc", scope: "read" });
    const tampered = token.slice(0, -5) + "XXXXX";
    await expect(verifyToken(tampered)).rejects.toThrow();
  });

  it("verifyToken throws on expired token", async () => {
    const { signToken, verifyToken } = await import("../../src/lib/oauth.js");
    const token = await signToken({ sub: "x", scope: "read" }, { expiresIn: "1ms" });
    await new Promise((r) => setTimeout(r, 10));
    await expect(verifyToken(token)).rejects.toThrow();
  });
});
