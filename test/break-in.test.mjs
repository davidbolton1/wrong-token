import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { requireBearerAuth } from "@modelcontextprotocol/server";
import { askForSalary, tokensFrom } from "../break-in.mjs";
import { startLogin } from "../login.mjs";
import { startPayroll } from "../server.mjs";

let login;
before(async () => { login = await startLogin(); });
after(() => login.stop());

// What each version of the check does with the payroll, lunch and no audience tokens.
const expected = { 1: [true, true, true], 2: [true, false, true], 3: [true, false, false] };

for (const [check, wanted] of Object.entries(expected)) {
  test(`check ${check} lets in ${wanted.filter(Boolean).length} of 3 tokens`, async (t) => {
    const payroll = await startPayroll({ ...login, port: 3100 + Number(check), check });
    t.after(() => payroll.stop());
    const tokens = Object.entries(tokensFrom(login, payroll.url));
    for (const [i, [name, token]] of tokens.entries()) {
      const { gotIn, answer } = await askForSalary(payroll.url, token);
      assert.equal(gotIn, wanted[i], name);
      if (!gotIn) assert.match(answer, /^401 /, name);
    }
  });
}

// The SDK's own option is a second lock. It says no when the resource is missing.
test("expectedResource turns away a token with no resource", async () => {
  const expectedResource = new URL("https://mcp.example.com/mcp");
  const guard = (resource) =>
    requireBearerAuth({
      expectedResource,
      verifier: {
        verifyAccessToken: async (token) => ({
          token, clientId: "test", scopes: [], expiresAt: Date.now() / 1000 + 60, resource,
        }),
      },
    })(new Request(expectedResource, { headers: { authorization: "Bearer x" } }));

  assert.equal((await guard(expectedResource)).token, "x");
  assert.equal((await guard(new URL("https://lunch.example.com"))).status, 401);
  assert.equal((await guard(undefined)).status, 401);
});
