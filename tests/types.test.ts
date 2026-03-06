import { describe, it, expect } from "vitest";
import type { ToolResponse, NodeType, PathwayNode, PathwayEdge, PathwaySpec } from "../src/types/index.js";

describe("ToolResponse", () => {
  it("accepts a success response", () => {
    const r: ToolResponse = { success: true, message: "ok" };
    expect(r.success).toBe(true);
  });

  it("accepts a failure response with errors", () => {
    const r: ToolResponse = {
      success: false,
      message: "validation failed",
      errors: ["Node 'x' missing field text"],
    };
    expect(r.errors).toHaveLength(1);
  });
});

describe("NodeType", () => {
  it("covers all 7 node types", () => {
    const types: NodeType[] = [
      "Default",
      "End Call",
      "Transfer Node",
      "Knowledge Base",
      "Webhook",
      "Custom Code",
      "Scheduling",
    ];
    expect(types).toHaveLength(7);
  });
});
