import { createMcpHandler } from "@vercel/mcp-adapter";
import { buildServer } from "../src/server.js";
import { verifyToken } from "../src/lib/oauth.js";

/**
 * Inner MCP handler created by @vercel/mcp-adapter.
 * Registers all 20 BlandAI pathway tools onto the server provided by the adapter.
 */
const mcpHandler = createMcpHandler(
  async (server) => {
    // buildServer wires all 20 tools onto the provided server instance.
    // Cast needed: @vercel/mcp-adapter bundles its own CJS copy of the SDK,
    // producing a distinct McpServer type from the project's ESM import.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    buildServer(server as any);
  },
  {
    // ServerOptions — capabilities are wired by buildServer
  },
  {
    ...(process.env["REDIS_URL"] ? { redisUrl: process.env["REDIS_URL"] } : {}),
    // No basePath: adapter's default streamableHttpEndpoint is "/mcp", which matches our route.
    // Setting basePath: "/mcp" would derive the endpoint as "/mcp/mcp" — wrong.
  }
);

/**
 * Wrap the MCP handler with bearer-token authentication.
 * Verifies JWT tokens issued by the OAuth AS in api/oauth/.
 */
async function authHandler(req: Request): Promise<Response> {
  const authHeader = req.headers.get("authorization") ?? "";
  // RFC 9110: auth-scheme matching is case-insensitive
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return new Response(JSON.stringify({ error: "Missing bearer token" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  try {
    await verifyToken(token);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid or expired token" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  return mcpHandler(req);
}

export const GET = authHandler;
export const POST = authHandler;
export const DELETE = authHandler;
