import type { PathwayNode, PathwaySpec } from "../types/index.js";

/**
 * Validate a PathwaySpec before sending it to the BlandAI API.
 * Collects ALL errors in a single pass so callers can fix everything at once.
 *
 * @param spec - The pathway spec to validate.
 * @returns Array of human-readable error strings (empty means valid).
 */
export function validatePathwaySpec(spec: PathwaySpec): string[] {
  const errors: string[] = [];
  const nodeIds = new Set<string>();

  // 1. Duplicate node IDs
  for (const node of spec.nodes) {
    if (nodeIds.has(node.id)) {
      errors.push(
        `Duplicate node ID '${node.id}' — all node IDs must be unique within a pathway.`
      );
    }
    nodeIds.add(node.id);
  }

  // 2. Exactly one start node required
  const startNodes = spec.nodes.filter((n) => n.isStart === true);
  if (startNodes.length === 0) {
    errors.push(
      "No start node designated — set isStart: true on the entry node."
    );
  }

  if (startNodes.length > 1) {
    const ids = startNodes.map((n) => `'${n.id}'`).join(", ");
    errors.push(
      `Multiple start nodes found: ${ids} — only one node can have isStart: true.`
    );
  }

  // 3. At least one End Call node required
  const hasEndCall = spec.nodes.some((n) => n.type === "End Call");
  if (!hasEndCall) {
    errors.push(
      "No End Call node found — every pathway must have at least one End Call node."
    );
  }

  // 4. Edge source/target references must point to known nodes
  for (const edge of spec.edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push(`Edge references unknown source node '${edge.source}'.`);
    }
    if (!nodeIds.has(edge.target)) {
      errors.push(`Edge references unknown target node '${edge.target}'.`);
    }
  }

  // 5. Dead-end detection — non-End Call nodes must have at least one outgoing edge
  const nodesWithOutgoingEdges = new Set(spec.edges.map((e) => e.source));
  for (const node of spec.nodes) {
    if (node.type !== "End Call" && !nodesWithOutgoingEdges.has(node.id)) {
      errors.push(
        `Node '${node.id}' (${node.type}) has no outgoing edges — ` +
          `add an edge from it to continue the pathway, or change its type to End Call.`
      );
    }
  }

  // 6. Type-specific required field checks
  for (const node of spec.nodes) {
    errors.push(...validateNodeFields(node));
  }

  return errors;
}

/**
 * Validate required fields for a single node based on its type.
 *
 * @param node - The node to validate.
 * @returns Array of error strings for this node (empty means valid).
 */
function validateNodeFields(node: PathwayNode): string[] {
  const errors: string[] = [];
  const d = node.data as Record<string, unknown>;

  switch (node.type) {
    case "Default":
      if (!d["text"]) {
        errors.push(
          `Node '${node.id}' (Default) is missing required field 'text' — ` +
            `the message the AI speaks at this step.`
        );
      }
      break;

    case "Transfer Node":
      if (!d["transferNumber"]) {
        errors.push(
          `Node '${node.id}' (Transfer Node) is missing required field 'transferNumber' — ` +
            `an E.164 phone number like +15551234567.`
        );
      }
      break;

    case "Knowledge Base":
      if (!d["kbId"]) {
        errors.push(
          `Node '${node.id}' (Knowledge Base) is missing required field 'kbId'.`
        );
      }
      if (!d["prompt"]) {
        errors.push(
          `Node '${node.id}' (Knowledge Base) is missing required field 'prompt'.`
        );
      }
      break;

    case "Webhook":
      if (!d["url"]) {
        errors.push(
          `Node '${node.id}' (Webhook) is missing required field 'url'.`
        );
      }
      if (!d["method"]) {
        errors.push(
          `Node '${node.id}' (Webhook) is missing required field 'method'.`
        );
      }
      break;

    case "Custom Code":
      if (!d["code"]) {
        errors.push(
          `Node '${node.id}' (Custom Code) is missing required field 'code'.`
        );
      }
      break;

    case "Scheduling":
      if (!d["calendarId"]) {
        errors.push(
          `Node '${node.id}' (Scheduling) is missing required field 'calendarId'.`
        );
      }
      break;

    case "Wait for Response":
      if (!d["text"]) {
        errors.push(
          `Node '${node.id}' (Wait for Response) is missing required field 'text' — ` +
            `the message the AI speaks before waiting.`
        );
      }
      break;

    // End Call has no required fields beyond what the type system enforces
  }

  return errors;
}
