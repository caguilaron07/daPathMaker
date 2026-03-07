import { describe, it, expect, vi } from "vitest";

vi.mock("ioredis", () => {
  const Redis = vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    quit: vi.fn(),
  }));
  return { default: Redis };
});

describe("getRedis", () => {
  it("returns a Redis instance when REDIS_URL is set", async () => {
    process.env["REDIS_URL"] = "redis://localhost:6379";
    const { getRedis } = await import("../../src/lib/redis.js");
    const client = getRedis();
    expect(client).toBeDefined();
  });

  it("throws when REDIS_URL is not set", async () => {
    delete process.env["REDIS_URL"];
    // Reimport to reset the singleton
    vi.resetModules();
    const { getRedis } = await import("../../src/lib/redis.js");
    expect(() => getRedis()).toThrow("REDIS_URL");
  });
});
