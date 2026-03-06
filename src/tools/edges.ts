import { normalizeError } from "../lib/client.js";
import type { BlandClient } from "../lib/client.js";
import type { PathwayEdge, PathwayNode, ToolResponse } from "../types/index.js";

type AddEdgeInput = { pathwayId: string; source: string; target: string; label?: string; condition?: string };
type UpdateEdgeInput = { pathwayId: string; source: string; target: string; label?: string; condition?: string };
type DeleteEdgeInput = { pathwayId: string; source: string; target: string };

type PathwayResponse = {
  id: string;
  name: string;
  nodes: PathwayNode[];
  edges: PathwayEdge[];
};

/**
 * Build surgical edge-level tools for a pathway.
 * Each mutating operation validates node existence before writing,
 * keeping the pathway graph consistent.
 *
 * @param client - Authenticated BlandAI client
 */
export function buildEdgeTools(client: BlandClient) {
  return {
    /**
     * Add a directed edge between two existing nodes.
     * Rejects if either source or target node ID is not present in the pathway.
     */
    async add_edge(input: AddEdgeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const nodeIds = new Set((pathway.nodes ?? []).map((n) => n.id));

        if (!nodeIds.has(input.source)) {
          return {
            success: false,
            message: `Source node '${input.source}' not found in pathway. Add the node before connecting it.`,
          };
        }
        if (!nodeIds.has(input.target)) {
          return {
            success: false,
            message: `Target node '${input.target}' not found in pathway. Add the node before connecting it.`,
          };
        }

        const newEdge: PathwayEdge = {
          source: input.source,
          target: input.target,
          ...(input.label !== undefined && { label: input.label }),
          ...(input.condition !== undefined && { condition: input.condition }),
        };
        const edges = [...(pathway.edges ?? []), newEdge];
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { edges, nodes: pathway.nodes ?? [] });
        return {
          success: true,
          message: `Connected '${input.source}' -> '${input.target}'${input.label ? ` (label: "${input.label}")` : ""}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to add edge: ${e.message}` };
      }
    },

    /** Update the label or condition of an existing edge identified by source+target pair. */
    async update_edge(input: UpdateEdgeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const edges = pathway.edges ?? [];
        const edgeIndex = edges.findIndex(
          (e) => e.source === input.source && e.target === input.target
        );
        if (edgeIndex === -1) {
          return {
            success: false,
            message: `No edge found from '${input.source}' to '${input.target}' in pathway ${input.pathwayId}.`,
          };
        }
        const updatedEdges = edges.map((e, i) =>
          i === edgeIndex
            ? {
                ...e,
                ...(input.label !== undefined && { label: input.label }),
                ...(input.condition !== undefined && { condition: input.condition }),
              }
            : e
        );
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { edges: updatedEdges, nodes: pathway.nodes ?? [] });
        return {
          success: true,
          message: `Updated edge '${input.source}' -> '${input.target}'.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to update edge: ${e.message}` };
      }
    },

    /** Remove the edge identified by source+target pair. Returns failure if no such edge exists. */
    async delete_edge(input: DeleteEdgeInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>("GET", `/v1/convo_pathway/${input.pathwayId}`);
        const before = pathway.edges ?? [];
        const edges = before.filter(
          (e) => !(e.source === input.source && e.target === input.target)
        );
        if (edges.length === before.length) {
          return {
            success: false,
            message: `No edge found from '${input.source}' to '${input.target}' in pathway ${input.pathwayId}.`,
          };
        }
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, { edges, nodes: pathway.nodes ?? [] });
        return {
          success: true,
          message: `Deleted edge '${input.source}' -> '${input.target}'.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to delete edge: ${e.message}` };
      }
    },
  };
}
