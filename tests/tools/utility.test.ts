import { describe, it, expect, vi } from "vitest";
import { buildUtilityTools } from "../../src/tools/utility.js";
import type { BlandClient } from "../../src/lib/client.js";

const validPathway = {
  id: "p1",
  name: "Test Flow",
  nodes: [
    { id: "greet", type: "Default", data: { text: "Hello" }, isStart: true },
    { id: "transfer", type: "Transfer Node", data: { transferNumber: "+15551234567" } },
    { id: "end", type: "End Call", data: {} },
  ],
  edges: [
    { source: "greet", target: "transfer", label: "billing" },
    { source: "transfer", target: "end" },
  ],
};

const invalidPathway = {
  id: "p2",
  name: "Bad Flow",
  nodes: [
    { id: "only", type: "Default", data: {} }, // missing isStart and text
  ],
  edges: [],
};

function makeClient(response: unknown): BlandClient {
  return { request: vi.fn().mockResolvedValue(response) };
}

function makeErrorClient(error: unknown): BlandClient {
  return { request: vi.fn().mockRejectedValue(error) };
}

describe("validate_pathway", () => {
  it("returns success for a valid pathway", async () => {
    const tools = buildUtilityTools(makeClient(validPathway));
    const result = await tools.validate_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("valid");
  });

  it("returns failure with errors for invalid pathway", async () => {
    const tools = buildUtilityTools(makeClient(invalidPathway));
    const result = await tools.validate_pathway({ pathwayId: "p2" });
    expect(result.success).toBe(false);
    expect(result.errors).toBeDefined();
    expect(result.errors!.length).toBeGreaterThan(0);
  });

  it("returns failure on API error", async () => {
    const tools = buildUtilityTools(makeErrorClient({ status: 404, message: "Not found" }));
    const result = await tools.validate_pathway({ pathwayId: "bad" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Not found");
  });
});

describe("preview_pathway", () => {
  it("returns a Mermaid diagram string", async () => {
    const tools = buildUtilityTools(makeClient(validPathway));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    const data = result.data as { diagram: string };
    expect(data.diagram).toContain("flowchart TD");
  });

  it("includes all node IDs in diagram", async () => {
    const tools = buildUtilityTools(makeClient(validPathway));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    const diagram = (result.data as { diagram: string }).diagram;
    expect(diagram).toContain("greet");
    expect(diagram).toContain("transfer");
    expect(diagram).toContain("end");
  });

  it("includes edge connections with labels", async () => {
    const tools = buildUtilityTools(makeClient(validPathway));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    const diagram = (result.data as { diagram: string }).diagram;
    expect(diagram).toContain("-->");
    expect(diagram).toContain("billing");
  });

  it("includes node color styling", async () => {
    const tools = buildUtilityTools(makeClient(validPathway));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    const diagram = (result.data as { diagram: string }).diagram;
    expect(diagram).toContain("style");
    expect(diagram).toContain("#6366f1"); // Default node (greet) is purple
    expect(diagram).toContain("#ef4444"); // End Call node is red
    expect(diagram).toContain("#10b981"); // Transfer Node is green
  });

  it("applies correct color for Wait for Response node", async () => {
    const pathwayWithWait = {
      ...validPathway,
      nodes: [
        ...validPathway.nodes,
        { id: "hold", type: "Wait for Response", data: { text: "Please hold" } },
      ],
      edges: [
        ...validPathway.edges,
        { source: "greet", target: "hold" },
        { source: "hold", target: "end" },
      ],
    };
    const tools = buildUtilityTools(makeClient(pathwayWithWait));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    const diagram = (result.data as { diagram: string }).diagram;
    expect(diagram).toContain("#8b5cf6"); // Wait for Response is violet
  });

  it("returns failure on API error", async () => {
    const tools = buildUtilityTools(makeErrorClient({ status: 500, message: "Down" }));
    const result = await tools.preview_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(false);
  });
});

describe("publish_pathway", () => {
  it("validates then publishes", async () => {
    let callCount = 0;
    const client: BlandClient = {
      request: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return validPathway;   // GET for validate
        return { status: "active" };                 // POST to publish
      }),
    };
    const tools = buildUtilityTools(client);
    const result = await tools.publish_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect(client.request).toHaveBeenCalledTimes(2);
  });

  it("does not publish if validation fails", async () => {
    const client = makeClient(invalidPathway);
    const tools = buildUtilityTools(client);
    const result = await tools.publish_pathway({ pathwayId: "p2" });
    expect(result.success).toBe(false);
    expect(result.errors).toBeDefined();
    expect(client.request).toHaveBeenCalledTimes(1); // only GET, no publish
  });

  it("returns failure on API error during publish", async () => {
    let callCount = 0;
    const client: BlandClient = {
      request: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return validPathway;
        throw { status: 403, message: "Unauthorized" };
      }),
    };
    const tools = buildUtilityTools(client);
    const result = await tools.publish_pathway({ pathwayId: "p1" });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Unauthorized");
  });
});

describe("list_pathway_versions", () => {
  it("returns version list", async () => {
    const client = makeClient([{ version: 1, createdAt: "2026-01-01" }]);
    const tools = buildUtilityTools(client);
    const result = await tools.list_pathway_versions({ pathwayId: "p1" });
    expect(result.success).toBe(true);
    expect(result.message).toContain("1 version");
  });

  it("returns failure on API error", async () => {
    const tools = buildUtilityTools(makeErrorClient({ status: 404, message: "Not found" }));
    const result = await tools.list_pathway_versions({ pathwayId: "bad" });
    expect(result.success).toBe(false);
  });
});

describe("restore_pathway_version", () => {
  it("restores a specific version", async () => {
    const tools = buildUtilityTools(makeClient({ success: true }));
    const result = await tools.restore_pathway_version({ pathwayId: "p1", version: 2 });
    expect(result.success).toBe(true);
    expect(result.message).toContain("2");
  });

  it("returns failure on API error", async () => {
    const tools = buildUtilityTools(makeErrorClient({ status: 404, message: "Version not found" }));
    const result = await tools.restore_pathway_version({ pathwayId: "p1", version: 99 });
    expect(result.success).toBe(false);
    expect(result.message).toContain("Version not found");
  });
});
