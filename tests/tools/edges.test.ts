import { describe, it, expect, vi } from "vitest";
import { buildEdgeTools } from "../../src/tools/edges.js";
import type { BlandClient } from "../../src/lib/client.js";

const basePathway = {
  id: "p1", name: "Test",
  nodes: [
    { id: "a", type: "Default", data: { text: "Hi" } },
    { id: "b", type: "Default", data: { text: "Mid" } },
    { id: "c", type: "End Call", data: {} },
  ],
  edges: [{ source: "a", target: "b", label: "yes" }],
};

function makeClient(...responses: unknown[]): BlandClient {
  let i = 0;
  return { request: vi.fn().mockImplementation(async () => responses[i++] ?? {}) };
}

describe("add_edge", () => {
  it("adds edge between two existing nodes and preserves nodes", async () => {
    const client = makeClient(basePathway, {});
    const tools = buildEdgeTools(client);
    const result = await tools.add_edge({ pathwayId: "p1", source: "b", target: "c" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("b");
    expect(result.message).toContain("c");
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { edges: unknown[]; nodes: unknown[] }];
    expect(postCall[2].edges).toHaveLength(2);
    expect(postCall[2].nodes).toEqual(basePathway.nodes);
  });

  it("rejects when source node does not exist", async () => {
    const tools = buildEdgeTools(makeClient(basePathway));
    const result = await tools.add_edge({ pathwayId: "p1", source: "ghost", target: "c" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("ghost");
  });

  it("rejects when target node does not exist", async () => {
    const tools = buildEdgeTools(makeClient(basePathway));
    const result = await tools.add_edge({ pathwayId: "p1", source: "a", target: "phantom" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("phantom");
  });

  it("returns failure on API error", async () => {
    const tools = buildEdgeTools({ request: vi.fn().mockRejectedValue({ status: 500, message: "Server error" }) });
    const result = await tools.add_edge({ pathwayId: "p1", source: "a", target: "b" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Server error");
  });
});

describe("update_edge", () => {
  it("updates edge label and preserves nodes", async () => {
    const client = makeClient(basePathway, {});
    const tools = buildEdgeTools(client);
    const result = await tools.update_edge({ pathwayId: "p1", source: "a", target: "b", label: "no" });
    expect(result.success).toBe(true);
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { edges: unknown[]; nodes: unknown[] }];
    expect(postCall[2].nodes).toEqual(basePathway.nodes);
  });

  it("returns failure when edge does not exist", async () => {
    const tools = buildEdgeTools(makeClient(basePathway));
    const result = await tools.update_edge({ pathwayId: "p1", source: "b", target: "c", label: "x" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("b");
  });
});

describe("delete_edge", () => {
  it("removes edge and preserves nodes in POST", async () => {
    const client = makeClient(basePathway, {});
    const tools = buildEdgeTools(client);
    const result = await tools.delete_edge({ pathwayId: "p1", source: "a", target: "b" });
    expect(result.success).toBe(true);
    // Verify POST was called with empty edges array and all nodes intact
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { edges: unknown[]; nodes: unknown[] }];
    expect(postCall[2].edges).toHaveLength(0);
    expect(postCall[2].nodes).toEqual(basePathway.nodes);
  });

  it("returns failure when edge does not exist", async () => {
    const tools = buildEdgeTools(makeClient(basePathway));
    const result = await tools.delete_edge({ pathwayId: "p1", source: "x", target: "y" });
    expect(result.success).toBe(false);
  });

  it("returns failure on API error", async () => {
    const tools = buildEdgeTools({ request: vi.fn().mockRejectedValue({ status: 500, message: "Down" }) });
    const result = await tools.delete_edge({ pathwayId: "p1", source: "a", target: "b" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Down");
  });
});
