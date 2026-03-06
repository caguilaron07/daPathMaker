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
  | "Scheduling";

/** Data fields per node type */
export type DefaultNodeData = { text: string; [key: string]: unknown };
export type EndCallNodeData = { message?: string; [key: string]: unknown };
export type TransferNodeData = { transferNumber: string; [key: string]: unknown };
export type KnowledgeBaseNodeData = { kbId: string; prompt: string; [key: string]: unknown };
export type WebhookNodeData = {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: unknown;
  responseMapping?: Record<string, string>;
};
export type CustomCodeNodeData = { code: string; [key: string]: unknown };
export type SchedulingNodeData = { calendarId: string; [key: string]: unknown };

export type NodeData =
  | DefaultNodeData
  | EndCallNodeData
  | TransferNodeData
  | KnowledgeBaseNodeData
  | WebhookNodeData
  | CustomCodeNodeData
  | SchedulingNodeData;

/** A single node in a pathway graph */
export type PathwayNode = {
  id: string;
  type: NodeType;
  data: NodeData;
  isStart?: boolean;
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
  nodeCount: number;
  createdAt: string;
  updatedAt: string;
};

/** Full pathway with nodes and edges */
export type PathwayDetail = PathwaySummary & {
  nodes: PathwayNode[];
  edges: PathwayEdge[];
};
