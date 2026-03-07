import { describe, it, expectTypeOf } from "vitest";
import type { ToolResponse, NodeType, PathwayNode, PathwayEdge, PathwaySpec } from "../src/types/index.js";

describe("ToolResponse", () => {
  it("success shape is assignable", () => {
    expectTypeOf({ success: true, message: "ok" }).toMatchTypeOf<ToolResponse>();
  });

  it("has optional data and errors fields", () => {
    expectTypeOf<ToolResponse>().toHaveProperty("data");
    expectTypeOf<ToolResponse>().toHaveProperty("errors");
  });

  it("is generic over data type", () => {
    expectTypeOf<ToolResponse<string[]>>().toHaveProperty("data").toEqualTypeOf<string[] | undefined>();
  });
});

describe("NodeType", () => {
  it("includes all 8 expected values", () => {
    expectTypeOf<"Default">().toMatchTypeOf<NodeType>();
    expectTypeOf<"End Call">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Transfer Node">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Knowledge Base">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Webhook">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Custom Code">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Scheduling">().toMatchTypeOf<NodeType>();
    expectTypeOf<"Wait for Response">().toMatchTypeOf<NodeType>();
  });

  it("does not include invalid values", () => {
    expectTypeOf<"Unknown">().not.toMatchTypeOf<NodeType>();
    expectTypeOf<"default">().not.toMatchTypeOf<NodeType>();
  });
});

describe("PathwayNode", () => {
  it("has required id, type, data fields", () => {
    expectTypeOf<PathwayNode>().toHaveProperty("id").toEqualTypeOf<string>();
    expectTypeOf<PathwayNode>().toHaveProperty("type").toMatchTypeOf<NodeType>();
  });
});

describe("PathwaySpec", () => {
  it("has name, nodes, edges", () => {
    expectTypeOf<PathwaySpec>().toHaveProperty("name").toEqualTypeOf<string>();
    expectTypeOf<PathwaySpec>().toHaveProperty("nodes").toMatchTypeOf<PathwayNode[]>();
    expectTypeOf<PathwaySpec>().toHaveProperty("edges").toMatchTypeOf<PathwayEdge[]>();
  });
});
