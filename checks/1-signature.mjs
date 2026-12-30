import { createVerifier } from "fast-jwt";

// Is it signed by our login server, and is it still good?
export default ({ key, issuer }) =>
  createVerifier({
    key,
    algorithms: ["RS256"],
    allowedIss: issuer,
  });
