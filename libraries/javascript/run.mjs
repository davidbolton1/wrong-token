import { readFileSync } from "node:fs";
import { createPublicKey } from "node:crypto";
import hapi from "@hapi/jwt";
import { JwtRsaVerifier } from "aws-jwt-verify";
import { expressjwt } from "express-jwt";
import { createVerifier } from "fast-jwt";
import { jwtVerify } from "jose";
import jsonwebtoken from "jsonwebtoken";
import passport from "passport-jwt";

const { iss, aud, pem, jwks, tokens } = JSON.parse(readFileSync(new URL("../tokens.json", import.meta.url)));
const algorithms = ["RS256"];
const key = createPublicKey(pem);
const viaExpress = (t) =>
  new Promise((ok, no) =>
    expressjwt({ secret: pem, algorithms, issuer: iss, audience: aud })(
      { headers: { authorization: `Bearer ${t}` }, method: "POST" }, {}, (e) => (e ? no(e) : ok())));
const viaPassport = (t) =>
  new Promise((ok, no) => {
    const s = new passport.Strategy(
      { jwtFromRequest: () => t, secretOrKey: pem, algorithms, issuer: iss, audience: aud }, (p, done) => done(null, p));
    Object.assign(s, { success: ok, fail: no, error: no }).authenticate({});
  });
const viaAws = async (t) => {
  const v = JwtRsaVerifier.create({ issuer: iss, audience: aud, jwksUri: `${iss}/jwks.json` });
  v.cacheJwks(jwks);
  return v.verifySync(t);
};

const libraries = {
  jose: (t) => jwtVerify(t, key, { algorithms, issuer: iss, audience: aud }),
  jsonwebtoken: async (t) => jsonwebtoken.verify(t, pem, { algorithms, issuer: iss, audience: aud }),
  "express-jwt": viaExpress,
  "passport-jwt": viaPassport,
  "@hapi/jwt": async (t) => hapi.token.verify(hapi.token.decode(t), { key: pem, algorithm: "RS256" }, { aud, iss, sub: false }),
  "aws-jwt-verify": viaAws,
  "fast-jwt": async (t) => createVerifier({ key: pem, algorithms, allowedIss: iss, allowedAud: aud })(t),
  "fast-jwt + requiredClaims": async (t) =>
    createVerifier({ key: pem, algorithms, allowedIss: iss, allowedAud: aud, requiredClaims: ["aud"] })(t),
};

for (const [name, check] of Object.entries(libraries)) {
  const gotIn = [];
  for (const [kind, token] of Object.entries(tokens)) await check(token).then(() => gotIn.push(kind), () => {});
  console.log(`${name.padEnd(28)}${gotIn.join(" | ")}`);
}
