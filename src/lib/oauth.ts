// src/lib/oauth.ts — stub for Task 4, will be replaced in Task 6

/** Claims extracted from a verified bearer token. */
export type TokenClaims = {
  sub: string;
  scope: string;
  [key: string]: unknown;
};

/**
 * Verify a bearer token and return its claims.
 * Stub implementation — replaced in Task 6 with real JWT verification.
 *
 * @param _token - The raw bearer token string.
 * @returns Resolved token claims.
 */
export async function verifyToken(_token: string): Promise<TokenClaims> {
  throw new Error("OAuth not yet configured");
}
