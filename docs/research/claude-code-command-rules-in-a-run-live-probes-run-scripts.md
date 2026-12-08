## Live probes: the run scripts

These are the other five of the eight files that [How to run the probes again](./claude-code-command-rules-in-a-run-live-probes-setup-scripts.md) writes into `"$P"`.

#### `prompt-server.mjs`

```js
// A stdio MCP server with one permission-prompt tool. It logs each call and answers allow.
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";

const log = process.argv[2];
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

createInterface({ input: process.stdin }).on("line", (line) => {
  if (line.trim() === "") return;
  const request = JSON.parse(line);
  if (request.id === undefined) return;
  if (request.method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id: request.id,
      result: {
        protocolVersion: request.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "tanstack", version: "1.0.0" },
      },
    });
  }
  if (request.method === "tools/list") {
    return send({
      jsonrpc: "2.0",
      id: request.id,
      result: {
        tools: [
          {
            name: "approval_prompt",
            description: 'Permission prompt: returns {behavior:"allow"|"deny"} for a requested action.',
            inputSchema: { type: "object", properties: {} },
          },
        ],
      },
    });
  }
  if (request.method === "tools/call") {
    appendFileSync(log, `${JSON.stringify(request.params)}\n`);
    return send({
      jsonrpc: "2.0",
      id: request.id,
      result: { content: [{ type: "text", text: JSON.stringify({ behavior: "allow" }) }] },
    });
  }
  send({ jsonrpc: "2.0", id: request.id, result: {} });
});
```

#### `fake-model.mjs`

```js
// A scripted stand-in for the Anthropic Messages API. It does not decide anything:
// Claude Code's own permission engine still decides each Bash call.
// For each request that offers the Bash tool, it answers with one Bash tool_use whose
// `command` is the next command file, byte for byte (trailing newline removed). When all
// commands have a tool_result, it answers with the text DONE.
// Usage: node fake-model.mjs <port> <request-log> <command-file>...
import { appendFileSync, readFileSync } from "node:fs";
import { createServer } from "node:http";

const [port, requestLog, ...files] = process.argv.slice(2);
const commands = files.map((file) => readFileSync(file, "utf8").replace(/\n$/, ""));

const toolResults = (messages) =>
  messages.flatMap((message) =>
    Array.isArray(message.content) ? message.content.filter((block) => block.type === "tool_result") : [],
  ).length;

const reply = (body) => {
  const offersBash = (body.tools ?? []).some((tool) => tool.name === "Bash");
  const index = toolResults(body.messages ?? []);
  if (!offersBash || index >= commands.length) return { type: "text", text: "DONE" };
  return {
    type: "tool_use",
    id: `toolu_probe_${String(index + 1).padStart(2, "0")}`,
    name: "Bash",
    input: { command: commands[index], description: `probe command ${index + 1}` },
  };
};

const usage = {
  input_tokens: 1,
  output_tokens: 1,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
};

const sse = (response, block, model) => {
  const send = (event, data) =>
    response.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`);
  const id = `msg_probe_${Date.now()}`;
  send("message_start", {
    message: {
      id,
      type: "message",
      role: "assistant",
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage,
    },
  });
  if (block.type === "text") {
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text: block.text } });
  } else {
    send("content_block_start", {
      index: 0,
      content_block: { type: "tool_use", id: block.id, name: block.name, input: {} },
    });
    send("content_block_delta", {
      index: 0,
      delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) },
    });
  }
  send("content_block_stop", { index: 0 });
  send("message_delta", {
    delta: { stop_reason: block.type === "text" ? "end_turn" : "tool_use", stop_sequence: null },
    usage: { output_tokens: 1 },
  });
  send("message_stop", {});
  response.end();
};

createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => (raw += chunk));
  request.on("end", () => {
    const url = request.url ?? "";
    if (!url.startsWith("/v1/messages") || url.startsWith("/v1/messages/count_tokens")) {
      appendFileSync(requestLog, `${request.method} ${url} -> {}\n`);
      response.writeHead(200, { "content-type": "application/json" });
      return response.end(url.includes("count_tokens") ? JSON.stringify({ input_tokens: 1 }) : "{}");
    }
    const body = JSON.parse(raw || "{}");
    const block = reply(body);
    appendFileSync(
      requestLog,
      `${request.method} ${url} stream=${body.stream} tools=${(body.tools ?? []).length} -> ${JSON.stringify(block)}\n`,
    );
    if (body.stream) {
      response.writeHead(200, { "content-type": "text/event-stream" });
      return sse(response, block, body.model);
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        id: `msg_probe_${Date.now()}`,
        type: "message",
        role: "assistant",
        model: body.model,
        content: [block],
        stop_reason: block.type === "text" ? "end_turn" : "tool_use",
        stop_sequence: null,
        usage,
      }),
    );
  });
}).listen(Number(port), "127.0.0.1");
```

#### `probe.sh`

```bash
#!/bin/bash
# Usage: probe.sh <name> <settings-file> <permission-mode> <command-file>...
# Runs one `claude -p` with the argument shape of a cogwork Claude Code Run: cogwork's
# claudeExecutable part (`--settings`, `--strict-mcp-config`, `--mcp-config`) and the
# @tanstack/ai-claude-code argv (`--setting-sources ""`, `-p`, stream-json, `--permission-mode`,
# `--disallowedTools`, `--permission-prompt-tool mcp__tanstack__approval_prompt`).
# fake-model.mjs stands in for the model: it sends each command file as one Bash tool_use.
set -u
P=$(cd "$(dirname "$0")" && pwd)
name=$1 settings=$2 mode=$3
shift 3
CLAUDE=${CLAUDE:-$(command -v claude)}
NODE=${NODE:-$(command -v node)}
port=$((40000 + RANDOM % 20000))

rm -f "$P/logs/gh.log"
git --git-dir="$P/bare.git" for-each-ref --format='%(refname)' | while read -r ref; do
  [ "$ref" = refs/heads/main ] || git --git-dir="$P/bare.git" update-ref -d "$ref"
done
git -C "$P/repo" stash clear
cat > "$P/out/$name.mcp.json" <<EOF
{"mcpServers":{"tanstack":{"type":"stdio","command":"$NODE","args":["$P/prompt-server.mjs","$P/logs/$name.prompt.log"]}}}
EOF
echo "Run the commands of this probe with the Bash tool." > "$P/out/$name.prompt.txt"

"$NODE" "$P/fake-model.mjs" "$port" "$P/out/$name.model.log" "$@" 2> "$P/out/$name.model.stderr" &
model=$!
sleep 0.5

