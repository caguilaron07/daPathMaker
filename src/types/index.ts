/** Uniform response envelope returned by every tool */
export type ToolResponse<T = unknown> = {
  success: boolean;
  data?: T;
  message: string;
  errors?: string[];
};

/** All supported BlandAI pathway node types */
export type NodeType =
  | "Default"
  | "End Call"
  | "Transfer Node"
  | "Knowledge Base"
  | "Webhook"
  | "Custom Code"
  | "Scheduling"
  | "Wait for Response";

/** Data fields per node type */
export type DefaultNodeData = { text: string };
export type EndCallNodeData = { message?: string };
export type TransferNodeData = { transferNumber: string; message?: string };
export type KnowledgeBaseNodeData = { kbId: string; prompt: string; fallbackMessage?: string };
export type WebhookNodeData = {
  url: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: unknown;
  responseMapping?: Record<string, string>;
};
export type CustomCodeNodeData = { code: string; timeout?: number };
export type SchedulingNodeData = { calendarId: string; confirmationMessage?: string; timezone?: string };
export type WaitForResponseNodeData = { text: string; waitSeconds?: number; holdMessage?: string };

export type NodeData =
  | DefaultNodeData
  | EndCallNodeData
  | TransferNodeData
  | KnowledgeBaseNodeData
  | WebhookNodeData
  | CustomCodeNodeData
  | SchedulingNodeData
  | WaitForResponseNodeData;

/** A single node in a pathway graph */
export type PathwayNode = {
  id: string;
  type: NodeType;
  data: NodeData;
  isStart?: boolean;
  /** Mark this node as a Global Node — accessible from every other node in the pathway. */
  isGlobal?: boolean;
  /** Label that triggers routing to this global node (required when isGlobal is true). */
  globalLabel?: string;
};

/** A directed edge between two nodes */
export type PathwayEdge = {
  source: string;
  target: string;
  label?: string;
  condition?: string;
};

/** Full pathway spec used for atomic creation */
export type PathwaySpec = {
  name: string;
  description?: string;
  nodes: PathwayNode[];
  edges: PathwayEdge[];
};

/** Pathway summary returned by list operations */
export type PathwaySummary = {
  id: string;
  name: string;
  description?: string;
  status: string;
  nodeCount?: number;
  createdAt: string;
  updatedAt: string;
};

/** Full pathway with nodes and edges */
export type PathwayDetail = PathwaySummary & {
  nodes: PathwayNode[];
  edges: PathwayEdge[];
};
