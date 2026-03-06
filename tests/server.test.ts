import { describe, it, expect, vi } from "vitest";

vi.mock("../src/lib/client.js", () => ({
  createClient: vi.fn().mockReturnValue({
    request: vi.fn().mockResolvedValue({}),
  }),
  normalizeError: vi.fn().mockReturnValue({ code: 500, message: "error" }),
}));

import { buildServer, TOOL_NAMES } from "../src/server.js";

describe("buildServer", () => {
  it("exports exactly 20 tool names", () => {
    expect(TOOL_NAMES).toHaveLength(20);
  });

  it("includes all expected tool names", () => {
    const expected = [
      "list_pathways", "get_pathway", "create_pathway", "create_pathway_with_structure",
      "update_pathway", "delete_pathway", "clone_pathway",
      "list_nodes", "add_node", "update_node", "delete_node", "get_node_template",
      "add_edge", "update_edge", "delete_edge",
      "validate_pathway", "preview_pathway", "publish_pathway",
      "list_pathway_versions", "restore_pathway_version",
    ];
    for (const name of expected) {
      expect(TOOL_NAMES).toContain(name);
    }
  });

  it("creates a server without throwing", () => {
    process.env["BLAND_API_KEY"] = "test-key";
    expect(() => buildServer()).not.toThrow();
  });
});
