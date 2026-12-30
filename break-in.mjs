// Shows up at the payroll server with three tokens. All three are signed by the
// real login server for the same real person. Only one was meant for payroll.
import { pathToFileURL } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { startLogin } from "./login.mjs";
import { startPayroll } from "./server.mjs";

const TITLES = {
  1: "Step 1: check the signature",
  2: "Step 2: check the audience too",
  3: "Step 3: make the audience required",
};

export const tokensFrom = (login, payrollUrl) => ({
  "payroll token": login.tokenFor(payrollUrl.href),
  "lunch menu app token": login.tokenFor("https://lunch.example.com"),
  "token with no audience": login.tokenFor(),
});

// Uses the official MCP client so this is the same path a real one takes.
export async function askForSalary(url, token) {
  const client = new Client({ name: "break-in", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  });
  try {
    await client.connect(transport);
    const result = await client.callTool({ name: "get_salary", arguments: {} });
    return { gotIn: true, answer: result.content[0].text };
  } catch (error) {
    return { gotIn: false, answer: await reasonFor(url, token), error };
  } finally {
    await client.close();
  }
}

async function reasonFor(url, token) {
  const res = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  return `${res.status} ${body.error_description ?? ""}`.trim();
}

async function run(steps) {
  const login = await startLogin();
  for (const check of steps) {
    const payroll = await startPayroll({ ...login, port: 3000, check });
    console.log(`\n${TITLES[check]}`);
    for (const [name, token] of Object.entries(tokensFrom(login, payroll.url))) {
      const { gotIn, answer } = await askForSalary(payroll.url, token);
      console.log(`  ${name.padEnd(24)}${(gotIn ? "GOT IN" : "stopped").padEnd(9)}${answer}`);
    }
    payroll.stop();
  }
  login.stop();
  console.log();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const steps = process.argv.slice(2).map(Number);
  await run(steps.length ? steps : [1, 2, 3]);
}
