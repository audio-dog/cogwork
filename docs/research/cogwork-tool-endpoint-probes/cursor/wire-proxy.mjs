// PROTOTYPE, not for a pull request. A recording HTTP proxy between the SDK and the endpoint. The
// Tool host records a Tool call only, so this proxy shows each other request of the SDK: the
// `initialize` requests (the MCP sessions), the `tools/list` requests, a request that gets the
// HTTP status 401, and a request that the client closes.
//
// A case uses it only when it needs these facts. Then the entry has the address of the proxy. The
// proxy sends each request to the endpoint with no change, and it logs no header value.
//
// One option is a stand-in for a change to the endpoint. With it the proxy DOES change a message:
// `progressEverySeconds`: the answer to a `tools/call` request is an event stream, and the proxy
// sends `notifications/progress` while the Tool runs.
import { createServer, request as httpRequest } from "node:http";

const jsonOf = (buffer) => {
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    return undefined;
  }
};

/** The JSON-RPC message of a response body: plain JSON, or the last `data:` line of an event stream. */
const responseMessageOf = (buffer, contentType) => {
  if (!String(contentType ?? "").includes("text/event-stream")) return jsonOf(buffer);
  const data = buffer
    .toString("utf8")
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim());
  return data.length === 0 ? undefined : jsonOf(Buffer.from(data[data.length - 1]));
};

/**
 * @param {{ target: string, log: (...parts: unknown[]) => void, progressEverySeconds?: number }} options
 * @returns {Promise<{ origin: string, requests: Array<Record<string, unknown>>, close: () => Promise<void> }>}
 */
export async function startWireProxy({ target, log, progressEverySeconds }) {
  const upstream = new URL(target);
  const requests = [];
  const server = createServer(async (request, response) => {
    const startedAt = Date.now();
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const rpc = jsonOf(body);
    const entry = {
      n: requests.length + 1,
      http: `${request.method} ${request.url}`,
      rpc: Array.isArray(rpc) ? rpc.map((message) => message.method) : rpc?.method,
      hasAuthorization: request.headers.authorization !== undefined,
      session: request.headers["mcp-session-id"]?.slice(0, 8),
      protocolHeader: request.headers["mcp-protocol-version"],
      userAgent: request.headers["user-agent"],
    };
    if (rpc?.method === "initialize") {
      entry.asksProtocol = rpc.params?.protocolVersion;
      entry.clientInfo = rpc.params?.clientInfo;
      entry.capabilities = rpc.params?.capabilities;
    }
    if (rpc?.method === "tools/call") {
      entry.tool = rpc.params?.name;
      entry.meta = rpc.params?._meta;
    }
    if (rpc?.method === "notifications/cancelled") entry.cancelled = rpc.params;
    requests.push(entry);
    let finished = false;
    const done = (facts) => {
      if (finished) return;
      finished = true;
      Object.assign(entry, facts, { ms: Date.now() - startedAt });
      log("WIRE", entry);
    };
    const progressToken = rpc?.method === "tools/call" ? rpc.params?._meta?.progressToken : undefined;
    const streams = progressEverySeconds !== undefined && progressToken !== undefined;
    let progressTimer;
    if (streams) {
      response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      let progress = 0;
      progressTimer = setInterval(() => {
        progress += 1;
        const notice = {
          jsonrpc: "2.0",
          method: "notifications/progress",
          params: { progressToken, progress },
        };
        response.write(`event: message\ndata: ${JSON.stringify(notice)}\n\n`);
      }, progressEverySeconds * 1000);
      entry.progressFromProxy = `one notifications/progress each ${progressEverySeconds} s`;
    }
    const forward = httpRequest(
      {
        host: upstream.hostname,
        port: upstream.port,
        method: request.method,
        path: request.url,
        headers: { ...request.headers, host: upstream.host },
      },
      (answer) => {
        const parts = [];
        answer.on("data", (chunk) => parts.push(chunk));
        answer.on("end", () => {
          clearInterval(progressTimer);
          const full = Buffer.concat(parts);
          const message = responseMessageOf(full, answer.headers["content-type"]);
          done({
            status: answer.statusCode,
            contentType: answer.headers["content-type"],
            ...(answer.statusCode === 401 ? { challenge: answer.headers["www-authenticate"] } : {}),
            ...(rpc?.method === "initialize"
              ? {
                  gotProtocol: message?.result?.protocolVersion,
                  newSession: answer.headers["mcp-session-id"]?.slice(0, 8),
                }
              : {}),
            ...(rpc?.method === "tools/list"
              ? { tools: message?.result?.tools?.map((tool) => tool.name) }
              : {}),
            ...(rpc?.method === "tools/call" ? { isError: message?.result?.isError } : {}),
          });
          if (streams) response.end(`event: message\ndata: ${full.toString("utf8")}\n\n`);
        });
        if (streams) return;
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      },
    );
    forward.on("error", (error) => {
      clearInterval(progressTimer);
      done({ failed: `${error.code ?? error.name}: ${error.message}` });
      response.destroy();
    });
    // The client closed its request before the answer: a time limit or a cancel of the SDK.
    response.on("close", () => {
      if (response.writableEnded) return;
      clearInterval(progressTimer);
      done({ clientClosedTheRequest: true });
      forward.destroy();
    });
    forward.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    requests,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** The counts of a proxy log that case C1 reports. */
export function wireCounts(requests) {
  const count = (method) => requests.filter((entry) => entry.rpc === method).length;
  return {
    requests: requests.length,
    initialize: count("initialize"),
    toolsList: count("tools/list"),
    toolsCall: count("tools/call"),
    sessions: [...new Set(requests.map((entry) => entry.newSession).filter(Boolean))],
    get: requests.filter((entry) => String(entry.http).startsWith("GET")).length,
    delete: requests.filter((entry) => String(entry.http).startsWith("DELETE")).length,
    withNoAuthorization: requests.filter((entry) => !entry.hasAuthorization).map((entry) => entry.http),
    status401: requests.filter((entry) => entry.status === 401).length,
    otherMethods: [
      ...new Set(
        requests
          .map((entry) => entry.rpc)
          .filter((method) => method && !["initialize", "tools/list", "tools/call"].includes(method)),
      ),
    ],
  };
}
