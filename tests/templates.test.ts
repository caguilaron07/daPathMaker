import { describe, it, expect } from "vitest";
import { getNodeTemplate, NODE_TYPES } from "../src/lib/templates.js";
import type { NodeType } from "../src/types/index.js";

describe("NODE_TYPES", () => {
  it("contains exactly 8 node types", () => {
    expect(NODE_TYPES).toHaveLength(8);
  });

  it("contains all expected types", () => {
    const expected: NodeType[] = [
      "Default", "End Call", "Transfer Node",
      "Knowledge Base", "Webhook", "Custom Code", "Scheduling",
      "Wait for Response",
    ];
    for (const t of expected) {
      expect(NODE_TYPES).toContain(t);
    }
  });
});

describe("getNodeTemplate", () => {
  it("returns a template for every node type", () => {
    for (const type of NODE_TYPES) {
      const t = getNodeTemplate(type);
      expect(t.type).toBe(type);
      expect(t.required).toBeDefined();
      expect(t.optional).toBeDefined();
      expect(typeof t.description).toBe("string");
      expect(t.description.length).toBeGreaterThan(0);
    }
  });

  it("Webhook template requires url and method", () => {
    const t = getNodeTemplate("Webhook");
    expect(Object.keys(t.required)).toContain("url");
    expect(Object.keys(t.required)).toContain("method");
  });

  it("Transfer Node template requires transferNumber", () => {
    const t = getNodeTemplate("Transfer Node");
    expect(Object.keys(t.required)).toContain("transferNumber");
  });

  it("Knowledge Base template requires kbId and prompt", () => {
    const t = getNodeTemplate("Knowledge Base");
    expect(Object.keys(t.required)).toContain("kbId");
    expect(Object.keys(t.required)).toContain("prompt");
  });

  it("Default template requires text", () => {
    const t = getNodeTemplate("Default");
    expect(Object.keys(t.required)).toContain("text");
  });

  it("Custom Code template requires code", () => {
    const t = getNodeTemplate("Custom Code");
    expect(Object.keys(t.required)).toContain("code");
  });

  it("Scheduling template requires calendarId", () => {
    const t = getNodeTemplate("Scheduling");
    expect(Object.keys(t.required)).toContain("calendarId");
  });

  it("End Call has no required fields", () => {
    const t = getNodeTemplate("End Call");
    expect(Object.keys(t.required)).toHaveLength(0);
  });

  it("Wait for Response template requires text", () => {
    const t = getNodeTemplate("Wait for Response");
    expect(Object.keys(t.required)).toContain("text");
  });

  it("throws for unknown node type", () => {
    // @ts-expect-error testing runtime guard
    expect(() => getNodeTemplate("Unknown")).toThrow();
  });
});
