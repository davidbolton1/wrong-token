import { createVerifier } from "fast-jwt";

// Same as before, except now the claims have to be there.
export default ({ key, issuer, audience }) =>
  createVerifier({
    key,
    algorithms: ["RS256"],
    allowedIss: issuer,
    allowedAud: audience,
    requiredClaims: ["aud", "iss", "exp"],
  });
