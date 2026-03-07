import type { VercelRequest, VercelResponse } from "@vercel/node";

/** OAuth 2.1 Authorization Server metadata (RFC 8414) */
export default function handler(_req: VercelRequest, res: VercelResponse): void {
  const baseUrl = process.env["MCP_BASE_URL"] ?? "";

  res.setHeader("Content-Type", "application/json");
  res.status(200).json({
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/oauth/token`,
    token_endpoint_auth_methods_supported: ["client_secret_post"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    response_types_supported: ["code"],
    scopes_supported: ["read", "write"],
    code_challenge_methods_supported: ["S256"],
  });
}
