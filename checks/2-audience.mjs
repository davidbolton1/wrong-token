import { createVerifier } from "fast-jwt";

// Same as before, plus the line every guide tells you to add.
export default ({ key, issuer, audience }) =>
  createVerifier({
    key,
    algorithms: ["RS256"],
    allowedIss: issuer,
    allowedAud: audience,
  });
