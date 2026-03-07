/**
 * Generate a bearer token for a team member to use with Claude Code.
 *
 * Usage:
 *   MCP_SECRET="..." MCP_BASE_URL="https://da-path-maker.vercel.app" \
 *     node scripts/gen-token.mjs <member-name> [expiry]
 *
 * Examples:
 *   node scripts/gen-token.mjs alice 30d
 *   node scripts/gen-token.mjs bob 90d
 *   node scripts/gen-token.mjs ci-bot 365d
 */

import { SignJWT } from "jose";

const sub = process.argv[2];
const expiresIn = process.argv[3] ?? "30d";

if (!sub) {
  console.error("Usage: node scripts/gen-token.mjs <member-name> [expiry]");
  console.error("  expiry examples: 30d, 90d, 365d  (default: 30d)");
  process.exit(1);
}

const secret = process.env["MCP_SECRET"];
const issuer = process.env["MCP_BASE_URL"];

if (!secret || secret.length < 32) {
  console.error("Error: MCP_SECRET must be set and at least 32 characters.");
  process.exit(1);
}
if (!issuer) {
  console.error("Error: MCP_BASE_URL must be set.");
  process.exit(1);
}

const key = new TextEncoder().encode(secret);
const token = await new SignJWT({ sub, scope: "read write" })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuer(issuer)
  .setIssuedAt()
  .setExpirationTime(expiresIn)
  .sign(key);

console.log("\n=== Claude Code MCP Token ===");
console.log(`Member : ${sub}`);
console.log(`Expires: ${expiresIn} from now`);
console.log(`\nToken:\n${token}`);
console.log("\n=== Claude Code setup command ===");
console.log(
  `claude mcp add --transport http daPathMaker https://da-path-maker.vercel.app/mcp --header "Authorization: Bearer ${token}"`
);
console.log("");
