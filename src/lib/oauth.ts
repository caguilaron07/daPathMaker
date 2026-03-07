import { SignJWT, jwtVerify } from "jose";

const ALG = "HS256";
const DEFAULT_EXPIRY = "1h";

function getSecret(): Uint8Array {
  const secret = process.env["MCP_SECRET"]?.trim();
  if (!secret || secret.length < 32) {
    throw new Error("MCP_SECRET must be set and at least 32 characters long.");
  }
  return new TextEncoder().encode(secret);
}

function getBaseUrl(): string {
  const url = process.env["MCP_BASE_URL"]?.trim();
  if (!url) throw new Error("MCP_BASE_URL environment variable is required.");
  return url;
}

/** Claims extracted from a verified bearer token. */
export type TokenClaims = {
  sub: string;
  scope: string;
  [key: string]: unknown;
};

/**
 * Parse an expiry string into a value accepted by `jose`'s `setExpirationTime`.
 * Supports jose-native formats ("1h", "30s", etc.) plus "Nms" for milliseconds.
 *
 * @param expiresIn - Duration string such as "1h", "30s", or "500ms".
 * @returns A `Date` (for millisecond precision) or the original string.
 */
function parseExpiry(expiresIn: string): Date | string {
  const msMatch = /^(\d+)ms$/.exec(expiresIn);
  if (msMatch) {
    return new Date(Date.now() + parseInt(msMatch[1]!, 10));
  }
  return expiresIn;
}

/**
 * Sign a JWT access token with the given claims.
 *
 * @param claims - Token payload including `sub` and `scope`.
 * @param options - Optional signing options (e.g. custom `expiresIn`).
 * @returns Signed compact JWT string.
 */
export async function signToken(
  claims: TokenClaims,
  options: { expiresIn?: string } = {}
): Promise<string> {
  const secret = getSecret();
  const issuer = getBaseUrl();
  const expiry = parseExpiry(options.expiresIn ?? DEFAULT_EXPIRY);

  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: ALG })
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime(expiry)
    .sign(secret);
}

/**
 * Verify a JWT access token. Throws if invalid or expired.
 *
 * @param token - The raw compact JWT string.
 * @returns Verified token claims.
 */
export async function verifyToken(token: string): Promise<TokenClaims> {
  const secret = getSecret();
  const issuer = getBaseUrl();

  const { payload } = await jwtVerify(token, secret, { issuer, algorithms: [ALG] });

  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const scope = typeof payload["scope"] === "string" ? payload["scope"] : "";

  return { ...payload, sub, scope } as TokenClaims;
}

/**
 * Check whether a verified token has the required scope.
 *
 * @param claims - Verified token claims from `verifyToken`.
 * @param required - The scope string to check for.
 * @returns True if the token's scope list includes `required`.
 */
export function hasScope(claims: TokenClaims, required: string): boolean {
  const scopes = claims.scope.split(" ");
  return scopes.includes(required);
}

/**
 * Assert that a token's claims include the required scope.
 * Throws an error with "insufficient_scope" if the scope is missing.
 *
 * @param claims - Verified token claims from `verifyToken`.
 * @param required - The scope string that must be present.
 */
export function requireScope(claims: TokenClaims, required: string): void {
  if (!hasScope(claims, required)) {
    throw new Error(`insufficient_scope: '${required}' scope required`);
  }
}
