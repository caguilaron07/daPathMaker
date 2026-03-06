import { describe, it, expect, vi } from "vitest";
import { buildScaffoldTool } from "../../src/tools/scaffold.js";
import type { BlandClient } from "../../src/lib/client.js";
import type { PathwaySpec } from "../../src/types/index.js";

const validSpec: PathwaySpec = {
  name: "Test Flow",
  nodes: [
    { id: "greet", type: "Default", data: { text: "Hello!" }, isStart: true },
    { id: "end", type: "End Call", data: {} },
  ],
  edges: [{ source: "greet", target: "end" }],
};

function makeClient(response: unknown): BlandClient {
  return { request: vi.fn().mockResolvedValue(response) };
}

describe("create_pathway_with_structure", () => {
  it("rejects invalid spec and returns all errors", async () => {
    const tool = buildScaffoldTool(makeClient({}));
    const badSpec: PathwaySpec = {
      name: "Bad",
      nodes: [{ id: "only", type: "Default", data: {} as never, isStart: true }],
      edges: [],
    };
    const result = await tool.create_pathway_with_structure(badSpec);
    expect(result.success).toBe(false);
    expect(result.errors).toBeDefined();
    expect(result.errors!.length).toBeGreaterThan(0);
  });

  it("does not call API when spec is invalid", async () => {
    const client = makeClient({});
    const tool = buildScaffoldTool(client);
    const badSpec: PathwaySpec = {
      name: "Bad",
      nodes: [{ id: "only", type: "Default", data: {} as never, isStart: true }],
      edges: [],
    };
    await tool.create_pathway_with_structure(badSpec);
    expect(client.request).not.toHaveBeenCalled();
  });

  it("returns dry run result without calling API", async () => {
    const client = makeClient({});
    const tool = buildScaffoldTool(client);
    const result = await tool.create_pathway_with_structure({ ...validSpec, dry_run: true });
    expect(result.success).toBe(true);
    expect(result.message).toContain("dry run");
    expect(client.request).not.toHaveBeenCalled();
  });

  it("creates pathway when spec is valid and dry_run is false", async () => {
    const tool = buildScaffoldTool(makeClient({ id: "new-id", name: "Test Flow" }));
    const result = await tool.create_pathway_with_structure({ ...validSpec, dry_run: false });
    expect(result.success).toBe(true);
    expect(result.message).toContain("Test Flow");
    expect(result.message).toContain("new-id");
  });

  it("creates pathway when dry_run is omitted", async () => {
    const tool = buildScaffoldTool(makeClient({ id: "abc", name: "Test Flow" }));
    const result = await tool.create_pathway_with_structure(validSpec);
    expect(result.success).toBe(true);
  });

  it("returns failure on API error", async () => {
    const tool = buildScaffoldTool({ request: vi.fn().mockRejectedValue({ status: 500, message: "Server error" }) });
    const result = await tool.create_pathway_with_structure(validSpec);
    expect(result.success).toBe(false);
    expect(result.message).toContain("Server error");
  });
});
