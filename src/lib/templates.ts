import type { NodeType } from "../types/index.js";

export const NODE_TYPES: NodeType[] = [
  "Default",
  "End Call",
  "Transfer Node",
  "Knowledge Base",
  "Webhook",
  "Custom Code",
  "Scheduling",
  "Wait for Response",
];

export type NodeTemplate = {
  type: NodeType;
  required: Record<string, string>;
  optional: Record<string, unknown>;
  description: string;
};

const TEMPLATES: Record<NodeType, NodeTemplate> = {
  "Default": {
    type: "Default",
    required: {
      text: "<the message the AI speaks at this step>",
    },
    optional: {
      voice: "default",
      condition: "",
    },
    description: "Speak a message and optionally branch based on caller response.",
  },
  "End Call": {
    type: "End Call",
    required: {},
    optional: {
      message: "<optional farewell message before hanging up>",
    },
    description: "Ends the call. Add an optional closing message.",
  },
  "Transfer Node": {
    type: "Transfer Node",
    required: {
      transferNumber: "<E.164 phone number e.g. +15551234567>",
    },
    optional: {
      message: "<message to play before transfer>",
    },
    description: "Transfer the caller to a phone number.",
  },
  "Knowledge Base": {
    type: "Knowledge Base",
    required: {
      kbId: "<knowledge base ID from BlandAI dashboard>",
      prompt: "<question or topic to query the knowledge base with>",
    },
    optional: {
      fallbackMessage: "<message if KB has no answer>",
    },
    description: "Query a BlandAI Knowledge Base and speak the result.",
  },
  "Webhook": {
    type: "Webhook",
    required: {
      url: "<full URL of the endpoint>",
      method: "POST",
    },
    optional: {
      headers: {},
      body: {},
      responseMapping: {},
    },
    description:
      "Make an HTTP request. Response fields can be mapped to pathway variables.",
  },
  "Custom Code": {
    type: "Custom Code",
    required: {
      code: "<JavaScript code to execute>",
    },
    optional: {
      timeout: 5000,
    },
    description: "Run custom JavaScript during the call.",
  },
  "Scheduling": {
    type: "Scheduling",
    required: {
      calendarId: "<calendar ID from BlandAI scheduling setup>",
    },
    optional: {
      confirmationMessage: "<message to confirm the booking>",
      timezone: "UTC",
    },
    description: "Book an appointment using BlandAI's scheduling integration.",
  },
  "Wait for Response": {
    type: "Wait for Response",
    required: {
      text: "<the message the AI speaks before waiting>",
    },
    optional: {
      waitSeconds: 30,
      holdMessage: "<message to repeat while waiting for response>",
    },
    description:
      "Like Default but pauses if the caller needs time to respond or is placed on hold.",
  },
};

/** Return the template (required + optional fields) for a given node type. */
export function getNodeTemplate(type: NodeType): NodeTemplate {
  const template = TEMPLATES[type];
  if (!template) {
    throw new Error(
      `Unknown node type: "${String(type)}". Valid types: ${NODE_TYPES.join(", ")}`
    );
  }
  return template;
}
