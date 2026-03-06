import { describe, it, expect, vi } from "vitest";
import { buildNodeTools } from "../../src/tools/nodes.js";
import type { BlandClient } from "../../src/lib/client.js";
import type { PathwayNode } from "../../src/types/index.js";

const existingNode: PathwayNode = { id: "n1", type: "Default", data: { text: "Hi" }, isStart: true };
const existingEdge = { source: "n1", target: "n2", label: "yes" };
const basePathway = { id: "p1", name: "Test", nodes: [existingNode], edges: [existingEdge] };

function makeClient(...responses: unknown[]): BlandClient {
  let i = 0;
  return { request: vi.fn().mockImplementation(async () => responses[i++] ?? {}) };
}

describe("list_nodes", () => {
  it("returns node list from pathway", async () => {
    const tools = buildNodeTools(makeClient(basePathway));
    const result = await tools.list_nodes({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect((result.data as PathwayNode[]).length).toBe(1);
    expect(result.message).toContain("1 node");
  });

  it("returns failure on API error", async () => {
    const tools = buildNodeTools({ request: vi.fn().mockRejectedValue({ status: 404, message: "Not found" }) });
    const result = await tools.list_nodes({ pathwayId: "bad" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Not found");
  });
});

describe("get_node_template", () => {
  it("returns Webhook template with required fields", async () => {
    const tools = buildNodeTools(makeClient());
    const result = await tools.get_node_template({ type: "Webhook" });
    expect(result.success).toBe(true);
    const data = result.data as { required: Record<string, string> };
    expect(Object.keys(data.required)).toContain("url");
  });

  it("returns failure for invalid node type", async () => {
    const tools = buildNodeTools(makeClient());
    // @ts-expect-error testing runtime error
    const result = await tools.get_node_template({ type: "Invalid" });
    expect(result.success).toBe(false);
  });
});

describe("add_node", () => {
  it("fetches pathway then posts updated nodes and preserves edges", async () => {
    const client = makeClient(basePathway, {});
    const tools = buildNodeTools(client);
    const newNode: PathwayNode = { id: "n2", type: "End Call", data: {} };
    const result = await tools.add_node({ pathwayId: "p1", node: newNode });
    expect(result.success).toBe(true);
    expect(result.message).toContain("n2");
    expect(client.request).toHaveBeenCalledTimes(2);
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { nodes: unknown[]; edges: unknown[] }];
    expect(postCall[2].nodes).toHaveLength(2);
    expect(postCall[2].edges).toEqual([existingEdge]);
  });

  it("rejects duplicate node ID", async () => {
    const tools = buildNodeTools(makeClient(basePathway));
    const result = await tools.add_node({ pathwayId: "p1", node: existingNode });
    expect(result.success).toBe(false);
    expect(result.message).toContain("n1");
  });

  it("returns failure on API error", async () => {
    const tools = buildNodeTools({ request: vi.fn().mockRejectedValue({ status: 500, message: "Server error" }) });
    const result = await tools.add_node({ pathwayId: "p1", node: { id: "x", type: "End Call", data: {} } });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Server error");
  });
});

describe("update_node", () => {
  it("merges new data into existing node and preserves edges", async () => {
    const client = makeClient(basePathway, {});
    const tools = buildNodeTools(client);
    const result = await tools.update_node({ pathwayId: "p1", nodeId: "n1", data: { text: "Updated" } });
    expect(result.success).toBe(true);
    expect(result.message).toContain("n1");
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { nodes: unknown[]; edges: unknown[] }];
    expect(postCall[2].edges).toEqual([existingEdge]);
  });

  it("returns failure when node not found", async () => {
    const tools = buildNodeTools(makeClient(basePathway));
    const result = await tools.update_node({ pathwayId: "p1", nodeId: "ghost", data: {} });
    expect(result.success).toBe(false);
    expect(result.message).toContain("ghost");
  });
});

describe("delete_node", () => {
  it("removes node and connected edges", async () => {
    const pathwayWithTwo = {
      id: "p1", name: "Test",
      nodes: [existingNode, { id: "n2", type: "End Call", data: {} }],
      edges: [existingEdge],
    };
    const client = makeClient(pathwayWithTwo, {});
    const tools = buildNodeTools(client);
    const result = await tools.delete_node({ pathwayId: "p1", nodeId: "n1" });
    expect(result.success).toBe(true);
    // Verify the POST was called with edges filtered out
    const postCall = (client.request as ReturnType<typeof vi.fn>).mock.calls[1] as [string, string, { nodes: unknown[]; edges: unknown[] }];
    expect(postCall[2].edges).toHaveLength(0);
    expect(postCall[2].nodes).toHaveLength(1);
  });

  it("returns failure when node not found", async () => {
    const tools = buildNodeTools(makeClient(basePathway));
    const result = await tools.delete_node({ pathwayId: "p1", nodeId: "ghost" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("ghost");
  });
});
