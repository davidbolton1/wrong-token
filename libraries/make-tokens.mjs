// One key, one issuer, seven tokens. Every one is signed correctly and unexpired.
// The audience is the only thing that changes.
import { createSign, generateKeyPairSync } from "node:crypto";
import { writeFileSync } from "node:fs";

const iss = "https://auth.example.com";
const aud = "https://mcp.example.com/mcp";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);

function token(extra) {
  const head = encode({ alg: "RS256", typ: "JWT", kid: "k1" });
  const body = encode({ iss, sub: "sam", iat: now, exp: now + 86400, ...extra });
  return `${head}.${body}.${createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey, "base64url")}`;
}

const tokens = {
  right: token({ aud }),
  "right, in a list": token({ aud: ["https://lunch.example.com", aud] }),
  wrong: token({ aud: "https://lunch.example.com" }),
  missing: token({}),
  null: token({ aud: null }),
  "empty string": token({ aud: "" }),
  "empty list": token({ aud: [] }),
};
const pem = publicKey.export({ type: "spki", format: "pem" });
writeFileSync(new URL("tokens.json", import.meta.url), JSON.stringify({ iss, aud, pem, jwks: { keys: [jwk] }, tokens }, null, 2));
