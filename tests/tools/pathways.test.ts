import { describe, it, expect, vi } from "vitest";
import { buildPathwayTools } from "../../src/tools/pathways.js";
import type { BlandClient } from "../../src/lib/client.js";

function makeClient(response: unknown): BlandClient {
  return { request: vi.fn().mockResolvedValue(response) };
}

function makeErrorClient(error: unknown): BlandClient {
  return { request: vi.fn().mockRejectedValue(error) };
}

describe("list_pathways", () => {
  it("returns success with empty list", async () => {
    const tools = buildPathwayTools(makeClient({ pathways: [] }));
    const result = await tools.list_pathways({});
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/0 pathway/);
  });

  it("includes count in message for multiple pathways", async () => {
    const tools = buildPathwayTools(makeClient({ pathways: [{ id: "p1" }, { id: "p2" }] }));
    const result = await tools.list_pathways({});
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/2 pathway/);
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools(makeErrorClient({ status: 500, message: "Server error" }));
    const result = await tools.list_pathways({});
    expect(result.success).toBe(false);
    expect(result.message).toContain("Server error");
  });
});

describe("get_pathway", () => {
  it("returns pathway data with name in message", async () => {
    const tools = buildPathwayTools(makeClient({ id: "p1", name: "Test", nodes: [{}], edges: [] }));
    const result = await tools.get_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("Test");
    expect(result.message).toContain("1 node");
    expect(result.message).toContain("0 edge");
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools(makeErrorClient({ status: 404, message: "Not found" }));
    const result = await tools.get_pathway({ pathwayId: "bad-id" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Not found");
  });
});

describe("create_pathway", () => {
  it("creates a pathway and includes name and ID in message", async () => {
    const tools = buildPathwayTools(makeClient({ id: "new-id", name: "My Flow" }));
    const result = await tools.create_pathway({ name: "My Flow" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("My Flow");
    expect(result.message).toContain("new-id");
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools(makeErrorClient({ status: 422, message: "Invalid name" }));
    const result = await tools.create_pathway({ name: "Bad" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Invalid name");
  });
});

describe("update_pathway", () => {
  it("fetches then sends POST request with full payload", async () => {
    let callCount = 0;
    const client: BlandClient = {
      request: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return { id: "p1", name: "Old", nodes: [], edges: [] };
        return { id: "p1", name: "Renamed" };
      }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.update_pathway({ pathwayId: "p1", name: "Renamed" });
    expect(result.success).toBe(true);
    expect(client.request).toHaveBeenCalledTimes(2);
    // Verify POST includes nodes and edges
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, Record<string, unknown>];
    expect(postCall[2]).toHaveProperty("nodes");
    expect(postCall[2]).toHaveProperty("edges");
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools({ request: vi.fn().mockRejectedValue({ status: 404, message: "Pathway not found" }) });
    const result = await tools.update_pathway({ pathwayId: "p1", name: "x" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Pathway not found");
  });
});

describe("delete_pathway", () => {
  it("returns failure when confirmed is false", async () => {
    const tools = buildPathwayTools(makeClient({}));
    const result = await tools.delete_pathway({ pathwayId: "p1", confirmed: false });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/confirmed/i);
  });

  it("deletes when confirmed is true", async () => {
    const client = makeClient({});
    const tools = buildPathwayTools(client);
    const result = await tools.delete_pathway({ pathwayId: "p1", confirmed: true });
    expect(result.success).toBe(true);
    expect(result.message).toContain("p1");
    expect(client.request).toHaveBeenCalledWith("DELETE", "/v1/convo_pathway/p1", undefined);
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools(makeErrorClient({ status: 403, message: "Forbidden" }));
    const result = await tools.delete_pathway({ pathwayId: "p1", confirmed: true });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Forbidden");
  });
});

describe("clone_pathway", () => {
  it("makes two API calls: GET source then POST new", async () => {
    let callCount = 0;
    const client: BlandClient = {
      request: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return { id: "p1", name: "Original", nodes: [], edges: [] };
        return { id: "p2", name: "Clone" };
      }),
    };
    const tools = buildPathwayTools(client);
    const result = await tools.clone_pathway({ pathwayId: "p1", newName: "Clone" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("Clone");
    expect(client.request).toHaveBeenCalledTimes(2);
  });

  it("returns failure on API error", async () => {
    const tools = buildPathwayTools(makeErrorClient({ status: 404, message: "Source not found" }));
    const result = await tools.clone_pathway({ pathwayId: "bad", newName: "Clone" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Source not found");
  });
});
