import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHash, timingSafeEqual } from "crypto";
import { getRedis } from "../../src/lib/redis.js";
import { signToken } from "../../src/lib/oauth.js";

type AuthCodeData = {
  clientId: string;
  redirectUri: string;
  scope: string;
  codeChallenge: string;
};

type ExchangeParams = {
  code: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

type TokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  scope: string;
};

/** Verify PKCE S256 code challenge against the original verifier. */
function verifyPkce(verifier: string, challenge: string): boolean {
  const computed = createHash("sha256").update(verifier).digest("base64url");
  return computed === challenge;
}

/**
 * Exchange an authorization code for an access token.
 * Exported for unit testing.
 *
 * @param params - Exchange parameters including code, PKCE verifier, and client credentials.
 * @returns Token response with access_token, token_type, expires_in, and scope.
 * @throws Error with OAuth error code string on any validation failure.
 */
export async function exchangeCode(params: ExchangeParams): Promise<TokenResponse> {
  const expectedClientId = process.env["MCP_CLIENT_ID"] ?? "";
  const expectedSecret = process.env["MCP_CLIENT_SECRET"] ?? "";

  let idMatch = false;
  let secretMatch = false;
  try {
    idMatch = timingSafeEqual(Buffer.from(params.clientId), Buffer.from(expectedClientId));
    secretMatch = timingSafeEqual(Buffer.from(params.clientSecret), Buffer.from(expectedSecret));
  } catch {
    // timingSafeEqual throws when buffer lengths differ — treat as mismatch
  }
  if (!idMatch || !secretMatch) {
    throw new Error("invalid_client");
  }

  const redis = getRedis();
  const raw = await redis.get(`oauth:code:${params.code}`);
  if (!raw) throw new Error("invalid_grant: code not found or expired");

  const codeData = JSON.parse(raw) as AuthCodeData;

  if (codeData.clientId !== params.clientId) {
    throw new Error("invalid_grant: client mismatch");
  }
  if (codeData.redirectUri !== params.redirectUri) {
    throw new Error("invalid_grant: redirect_uri mismatch");
  }
  if (!verifyPkce(params.codeVerifier, codeData.codeChallenge)) {
    throw new Error("invalid_grant: PKCE verification failed");
  }

  // Consume the code (one-time use)
  await redis.del(`oauth:code:${params.code}`);

  const accessToken = await signToken({
    sub: params.clientId,
    scope: codeData.scope,
  });

  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 3600,
    scope: codeData.scope,
  };
}

/** Vercel handler for POST /oauth/token */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }

  const { code, code_verifier, client_id, client_secret, redirect_uri, grant_type } =
    req.body as Record<string, string>;

  if (grant_type !== "authorization_code") {
    res.status(400).json({ error: "unsupported_grant_type" });
    return;
  }

  try {
    const tokenResponse = await exchangeCode({
      code: code ?? "",
      codeVerifier: code_verifier ?? "",
      clientId: client_id ?? "",
      clientSecret: client_secret ?? "",
      redirectUri: redirect_uri ?? "",
    });
    res.status(200).json(tokenResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : "server_error";
    const errorCode = message.split(":")[0]?.trim() ?? "server_error";
    res.status(400).json({ error: errorCode });
  }
}
