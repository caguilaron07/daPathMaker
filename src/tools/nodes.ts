import { getNodeTemplate } from "../lib/templates.js";
import { normalizeError } from "../lib/client.js";
import type { BlandClient } from "../lib/client.js";
import type { NodeType, PathwayNode, ToolResponse } from "../types/index.js";

type ListNodesInput = { pathwayId: string };
type GetNodeTemplateInput = { type: NodeType };
type AddNodeInput = { pathwayId: string; node: PathwayNode };
type UpdateNodeInput = { pathwayId: string; nodeId: string; data: Record<string, unknown> };
type DeleteNodeInput = { pathwayId: string; nodeId: string };

type PathwayResponse = {
  id: string;
  name: string;
  nodes: PathwayNode[];
  edges: Array<{ source: string; target: string; label?: string }>;
};

/**
 * Build surgical node-level tools for a pathway.
 * Each mutating operation does a read-modify-write against the BlandAI REST API.
 *
 * @param client - Authenticated BlandAI client
 */
export function buildNodeTools(client: BlandClient) {
  return {
    /** List all nodes in a pathway. */
    async list_nodes(input: ListNodesInput): Promise<ToolResponse<PathwayNode[]>> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const nodes = pathway.nodes ?? [];
        return {
          success: true,
          data: nodes,
          message: `Pathway has ${nodes.length} node${nodes.length === 1 ? "" : "s"}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to list nodes: ${e.message}` };
      }
    },

    /** Return a template (required + optional fields) for a given node type. */
    async get_node_template(input: GetNodeTemplateInput): Promise<ToolResponse> {
      try {
        const template = getNodeTemplate(input.type);
        return {
          success: true,
          data: template,
          message: `Template for '${input.type}' node. Fill in the required fields before calling add_node.`,
        };
      } catch (err) {
        return { success: false, message: String(err) };
      }
    },

    /** Append a new node to a pathway. Rejects duplicate IDs. */
    async add_node(input: AddNodeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const existingIds = new Set((pathway.nodes ?? []).map((n) => n.id));
        if (existingIds.has(input.node.id)) {
          return {
            success: false,
            message: `Node ID '${input.node.id}' already exists in this pathway. Use a unique ID.`,
          };
        }
        const nodes = [...(pathway.nodes ?? []), input.node];
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { nodes, edges: pathway.edges ?? [] });
        return {
          success: true,
          message: `Added node '${input.node.id}' (${input.node.type}) to pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to add node: ${e.message}` };
      }
    },

    /** Shallow-merge new data fields into an existing node's data object. */
    async update_node(input: UpdateNodeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const nodes = pathway.nodes ?? [];
        const nodeIndex = nodes.findIndex((n) => n.id === input.nodeId);
        if (nodeIndex === -1) {
          return {
            success: false,
            message: `Node '${input.nodeId}' not found in pathway ${input.pathwayId}.`,
          };
        }
        const updatedNodes = nodes.map((n, i) =>
          i === nodeIndex ? { ...n, data: { ...n.data, ...input.data } } : n
        );
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { nodes: updatedNodes, edges: pathway.edges ?? [] });
        return {
          success: true,
          message: `Updated node '${input.nodeId}' in pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to update node: ${e.message}` };
      }
    },

    /**
     * Delete a node and cascade-remove all edges that reference it.
     * This keeps the pathway graph consistent after deletion.
     */
    async delete_node(input: DeleteNodeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const nodeExists = (pathway.nodes ?? []).some((n) => n.id === input.nodeId);
        if (!nodeExists) {
          return {
            success: false,
            message: `Node '${input.nodeId}' not found in pathway ${input.pathwayId}.`,
          };
        }
        // Cascade: remove node AND all edges that reference it
        const nodes = (pathway.nodes ?? []).filter((n) => n.id !== input.nodeId);
        const edges = (pathway.edges ?? []).filter(
          (e) => e.source !== input.nodeId && e.target !== input.nodeId
        );
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { nodes, edges });
        return {
          success: true,
          message: `Deleted node '${input.nodeId}' and all its connected edges from pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to delete node: ${e.message}` };
      }
    },
  };
}
