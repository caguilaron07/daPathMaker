import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createClient } from "./lib/client.js";
import { NODE_TYPES } from "./lib/templates.js";
import { buildPathwayTools } from "./tools/pathways.js";
import { buildScaffoldTool } from "./tools/scaffold.js";
import { buildNodeTools } from "./tools/nodes.js";
import { buildEdgeTools } from "./tools/edges.js";
import { buildUtilityTools } from "./tools/utility.js";
import type { ToolResponse } from "./types/index.js";

/** All 20 tool names registered by this server. */
export const TOOL_NAMES: readonly string[] = [
  "list_pathways",
  "get_pathway",
  "create_pathway",
  "create_pathway_with_structure",
  "update_pathway",
  "delete_pathway",
  "clone_pathway",
  "list_nodes",
  "add_node",
  "update_node",
  "delete_node",
  "get_node_template",
  "add_edge",
  "update_edge",
  "delete_edge",
  "validate_pathway",
  "preview_pathway",
  "publish_pathway",
  "list_pathway_versions",
  "restore_pathway_version",
] as const;

// ---------------------------------------------------------------------------
// Shared sub-schemas reused across multiple tool input shapes
// ---------------------------------------------------------------------------

const NodeTypeSchema = z.enum(NODE_TYPES as [string, ...string[]]);

const NodeDataSchema = z.record(z.unknown()).describe("Node data fields (varies by type)");

const PathwayNodeSchema = z.object({
  id: z.string().describe("Unique node identifier"),
  type: NodeTypeSchema,
  data: NodeDataSchema,
  isStart: z.boolean().optional().describe("Whether this is the start node"),
});

const PathwayEdgeSchema = z.object({
  source: z.string().describe("Source node ID"),
  target: z.string().describe("Target node ID"),
  label: z.string().optional().describe("Edge label shown in UI"),
  condition: z.string().optional().describe("Condition expression for branching"),
});

// ---------------------------------------------------------------------------
// Helper: wrap a tool response as MCP content
// ---------------------------------------------------------------------------

function toContent(result: ToolResponse): { content: Array<{ type: "text"; text: string }> } {
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
}

// ---------------------------------------------------------------------------
// buildServer — create and wire up the McpServer with all 20 tools
// ---------------------------------------------------------------------------

/**
 * Create and configure the MCP server with all 20 BlandAI pathway tools.
 * Accepts an optional existing McpServer (used by the Vercel HTTP transport);
 * if omitted, a new McpServer is created (used by the stdio entry point).
 *
 * @param existingServer - An already-constructed McpServer to register tools on.
 * @returns The configured McpServer instance ready to connect to a transport.
 */
