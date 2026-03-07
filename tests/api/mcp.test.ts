import { describe, it, expect, vi, beforeAll } from "vitest";

vi.mock("../../src/lib/client.js", () => ({
  createClient: vi.fn().mockReturnValue({
    request: vi.fn().mockResolvedValue({}),
  }),
  normalizeError: vi.fn().mockReturnValue({ code: 500, message: "error" }),
}));

describe("api/mcp handler", () => {
  beforeAll(() => {
    process.env["BLAND_API_KEY"] = "test-key-12345";
    process.env["MCP_SECRET"] = "test-secret-for-jwt-signing-long-enough";
  });

  it("exports GET, POST, DELETE", async () => {
    const mod = await import("../../api/mcp.js");
    expect(typeof mod.GET).toBe("function");
    expect(typeof mod.POST).toBe("function");
    expect(typeof mod.DELETE).toBe("function");
  });

  it("returns 401 when no Authorization header is present", async () => {
    const mod = await import("../../api/mcp.js");
    const req = new Request("http://localhost/mcp", { method: "POST" });
    const res = await mod.POST(req);
    expect(res.status).toBe(401);
  });
});
