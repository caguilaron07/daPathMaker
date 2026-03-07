import { validatePathwaySpec } from "../lib/validate.js";
import { normalizeError } from "../lib/client.js";
import type { BlandClient } from "../lib/client.js";
import type { PathwayNode, PathwayEdge, PathwaySpec, ToolResponse } from "../types/index.js";

type PathwayIdInput = { pathwayId: string };
type RestoreVersionInput = { pathwayId: string; version: number };

type PathwayResponse = {
  id: string;
  name: string;
  nodes: PathwayNode[];
  edges: PathwayEdge[];
};

/** Mermaid fill color by BlandAI node type */
const NODE_COLORS: Record<string, string> = {
  "Default": "#6366f1",
  "End Call": "#ef4444",
  "Transfer Node": "#10b981",
  "Knowledge Base": "#10b981",
  "Webhook": "#f59e0b",
  "Custom Code": "#f59e0b",
  "Scheduling": "#10b981",
  "Wait for Response": "#8b5cf6",
};

/**
 * Build the five utility tools: validate_pathway, preview_pathway,
 * publish_pathway, list_pathway_versions, restore_pathway_version.
 *
 * @param client - Authenticated BlandAI client.
 */
export function buildUtilityTools(client: BlandClient) {
  return {
    /**
     * Fetch a live pathway from the API and run local validation against it.
     */
    async validate_pathway(input: PathwayIdInput): Promise<ToolResponse> {
      try {
        const pathway = await client.request<PathwayResponse>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        const spec: PathwaySpec = {
          name: pathway.name,
          nodes: pathway.nodes ?? [],
          edges: pathway.edges ?? [],
        };
        const errors = validatePathwaySpec(spec);
        if (errors.length > 0) {
          return {
            success: false,
            message: `Pathway '${pathway.name}' has ${errors.length} validation error${errors.length === 1 ? "" : "s"}.`,
            errors,
          };
        }
        return {
          success: true,
          message: `Pathway '${pathway.name}' is valid (${spec.nodes.length} nodes, ${spec.edges.length} edges).`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to validate pathway: ${e.message}` };
      }
    },

    /**
     * Fetch a pathway and render it as a Mermaid flowchart diagram string.
     * Nodes are color-coded by type; edges carry labels where present.
     */
    async preview_pathway(input: PathwayIdInput): Promise<ToolResponse<{ diagram: string }>> {
      try {
        const pathway = await client.request<PathwayResponse>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        const nodes: PathwayNode[] = pathway.nodes ?? [];
        const edges: PathwayEdge[] = pathway.edges ?? [];

        const lines: string[] = ["flowchart TD"];

        // Node declarations
        for (const node of nodes) {
          const label = node.id.replace(/_/g, " ");
          lines.push(`    ${sanitizeId(node.id)}["${label}"]`);
        }

        // Edge declarations
        for (const edge of edges) {
          const edgeDecl = edge.label
            ? `    ${sanitizeId(edge.source)} -->|"${edge.label}"| ${sanitizeId(edge.target)}`
            : `    ${sanitizeId(edge.source)} --> ${sanitizeId(edge.target)}`;
          lines.push(edgeDecl);
        }

        // Per-node color style directives
        for (const node of nodes) {
          const color = NODE_COLORS[node.type] ?? "#6b7280";
          lines.push(`    style ${sanitizeId(node.id)} fill:${color},color:#fff`);
        }

        const diagram = lines.join("\n");
        return {
          success: true,
          data: { diagram },
          message: `Generated Mermaid diagram for pathway '${pathway.name}' (${nodes.length} nodes). Wrap in \`\`\`mermaid to render.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to preview pathway: ${e.message}` };
      }
    },

    /**
     * Validate a pathway locally, then publish it via the BlandAI API if valid.
     * Refuses to publish when validation errors exist to prevent broken live pathways.
     */
    async publish_pathway(input: PathwayIdInput): Promise<ToolResponse> {
      try {
        // Step 1: fetch and validate
        const pathway = await client.request<PathwayResponse>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}`
        );
        const spec: PathwaySpec = {
          name: pathway.name,
          nodes: pathway.nodes ?? [],
          edges: pathway.edges ?? [],
        };
        const errors = validatePathwaySpec(spec);
        if (errors.length > 0) {
          return {
            success: false,
            message: `Cannot publish — pathway '${pathway.name}' has ${errors.length} validation error${errors.length === 1 ? "" : "s"}.`,
            errors,
          };
        }

        // Step 2: publish
        await client.request("POST", `/v1/convo_pathway/${input.pathwayId}`, {
          status: "active",
          nodes: pathway.nodes ?? [],
          edges: pathway.edges ?? [],
        });
        return {
          success: true,
          message: `Pathway '${pathway.name}' is now live.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to publish pathway: ${e.message}` };
      }
    },

    /**
     * List version history for a pathway.
     *
     * Note: BlandAI's version endpoint (`GET /v1/convo_pathway/:id/versions`) may not be
     * available on all plans. This is a best-effort implementation; the API may return 404.
     */
    async list_pathway_versions(input: PathwayIdInput): Promise<ToolResponse> {
      try {
        const versions = await client.request<unknown[]>(
          "GET",
          `/v1/convo_pathway/${input.pathwayId}/versions`
        );
        const count = Array.isArray(versions) ? versions.length : 0;
        return {
          success: true,
          data: versions,
          message: `Found ${count} version${count === 1 ? "" : "s"} for pathway ${input.pathwayId}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to list versions: ${e.message}` };
      }
    },

    /**
     * Restore a pathway to a specific version.
     *
     * Note: BlandAI's restore endpoint (`POST /v1/convo_pathway/:id/versions/:version/restore`)
     * may not be available on all plans. This is a best-effort implementation.
     */
    async restore_pathway_version(input: RestoreVersionInput): Promise<ToolResponse> {
      try {
        await client.request(
          "POST",
          `/v1/convo_pathway/${input.pathwayId}/versions/${input.version}/restore`
        );
        return {
          success: true,
          message: `Restored pathway ${input.pathwayId} to version ${input.version}.`,
        };
      } catch (err) {
        const e = normalizeError(err);
        return { success: false, message: `Failed to restore version: ${e.message}` };
      }
    },
  };
}

/**
 * Sanitize a node ID to a valid Mermaid identifier (alphanumeric + underscores only).
 * Appends a numeric suffix when sanitization changes the id to prevent collisions
 * between ids like "step-1" and "step_1" both mapping to "step_1".
 */
function sanitizeId(id: string): string {
  const sanitized = id.replace(/[^a-zA-Z0-9_]/g, "_");
  if (sanitized !== id) {
    const suffix = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) % 1000;
    return `${sanitized}_${suffix}`;
  }
  return sanitized;
}
