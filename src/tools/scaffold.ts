import { validatePathwaySpec } from "../lib/validate.js";
import { normalizeError } from "../lib/client.js";
import type { BlandClient } from "../lib/client.js";
import type { PathwaySpec, ToolResponse } from "../types/index.js";

type ScaffoldInput = PathwaySpec & { dry_run?: boolean };

/**
 * Build the atomic scaffold tool that creates a complete pathway in one call.
 * Pre-flight validation catches all structural errors before touching the API.
 *
 * @param client - Authenticated BlandAI client
 */
export function buildScaffoldTool(client: BlandClient) {
  return {
    /**
     * Validate and atomically create a pathway with nodes and edges.
     * Set dry_run: true to validate without creating.
     */
    async create_pathway_with_structure(input: ScaffoldInput): Promise<ToolResponse> {
      const { dry_run, ...spec } = input;

      // Pre-flight validation — collect all errors at once
      const errors = validatePathwaySpec(spec);
      if (errors.length > 0) {
        return {
          success: false,
          message: `Pathway spec has ${errors.length} validation error${errors.length === 1 ? "" : "s"}. Fix all before creating.`,
          errors,
        };
      }

      if (dry_run === true) {
        return {
          success: true,
          data: spec,
          message: `dry run: pathway '${spec.name}' validated successfully (${spec.nodes.length} nodes, ${spec.edges.length} edges). Pass dry_run: false to create.`,
        };
      }

      try {
        const res = await client.request<{ status: string; pathway_id: string }>(
          "POST",
          "/api-v1/pathways",
          {
            name: spec.name,
            ...(spec.description !== undefined && { description: spec.description }),
            nodes: spec.nodes,
            edges: spec.edges,
          }
        );
        return {
          success: true,
          data: res,
          message: `Created pathway '${spec.name}' with ID ${res.pathway_id} (${spec.nodes.length} nodes, ${spec.edges.length} edges).`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to create pathway: ${e.message}` };
      }
    },
  };
}
