# wrong-token

An MCP server that lets in a token meant for a different app, the usual fix and the token that still gets past it.

![Three tokens against three versions of the check. The signature check lets in all three. Adding the audience stops the lunch app token but the one with no audience still gets in. Requiring the audience stops both.](results.png)

## Try it

You need Node 20 or newer. Everything runs on your machine and there's nothing to sign up for.

```bash
npm install
npm start
```

That starts a small login server and a payroll MCP server, then shows up with three tokens. All three are signed by the real login server for the same person. Only one was meant for payroll.

Run one step at a time with `npm run step1`, `step2` or `step3`. The three checks are in [checks](checks) and each one adds a single setting to the one before it.

| File | What it is |
|---|---|
| [login.mjs](login.mjs) | The login server every app at work trusts |
| [server.mjs](server.mjs) | The payroll MCP server, built on the official TypeScript SDK |
| [break-in.mjs](break-in.mjs) | The three tokens, sent through the official MCP client |

This is a demo. The login server hands a token to anyone who asks so please don't put it on the internet.

## Which libraries let it in

I gave sixteen JWT libraries the right audience to check for and then a signed token with no `aud`. Five let it in:

| Library | Version | How to make it required |
|---|---|---|
| fast-jwt (Node) | 6.3.8 | `requiredClaims: ["aud"]` |
| python-jose | 3.5.0 | `options={"require_aud": True}` |
| Authlib (Python) | 1.10.0 | `"aud": {"essential": True, "value": ...}` |
| joserfc (Python) | 1.8.0 | `aud={"essential": True, "value": ...}` |
| jsonwebtoken (Rust) | 12.0.0 | `set_required_spec_claims(&["exp", "iss", "aud"])` |

Eleven turned it away: jose 6.3.1, jsonwebtoken 9.0.3, express-jwt 8.5.1, passport-jwt 4.0.1, @hapi/jwt 3.2.5 and aws-jwt-verify 5.2.1 in Node, PyJWT 2.15.1 and jwcrypto 1.6.4 in Python, golang-jwt 5.4.0 and go-jose 4.1.9 in Go and ruby-jwt 3.6.0. express-jwt and passport-jwt both use jsonwebtoken underneath.

None of this is a bug. [RFC 7519](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.3) says `aud` is optional so these five check it when it's there. I tested in December 2026 and haven't tried Java, .NET or PHP.

To run it yourself:

```bash
node libraries/make-tokens.mjs
(cd libraries/javascript && npm install && node run.mjs)
(cd libraries/python && pip install -r requirements.txt && python run.py)
(cd libraries/go && go mod tidy && go run .)
(cd libraries/rust && cargo run)
(cd libraries/ruby && gem install jwt && ruby run.rb)
```

Each line lists the tokens that got in. You want to see `right` and `right, in a list` and nothing else.

## Check your own server

[Doorman](https://github.com/davidbolton1/doorman) sends this token and a lot of other bad ones. Here it is against step 2:

```bash
CHECK=2 npx mcp-doorcheck lab http://127.0.0.1:3000/mcp -- node server.mjs
```

That gets an F. Change it to `CHECK=3` and it gets an A.
