import type { VercelRequest, VercelResponse } from "@vercel/node";

/** MCP Resource Server metadata (draft-ietf-oauth-resource-metadata) */
export default function handler(_req: VercelRequest, res: VercelResponse): void {
  const baseUrl = process.env["MCP_BASE_URL"] ?? "";

  res.setHeader("Content-Type", "application/json");
  res.status(200).json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [`${baseUrl}`],
    scopes_supported: ["read", "write"],
    bearer_methods_supported: ["header"],
  });
}
