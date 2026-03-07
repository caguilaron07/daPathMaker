import { normalizeError } from "../lib/client.js";
import type { BlandClient } from "../lib/client.js";
import type { ToolResponse, PathwaySummary, PathwayDetail } from "../types/index.js";

type ListPathwaysInput = Record<string, never>;
type GetPathwayInput = { pathwayId: string };
type CreatePathwayInput = { name: string; description?: string };
type UpdatePathwayInput = { pathwayId: string; name?: string; description?: string };
type DeletePathwayInput = { pathwayId: string; confirmed: boolean };
type ClonePathwayInput = { pathwayId: string; newName: string };

/** BlandAI create pathway response shape */
type CreateResponse = { status: string; pathway_id: string };

/**
 * Build all pathway CRUD tools bound to a BlandClient.
 * Returns a plain object keyed by tool name for easy MCP wiring.
 */
export function buildPathwayTools(client: BlandClient) {
  return {
    /**
     * List all pathways in the account.
     * BlandAI returns a raw JSON array (not a wrapped object).
     */
    async list_pathways(_input: ListPathwaysInput): Promise<ToolResponse<PathwaySummary[]>> {
      try {
        const res = await client.request<PathwaySummary[]>("GET", "/v1/convo_pathway");
        const pathways = Array.isArray(res) ? res : [];
        return {
          success: true,
          data: pathways,
          message: `Found ${pathways.length} pathway${pathways.length === 1 ? "" : "s"}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to list pathways: ${e.message}` };
      }
    },

    /**
     * Retrieve a single pathway by ID including all nodes and edges.
     */
    async get_pathway(input: GetPathwayInput): Promise<ToolResponse<PathwayDetail>> {
      try {
        const pathway = await client.request<PathwayDetail>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        return {
          success: true,
          data: pathway,
          message: `Retrieved pathway '${pathway.name}' (${pathway.nodes?.length ?? 0} nodes, ${pathway.edges?.length ?? 0} edges).`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to get pathway: ${e.message}` };
      }
    },

    /**
     * Create a new pathway with an optional description.
     * Returns the newly created pathway ID.
     */
    async create_pathway(input: CreatePathwayInput): Promise<ToolResponse> {
      try {
        const res = await client.request<CreateResponse>(
          "POST",
          "/api-v1/pathways",
          {
            name: input.name,
            ...(input.description !== undefined && { description: input.description }),
          }
        );
        return {
          success: true,
          data: res,
          message: `Created pathway '${input.name}' with ID ${res.pathway_id}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to create pathway: ${e.message}` };
      }
    },

    /**
     * Update metadata (name/description) of an existing pathway.
     * Fetches the pathway first to preserve nodes and edges in the POST body,
     * since BlandAI treats absent fields as "clear" on update.
     */
    async update_pathway(input: UpdatePathwayInput): Promise<ToolResponse> {
      try {
        // Fetch first to preserve nodes and edges in the update payload
        const source = await client.request<PathwayDetail>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        const body: Record<string, unknown> = {
          nodes: source.nodes ?? [],
          edges: source.edges ?? [],
        };
        if (input.name !== undefined) body["name"] = input.name;
        if (input.description !== undefined) body["description"] = input.description;

        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, body);
        return {
          success: true,
          message: `Updated pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to update pathway: ${e.message}` };
      }
    },

    /**
     * Permanently delete a pathway. Requires confirmed: true as a safety guard.
     * This action is irreversible — all nodes and edges are also deleted.
     */
    async delete_pathway(input: DeletePathwayInput): Promise<ToolResponse> {
      if (!input.confirmed) {
        return {
          success: false,
          message:
            "Deletion requires confirmed: true. This action is irreversible — the pathway and all its nodes/edges will be permanently deleted.",
        };
      }
      try {
        await client.request("DELETE", `/v1/convo_pathway/${input.pathwayId}`, undefined);
        return {
          success: true,
          message: `Deleted pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to delete pathway: ${e.message}` };
      }
    },

    /**
     * Clone an existing pathway under a new name.
     * Fetches the source pathway then creates a copy preserving nodes and edges.
     */
    async clone_pathway(input: ClonePathwayInput): Promise<ToolResponse> {
      try {
        const source = await client.request<PathwayDetail>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        const cloned = await client.request<CreateResponse>(
          "POST",
          "/api-v1/pathways",
          {
            name: input.newName,
            ...(source.description !== undefined && { description: source.description }),
            nodes: source.nodes ?? [],
            edges: source.edges ?? [],
          }
        );
        return {
          success: true,
          data: cloned,
          message: `Cloned pathway '${source.name}' to '${input.newName}' with ID ${cloned.pathway_id}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to clone pathway: ${e.message}` };
      }
    },
  };
}
