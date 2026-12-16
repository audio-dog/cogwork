// PROTOTYPE, not for a pull request. A very small MCP server on streamable
// HTTP (plain Node.js, no session, one JSON response for each POST). The tool
// bridge of `@tanstack/ai-sandbox` sends no MCP tool annotations
// (`tool-bridge.ts`, `listTools`: `name`, `description`, `inputSchema`
// only), so case E serves its Tools from here. The driver gives the URL to
// Codex as a second `mcp_servers` entry.
import { createServer } from "node:http";

/**
 * `tools`: `{ name, description, annotations, run(args) }`. Returns the URL,
 * the calls that the server got, and `close`.
 */
export async function startAnnotatedMcpServer({ name, tools }) {
  const calls = [];
  const requests = [];
  const answer = (message) => {
    const { id, method, params } = message;
    requests.push(method);
    if (id === undefined || id === null) return undefined;
    const result = (value) => ({ jsonrpc: "2.0", id, result: value });
    if (method === "initialize") {
      return result({
        protocolVersion: params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name, version: "0.0.0" },
      });
    }
    if (method === "ping") return result({});
    if (method === "tools/list") {
      return result({
        tools: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema ?? { type: "object", properties: {} },
          ...(tool.annotations ? { annotations: tool.annotations } : {}),
        })),
      });
    }
    if (method === "tools/call") {
      const tool = tools.find((candidate) => candidate.name === params?.name);
      if (!tool) {
        return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown tool: ${params?.name}` } };
      }
      calls.push({ at: Date.now(), tool: tool.name, args: params.arguments ?? {} });
      return result({
        content: [{ type: "text", text: JSON.stringify(tool.run(params.arguments ?? {})) }],
      });
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
  };
  const server = createServer((request, response) => {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST" }).end();
      return;
    }
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch {
        response.writeHead(400).end("invalid JSON");
        return;
      }
      const messages = Array.isArray(parsed) ? parsed : [parsed];
      const answers = messages.map(answer).filter((value) => value !== undefined);
      if (answers.length === 0) {
        response.writeHead(202).end();
        return;
      }
      response
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(Array.isArray(parsed) ? answers : answers[0]));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    name,
    url: `http://127.0.0.1:${server.address().port}/mcp`,
    calls,
    requests,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
