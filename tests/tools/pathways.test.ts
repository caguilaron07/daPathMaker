import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildPathwayTools } from "../../src/tools/pathways.js";
import type { BlandClient } from "../../src/lib/client.js";

function makeMockClient(overrides: Partial<{
  list: unknown;
  get: unknown;
  create: unknown;
  update: unknown;
  delete: unknown;
}> = {}): BlandClient {
  const defaults = {
    list: { pathways: [] },
    get: { id: "p1", name: "Test Flow", nodes: [], edges: [] },
    create: { id: "p1", name: "Test Flow" },
    update: { id: "p1", name: "Updated" },
    delete: { deleted: true },
  };
  const responses = { ...defaults, ...overrides };
  let callIndex = 0;
  const responseOrder = Object.values(responses);
  return {
    request: vi.fn().mockImplementation(async () => responseOrder[callIndex++] ?? {}),
  };
}

describe("list_pathways", () => {
  it("returns success with empty list", async () => {
    const tools = buildPathwayTools(makeMockClient());
    const result = await tools.list_pathways({});
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/0 pathway/);
  });

  it("includes pathway count in message", async () => {
    const client: BlandClient = {
      request: vi.fn().mockResolvedValue({ pathways: [{ id: "p1" }, { id: "p2" }] }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.list_pathways({});
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/2 pathway/);
  });
});

describe("get_pathway", () => {
  it("returns pathway data on success", async () => {
    const client: BlandClient = {
      request: vi.fn().mockResolvedValue({ id: "p1", name: "Test", nodes: [{}], edges: [] }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.get_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("Test");
  });
});

describe("create_pathway", () => {
  it("creates a pathway and returns its ID", async () => {
    const client: BlandClient = {
      request: vi.fn().mockResolvedValue({ id: "new-id", name: "My Flow" }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.create_pathway({ name: "My Flow" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("My Flow");
    expect(result.message).toContain("new-id");
  });
});

describe("update_pathway", () => {
  it("updates pathway and returns success", async () => {
    const client: BlandClient = {
      request: vi.fn().mockResolvedValue({ id: "p1", name: "Renamed" }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.update_pathway({ pathwayId: "p1", name: "Renamed" });
    expect(result.success).toBe(true);
  });
});

describe("delete_pathway", () => {
  it("returns failure when confirmed is false", async () => {
    const tools = buildPathwayTools(makeMockClient());
    const result = await tools.delete_pathway({ pathwayId: "p1", confirmed: false });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/confirmed/i);
  });

  it("deletes when confirmed is true", async () => {
    const client: BlandClient = {
      request: vi.fn().mockResolvedValue({}),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.delete_pathway({ pathwayId: "p1", confirmed: true });
    expect(result.success).toBe(true);
    expect(result.message).toContain("p1");
  });
});

describe("clone_pathway", () => {
  it("gets source then creates copy with new name", async () => {
    let callCount = 0;
    const client: BlandClient = {
      request: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          // get_pathway call
          return { id: "p1", name: "Original", description: "desc", nodes: [], edges: [] };
        }
        // create_pathway call
        return { id: "p2", name: "Clone" };
      }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.clone_pathway({ pathwayId: "p1", newName: "Clone" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("Clone");
    expect(client.request).toHaveBeenCalledTimes(2);
  });
});

describe("error handling", () => {
  it("returns failure response on API error", async () => {
    const client: BlandClient = {
      request: vi.fn().mockRejectedValue({ status: 404, message: "Not found" }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.get_pathway({ pathwayId: "bad-id" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Not found");
  });
});
