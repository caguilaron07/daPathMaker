import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomBytes } from "crypto";
import { getRedis } from "../../src/lib/redis.js";

/** Vercel handler for GET /oauth/authorize */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const {
    client_id,
    redirect_uri,
    response_type,
    scope,
    state,
    code_challenge,
    code_challenge_method,
  } = req.query as Record<string, string>;

  if (!redirect_uri || !client_id || !code_challenge) {
    res.status(400).json({ error: "invalid_request", error_description: "Missing required parameter" });
    return;
  }

  if (response_type !== "code") {
    res.status(400).json({ error: "unsupported_response_type" });
    return;
  }
  if (code_challenge_method !== "S256") {
    res.status(400).json({ error: "invalid_request", error_description: "PKCE S256 required" });
    return;
  }
  if (client_id !== process.env["MCP_CLIENT_ID"]) {
    res.status(400).json({ error: "invalid_client" });
    return;
  }

  const registeredRedirectUri = process.env["MCP_REDIRECT_URI"];
  if (!registeredRedirectUri || redirect_uri !== registeredRedirectUri) {
    res.status(400).json({ error: "invalid_request", error_description: "redirect_uri not allowed" });
    return;
  }

  const code = randomBytes(32).toString("hex");
  const codeData = {
    clientId: client_id,
    redirectUri: redirect_uri ?? "",
    scope: scope ?? "read",
    codeChallenge: code_challenge ?? "",
  };

  const redis = getRedis();
  // Store code with 5-minute TTL
  await redis.set(`oauth:code:${code}`, JSON.stringify(codeData), "EX", 300);

  const callbackUrl = new URL(redirect_uri ?? "");
  callbackUrl.searchParams.set("code", code);
  if (state) callbackUrl.searchParams.set("state", state);

  res.redirect(302, callbackUrl.toString());
}