export function buildServer(existingServer?: McpServer): { server: McpServer } {
  const client = createClient();

  const pathwayTools = buildPathwayTools(client);
  const scaffoldTool = buildScaffoldTool(client);
  const nodeTools = buildNodeTools(client);
  const edgeTools = buildEdgeTools(client);
  const utilityTools = buildUtilityTools(client);

  const server =
    existingServer ??
    new McpServer(
      { name: "daPathMaker", version: "0.1.0" },
      { capabilities: { tools: {} } }
    );

  // ─── Pathway CRUD ────────────────────────────────────────────────────────

  server.tool(
    "list_pathways",
    "List all BlandAI pathways in the account.",
    {},
    async () => toContent(await pathwayTools.list_pathways({}))
  );

  server.tool(
    "get_pathway",
    "Retrieve a single pathway by ID including all nodes and edges.",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) => toContent(await pathwayTools.get_pathway({ pathwayId }))
  );

  server.tool(
    "create_pathway",
    "Create a new empty pathway.",
    {
      name: z.string().describe("Pathway name"),
      description: z.string().optional().describe("Optional description"),
    },
    async ({ name, description }) =>
      toContent(
        await pathwayTools.create_pathway({
          name,
          ...(description !== undefined && { description }),
        })
      )
  );

  server.tool(
    "update_pathway",
    "Update the name or description of an existing pathway.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      name: z.string().optional().describe("New name"),
      description: z.string().optional().describe("New description"),
    },
    async ({ pathwayId, name, description }) =>
      toContent(
        await pathwayTools.update_pathway({
          pathwayId,
          ...(name !== undefined && { name }),
          ...(description !== undefined && { description }),
        })
      )
  );

  server.tool(
    "delete_pathway",
    // Destructive: requires 'write' scope. Scope is enforced at the auth middleware
    // layer (api/mcp.ts authHandler). Per-tool scope injection is not supported
    // by @vercel/mcp-adapter v0.7.0.
    "Permanently delete a pathway and all its nodes/edges. Requires confirmed: true.",
    {
      pathwayId: z.string().describe("Pathway ID to delete"),
      confirmed: z.boolean().describe("Must be true to proceed — this action is irreversible"),
    },
    async ({ pathwayId, confirmed }) =>
      toContent(await pathwayTools.delete_pathway({ pathwayId, confirmed }))
  );

  server.tool(
    "clone_pathway",
    "Clone an existing pathway under a new name, preserving all nodes and edges.",
    {
      pathwayId: z.string().describe("Source pathway ID"),
      newName: z.string().describe("Name for the cloned pathway"),
    },
    async ({ pathwayId, newName }) =>
      toContent(await pathwayTools.clone_pathway({ pathwayId, newName }))
  );

  // ─── Scaffold (atomic create) ─────────────────────────────────────────────

  server.tool(
    "create_pathway_with_structure",
    "Validate and atomically create a complete pathway with nodes and edges in one call. Set dry_run: true to validate without creating.",
    {
      name: z.string().describe("Pathway name"),
      description: z.string().optional().describe("Optional description"),
      nodes: z.array(PathwayNodeSchema).describe("Array of nodes"),
      edges: z.array(PathwayEdgeSchema).describe("Array of directed edges"),
      dry_run: z.boolean().optional().describe("If true, validate only — do not create"),
    },
    async ({ name, description, nodes, edges, dry_run }) =>
      toContent(
        await scaffoldTool.create_pathway_with_structure({
          name,
          ...(description !== undefined && { description }),
          nodes: nodes as Parameters<typeof scaffoldTool.create_pathway_with_structure>[0]["nodes"],
          edges: edges as Parameters<typeof scaffoldTool.create_pathway_with_structure>[0]["edges"],
          ...(dry_run !== undefined && { dry_run }),
        })
      )
  );

  // ─── Node tools ───────────────────────────────────────────────────────────

  server.tool(
    "list_nodes",
    "List all nodes in a pathway.",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) => toContent(await nodeTools.list_nodes({ pathwayId }))
  );

  server.tool(
    "add_node",
    "Append a new node to a pathway. Use get_node_template first to see required fields.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      node: PathwayNodeSchema.describe("Node to add"),
    },
    async ({ pathwayId, node }) =>
      toContent(
        await nodeTools.add_node({
          pathwayId,
          node: node as Parameters<typeof nodeTools.add_node>[0]["node"],
        })
      )
  );

  server.tool(
    "update_node",
    "Shallow-merge new data fields into an existing node's data object.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      nodeId: z.string().describe("Node ID to update"),
      data: z.record(z.unknown()).describe("Partial data fields to merge into the node"),
    },
    async ({ pathwayId, nodeId, data }) =>
      toContent(await nodeTools.update_node({ pathwayId, nodeId, data }))
  );

  server.tool(
    "delete_node",
    "Delete a node and cascade-remove all edges that reference it.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      nodeId: z.string().describe("Node ID to delete"),
    },
    async ({ pathwayId, nodeId }) =>
      toContent(await nodeTools.delete_node({ pathwayId, nodeId }))
  );

  server.tool(
    "get_node_template",
    "Return a template with required and optional fields for a given node type.",
    { type: NodeTypeSchema.describe("Node type to get the template for") },
    async ({ type }) =>
      toContent(
        await nodeTools.get_node_template({
          type: type as Parameters<typeof nodeTools.get_node_template>[0]["type"],
        })
      )
  );

  // ─── Edge tools ───────────────────────────────────────────────────────────

  server.tool(
    "add_edge",
    "Add a directed edge between two existing nodes. Both nodes must already exist in the pathway.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      source: z.string().describe("Source node ID"),
      target: z.string().describe("Target node ID"),
      label: z.string().optional().describe("Edge label"),
      condition: z.string().optional().describe("Condition expression for branching"),
    },
    async ({ pathwayId, source, target, label, condition }) =>
      toContent(
        await edgeTools.add_edge({
          pathwayId,
          source,
          target,
          ...(label !== undefined && { label }),
          ...(condition !== undefined && { condition }),
        })
      )
  );

  server.tool(
    "update_edge",
    "Update the label or condition of an existing edge identified by its source+target pair.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      source: z.string().describe("Source node ID"),
      target: z.string().describe("Target node ID"),
      label: z.string().optional().describe("New label"),
      condition: z.string().optional().describe("New condition"),
    },
    async ({ pathwayId, source, target, label, condition }) =>
      toContent(
        await edgeTools.update_edge({
          pathwayId,
          source,
          target,
          ...(label !== undefined && { label }),
          ...(condition !== undefined && { condition }),
        })
      )
  );

  server.tool(
    "delete_edge",
    "Remove the edge identified by its source+target pair.",
    {
      pathwayId: z.string().describe("Pathway ID"),
      source: z.string().describe("Source node ID"),
      target: z.string().describe("Target node ID"),
    },
    async ({ pathwayId, source, target }) =>
      toContent(await edgeTools.delete_edge({ pathwayId, source, target }))
  );

  // ─── Utility tools ────────────────────────────────────────────────────────

  server.tool(
    "validate_pathway",
    "Fetch a live pathway and run local structural validation on it.",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) => toContent(await utilityTools.validate_pathway({ pathwayId }))
  );

  server.tool(
    "preview_pathway",
    "Fetch a pathway and render it as a Mermaid flowchart diagram string.",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) => toContent(await utilityTools.preview_pathway({ pathwayId }))
  );

  server.tool(
    "publish_pathway",
    // Destructive: requires 'write' scope. Scope is enforced at the auth middleware
    // layer (api/mcp.ts authHandler). Per-tool scope injection is not supported
    // by @vercel/mcp-adapter v0.7.0.
    "Validate a pathway locally then publish it via the BlandAI API.",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) => toContent(await utilityTools.publish_pathway({ pathwayId }))
  );

  server.tool(
    "list_pathway_versions",
    "List version history for a pathway (requires plan support on BlandAI).",
    { pathwayId: z.string().describe("Pathway ID") },
    async ({ pathwayId }) =>
      toContent(await utilityTools.list_pathway_versions({ pathwayId }))
  );

  server.tool(
    "restore_pathway_version",
    // Destructive: requires 'write' scope. Scope is enforced at the auth middleware
    // layer (api/mcp.ts authHandler). Per-tool scope injection is not supported
    // by @vercel/mcp-adapter v0.7.0.
    "Restore a pathway to a specific version (requires plan support on BlandAI).",
    {
      pathwayId: z.string().describe("Pathway ID"),
      version: z.number().int().describe("Version number to restore"),
    },
    async ({ pathwayId, version }) =>
      toContent(await utilityTools.restore_pathway_version({ pathwayId, version }))
  );

  return { server };
}
