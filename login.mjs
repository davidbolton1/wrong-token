// The company login server. Every app at work trusts it, which is the point of
// having one and also how we get into trouble.
import { generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import { createSigner } from "fast-jwt";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "work-login", alg: "RS256", use: "sig" };

export async function startLogin(port = 0) {
  const http = createServer((req, res) => {
    const pages = {
      "/.well-known/oauth-authorization-server": metadata(),
      "/jwks.json": { keys: [jwk] },
    };
    const page = pages[req.url];
    res.writeHead(page ? 200 : 404, { "content-type": "application/json" });
    res.end(JSON.stringify(page ?? { error: "not_found" }));
  });
  await new Promise((ready) => http.listen(port, "127.0.0.1", ready));
  const issuer = `http://127.0.0.1:${http.address().port}`;

  function metadata() {
    return {
      issuer,
      jwks_uri: `${issuer}/jwks.json`,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      response_types_supported: ["code"],
      code_challenge_methods_supported: ["S256"],
    };
  }

  // A real login server would make Sam sign in first. The token you'd end up
  // with looks the same.
  const sign = createSigner({ key: privateKey, algorithm: "RS256", kid: "work-login", expiresIn: "10m" });
  const tokenFor = (audience) =>
    sign({ iss: issuer, sub: "sam", scope: "payroll:read", ...(audience && { aud: audience }) });

  return { issuer, jwksUri: `${issuer}/jwks.json`, tokenFor, stop: () => http.close() };
}
