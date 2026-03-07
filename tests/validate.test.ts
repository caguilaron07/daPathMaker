import { describe, it, expect } from "vitest";
import { validatePathwaySpec } from "../src/lib/validate.js";
import type { PathwaySpec } from "../src/types/index.js";

const minimalValid: PathwaySpec = {
  name: "Test",
  nodes: [
    { id: "start", type: "Default", data: { text: "Hello" }, isStart: true },
    { id: "end", type: "End Call", data: {} },
  ],
  edges: [{ source: "start", target: "end" }],
};

describe("validatePathwaySpec — valid pathway", () => {
  it("returns empty array for valid minimal pathway", () => {
    expect(validatePathwaySpec(minimalValid)).toHaveLength(0);
  });
});

describe("validatePathwaySpec — structural rules", () => {
  it("errors when no start node is designated", () => {
    const spec: PathwaySpec = {
      ...minimalValid,
      nodes: minimalValid.nodes.map((n) => ({ ...n, isStart: false })),
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.toLowerCase().includes("start"))).toBe(true);
  });

  it("errors when no End Call node exists", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [{ id: "start", type: "Default", data: { text: "Hi" }, isStart: true }],
      edges: [],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("End Call"))).toBe(true);
  });

  it("errors on duplicate node IDs", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "start", type: "End Call", data: {} },
      ],
      edges: [{ source: "start", target: "start" }],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.toLowerCase().includes("duplicate"))).toBe(true);
  });

  it("errors when edge references non-existent target node", () => {
    const spec: PathwaySpec = {
      ...minimalValid,
      edges: [{ source: "start", target: "ghost" }],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("ghost"))).toBe(true);
  });

  it("errors when edge references non-existent source node", () => {
    const spec: PathwaySpec = {
      ...minimalValid,
      edges: [{ source: "phantom", target: "end" }],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("phantom"))).toBe(true);
  });

  it("errors when non-end node has no outgoing edges", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "orphan", type: "Default", data: { text: "Lost" } },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [{ source: "start", target: "end" }],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("orphan"))).toBe(true);
  });

  it("returns ALL errors at once, not fail-fast", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: {} as never, isStart: true },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "end" },
        { source: "start", target: "missing" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    // Should catch both: missing text on Default AND missing edge target
    expect(errors.length).toBeGreaterThan(1);
  });
});

describe("validatePathwaySpec — type-specific rules", () => {
  it("errors when Transfer Node is missing transferNumber", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "transfer", type: "Transfer Node", data: {} as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "transfer" },
        { source: "transfer", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("transferNumber") && e.includes("transfer"))).toBe(true);
  });

  it("errors when Webhook node is missing url", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "hook", type: "Webhook", data: { method: "POST" } as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "hook" },
        { source: "hook", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("url") && e.includes("hook"))).toBe(true);
  });

  it("errors when Default node is missing text", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: {} as never, isStart: true },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [{ source: "start", target: "end" }],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("text") && e.includes("start"))).toBe(true);
  });

  it("errors when Knowledge Base is missing kbId", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "kb", type: "Knowledge Base", data: { prompt: "hello" } as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "kb" },
        { source: "kb", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("kbId") && e.includes("kb"))).toBe(true);
  });

  it("errors when Custom Code node is missing code", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "custom", type: "Custom Code", data: {} as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "custom" },
        { source: "custom", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("code") && e.includes("custom"))).toBe(true);
  });

  it("errors when Scheduling node is missing calendarId", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "sched", type: "Scheduling", data: {} as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "sched" },
        { source: "sched", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("calendarId") && e.includes("sched"))).toBe(true);
  });

  it("errors when Webhook node is missing method", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "hook", type: "Webhook", data: { url: "https://example.com" } as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "hook" },
        { source: "hook", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("method") && e.includes("hook"))).toBe(true);
  });

  it("errors when Knowledge Base node is missing prompt", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "kb", type: "Knowledge Base", data: { kbId: "kb-123" } as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "kb" },
        { source: "kb", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("prompt") && e.includes("kb"))).toBe(true);
  });

  it("errors when Wait for Response node is missing text", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "wait", type: "Wait for Response", data: {} as never },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "wait" },
        { source: "wait", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.includes("text") && e.includes("wait"))).toBe(true);
  });

  it("accepts valid Wait for Response node", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "start", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "wait", type: "Wait for Response", data: { text: "Please hold" } },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "start", target: "wait" },
        { source: "wait", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors).toHaveLength(0);
  });

  it("errors when multiple nodes have isStart: true", () => {
    const spec: PathwaySpec = {
      name: "Test",
      nodes: [
        { id: "a", type: "Default", data: { text: "Hi" }, isStart: true },
        { id: "b", type: "Default", data: { text: "Also" }, isStart: true },
        { id: "end", type: "End Call", data: {} },
      ],
      edges: [
        { source: "a", target: "end" },
        { source: "b", target: "end" },
      ],
    };
    const errors = validatePathwaySpec(spec);
    expect(errors.some((e) => e.toLowerCase().includes("multiple start"))).toBe(true);
  });
});
