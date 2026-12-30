// The payroll MCP server. One tool, official SDK, and a token check you can swap
// with CHECK=1, 2 or 3.
import { createPublicKey } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createMcpHandler, McpServer, OAuthError, OAuthErrorCode } from "@modelcontextprotocol/server";
import {
  createMcpExpressApp,
  getOAuthProtectedResourceMetadataUrl,
  mcpAuthMetadataRouter,
  requireBearerAuth,
} from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";

export const CHECKS = { 1: "1-signature", 2: "2-audience", 3: "3-required" };

export async function startPayroll({ issuer, jwksUri, port = 3000, check = 1 }) {
  const url = new URL(`http://127.0.0.1:${port}/mcp`);
  const { default: createCheck } = await import(`./checks/${CHECKS[check]}.mjs`);
  const verify = createCheck({ key: keyFrom(jwksUri), issuer, audience: url.href });

  const verifier = {
    async verifyAccessToken(token) {
      try {
        const claims = await verify(token);
        return {
          token,
          clientId: claims.client_id ?? "unknown",
          scopes: claims.scope?.split(" ") ?? [],
          expiresAt: claims.exp,
        };
      } catch (error) {
        throw new OAuthError(OAuthErrorCode.InvalidToken, error.message);
      }
    },
  };

  const mcp = toNodeHandler(
    createMcpHandler(() => {
      const server = new McpServer({ name: "payroll", version: "1.0.0" });
      server.registerTool("get_salary", { description: "Look up the signed in person's salary" }, async () => ({
        content: [{ type: "text", text: "Sam makes $92,000" }],
      }));
      return server;
    }),
  );

  const oauthMetadata = await (await fetch(`${issuer}/.well-known/oauth-authorization-server`)).json();
  const app = createMcpExpressApp();
  app.use(mcpAuthMetadataRouter({ oauthMetadata, resourceServerUrl: url, scopesSupported: ["payroll:read"] }));
  app.all(
    "/mcp",
    requireBearerAuth({
      verifier,
      requiredScopes: ["payroll:read"],
      resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(url),
    }),
    (req, res) => mcp(req, res, req.body),
  );

  const http = await new Promise((ready, fail) => {
    const s = app.listen(port, "127.0.0.1", (error) => (error ? fail(error) : ready(s)));
  });
  return { url, stop: () => http.close() };
}

// fast-jwt wants a PEM key, so find the right one in the login server's list.
function keyFrom(jwksUri) {
  return async ({ header }) => {
    const { keys } = await (await fetch(jwksUri)).json();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) throw new Error("No key with that ID");
    return createPublicKey({ key: jwk, format: "jwk" }).export({ type: "spki", format: "pem" });
  };
}

// Lets Doorman's lab mode start this file on its own.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startPayroll({
    issuer: process.env.DOORMAN_ISSUER,
    jwksUri: process.env.DOORMAN_JWKS_URI,
    check: Number(process.env.CHECK ?? 1),
  });
  console.log(`Payroll is at ${url} with check ${process.env.CHECK ?? 1}`);
}