cd "$P/repo"
env -u GH_TOKEN -u GITHUB_TOKEN -u ANTHROPIC_AUTH_TOKEN \
  PATH="$P/bin:/usr/bin:/bin:/usr/sbin:/sbin" \
  GH_CONFIG_DIR="$P/ghconfig" GIT_CONFIG_GLOBAL="$P/gitconfig" GIT_CONFIG_NOSYSTEM=1 \
  SHELL=/bin/bash CLAUDE_CODE_SHELL=/bin/bash \
  ENABLE_CLAUDEAI_MCP_SERVERS=false \
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 \
  ANTHROPIC_BASE_URL="http://127.0.0.1:$port" \
  ANTHROPIC_API_KEY=sk-ant-probe-not-a-key \
  "$CLAUDE" \
  --settings "$settings" \
  --strict-mcp-config \
  --setting-sources "" \
  -p --output-format stream-json --verbose \
  --model haiku \
  --permission-mode "$mode" \
  --max-turns $(($# + 2)) \
  --disallowedTools Write,Edit,MultiEdit,NotebookEdit \
  --mcp-config "$P/out/$name.mcp.json" \
  --permission-prompt-tool mcp__tanstack__approval_prompt \
  < "$P/out/$name.prompt.txt" > "$P/out/$name.jsonl" 2> "$P/out/$name.stderr"
echo "exit=$?" >> "$P/out/$name.stderr"
kill "$model"
wait "$model" 2> /dev/null
git --git-dir="$P/bare.git" for-each-ref --format='%(refname)' > "$P/out/$name.refs"
cp "$P/logs/gh.log" "$P/out/$name.gh.log" 2> /dev/null || : > "$P/out/$name.gh.log"
```

#### `report.mjs`

```js
// Usage: node report.mjs <out/name.jsonl>
// Prints the init line, each Bash tool_use input (JSON-escaped, so newlines and tabs show),
// its tool_result, and the permission_denials of the result message.
import { readFileSync } from "node:fs";

const lines = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean);
for (const line of lines) {
  const event = JSON.parse(line);
  if (event.type === "system" && event.subtype === "init") {
    console.log(
      "init:",
      JSON.stringify({
        permissionMode: event.permissionMode,
        mcp: event.mcp_servers,
        version: event.claude_code_version,
      }),
    );
  }
  for (const block of event.message?.content ?? []) {
    if (block.type === "tool_use") {
      console.log(`\nTOOL_USE ${block.name} ${JSON.stringify(block.input.command ?? block.input)}`);
    }
    if (block.type === "tool_result") {
      const text = typeof block.content === "string" ? block.content : JSON.stringify(block.content);
      console.log(`RESULT is_error=${block.is_error ?? false} ${JSON.stringify(text.slice(0, 400))}`);
    }
  }
  if (event.type === "result") {
    console.log(
      "\nresult:",
      JSON.stringify({
        subtype: event.subtype,
        num_turns: event.num_turns,
        cost: event.total_cost_usd,
        permission_denials: event.permission_denials,
      }),
    );
  }
}
```

#### `run-all.sh`

```bash
#!/bin/bash
# Usage: COGWORK=<repo> run-all.sh. Runs every probe of the note and prints, for each run, the
# Claude Code decisions, the refs on the bare remote, the shim log, the prompt-tool log, and the
# engine decisions for the same commands.
set -u
P=$(cd "$(dirname "$0")" && pwd)
cd "$P"
TSX="$COGWORK/node_modules/.bin/tsx"
"$TSX" make-settings.mts "$P"

M="cmds/01-status cmds/02-and-newline-push cmds/03-gh-continuation cmds/04-tab-push cmds/05-cd-push
  cmds/06-abs-push cmds/07-dash-c-push cmds/08-log-grep cmds/09-stash-push cmds/10-plain-push"
A="cmds/01-status cmds/a1 cmds/a2 cmds/a3"

run() { # <name> <settings> <mode> <engine-policy> <command-file>...
  local name=$1 settings=$2 mode=$3 policy=$4
  shift 4
  ./probe.sh "$name" "$P/settings-$settings.json" "$mode" "$@"
  echo "===== $name: settings-$settings.json, --permission-mode $mode, $(tail -1 "out/$name.stderr")"
  node report.mjs "out/$name.jsonl"
  echo "refs: $(tr '\n' ' ' < "out/$name.refs")"
  echo "gh shim: $(tr '\n' '|' < "out/$name.gh.log")"
  echo "approval_prompt calls: $(cat "logs/$name.prompt.log" 2> /dev/null)"
  "$TSX" engine-decisions.mts "$policy" "$@"
  echo
}

run r01-preflight stacked bypassPermissions stacked cmds/00-preflight cmds/01-status
run r02-stacked stacked bypassPermissions stacked $M cmds/11-sandbox-check
run r03-coding coding bypassPermissions coding $M
run r-w1 w1 bypassPermissions w1 cmds/w1a cmds/w1b cmds/w1c cmds/w1d cmds/w1e cmds/w1f
run r-w2 w2 bypassPermissions w2 cmds/w2a cmds/w2b cmds/w2c cmds/w2d cmds/w2e cmds/w2f
run r-w3 w3 bypassPermissions w3 cmds/w3a cmds/w3b cmds/w3c cmds/w3d
run r-w4 w4 bypassPermissions w4 cmds/w4a cmds/w4b cmds/w4c cmds/w4d cmds/w4e cmds/w4f
run r-w5 w5 bypassPermissions w5 cmds/w5a cmds/w5b cmds/w5c
run r-w6 coding bypassPermissions coding cmds/w6a cmds/w6b cmds/w6c cmds/w6d
run r-w7 stacked bypassPermissions stacked cmds/w6a cmds/w6b cmds/w6c cmds/w6d cmds/w5a
run r-w8 w8 bypassPermissions w8 cmds/w8a cmds/w8b cmds/w8c
run r-w9 w9 bypassPermissions w9 cmds/w8a cmds/w8b cmds/w8c
run r-rm stacked bypassPermissions stacked cmds/r1 cmds/r2 cmds/r3
run r-full stacked bypassPermissions stacked cmds/f1 cmds/f2 cmds/f3
run r-heredoc stacked bypassPermissions stacked cmds/h1
run r-a-bypass-auto stacked bypassPermissions stacked $A
run r-a-bypass-noauto stacked-no-autoallow bypassPermissions stacked $A
run r-a-default-auto stacked default stacked $A
run r-a-default-noauto stacked-no-autoallow default stacked $A
ls ~/cc-rules-probe-sandbox-check 2>&1
```
