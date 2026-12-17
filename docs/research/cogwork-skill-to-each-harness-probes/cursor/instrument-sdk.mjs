import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const sdkDir = resolve(process.argv[2] ?? "");
const hook = "(globalThis.__cogworkProbe??={})";

const edits = [
  {
    name: "context",
    pattern:
      /([a-z])=(\(0,\w+\.\w+\)\(\)\.with\(\w+\.\w+,\w+\(\)\.backend\)),([a-z]=\w+\([a-z]\.settingSources\),)/g,
    replace: (_match, name, context, rest) => `${name}=${hook}.ctx=${context},${rest}`,
  },
  {
    name: "request context executor",
    pattern: /this\.onRequestContext=[a-z]\.onRequestContext,/g,
    replace: (match) => `${match}${hook}.requestContextExecutor=this,`,
  },
  {
    name: "MCP lease",
    pattern: /(class \w+\{constructor\(e\)\{this\.mcpLease=e)\}/g,
    replace: (_match, head) => `${head};${hook}.mcpLease=e}`,
  },
];

const hasEachAnchorOnce = (source) => edits.every((edit) => (source.match(edit.pattern) ?? []).length === 1);

const chunkDir = join(sdkDir, "dist", "esm");
const chunk = readdirSync(chunkDir)
  .filter((name) => name.endsWith(".js"))
  .map((name) => join(chunkDir, name))
  .find((file) => hasEachAnchorOnce(readFileSync(file, "utf8")));
if (!chunk)
  throw new Error(`No chunk in ${chunkDir} has each anchor one time. Is the SDK already instrumented?`);

writeFileSync(
  chunk,
  edits.reduce((text, edit) => text.replace(edit.pattern, edit.replace), readFileSync(chunk, "utf8")),
);
const { version } = JSON.parse(readFileSync(join(sdkDir, "package.json"), "utf8"));
process.stdout.write(`Instrumented @cursor/sdk ${version}: ${chunk}\n`);
