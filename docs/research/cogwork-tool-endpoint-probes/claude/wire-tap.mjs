// PROTOTYPE, not for a pull request. A wire tap: an HTTP server that sends each request on to the
// daemon and records it. The daemon prints the HTTP method, the path and the status only, so the
// tap is the one way to count the MCP sessions and the `tools/list` requests of Claude Code with no
// change to the endpoint. Only the second process of the case C1 uses it. A record never holds the
// `Authorization` header.
import { createServer, request as httpRequest } from "node:http";

export async function startWireTap(origin) {
  const target = new URL(origin);
  const records = [];
  const server = createServer((incoming, outgoing) => {
    const chunks = [];
    incoming.on("data", (chunk) => chunks.push(chunk));
    incoming.on("end", () => {
      const body = Buffer.concat(chunks);
      const record = {
        at: Date.now(),
        method: incoming.method,
        path: incoming.url,
        hasToken: (incoming.headers.authorization ?? "").toLowerCase().startsWith("bearer "),
        session: incoming.headers["mcp-session-id"],
        protocolHeader: incoming.headers["mcp-protocol-version"],
        userAgent: incoming.headers["user-agent"],
        accept: incoming.headers.accept,
        rpc: undefined,
        params: undefined,
        status: undefined,
        newSession: undefined,
        contentType: undefined,
      };
      try {
        const message = JSON.parse(body.toString("utf8"));
        const messages = Array.isArray(message) ? message : [message];
        record.rpc = messages
          .map((item) => item.method ?? (item.result ? "(a result)" : "(an error)"))
          .join(",");
        record.params = messages[0]?.params;
      } catch {
        record.rpc = body.length === 0 ? "(no body)" : "(not JSON)";
      }
      records.push(record);
      const forward = httpRequest(
        {
          host: target.hostname,
          port: target.port,
          method: incoming.method,
          path: incoming.url,
          headers: { ...incoming.headers, host: target.host },
        },
        (response) => {
          record.status = response.statusCode;
          record.newSession = response.headers["mcp-session-id"];
          record.contentType = response.headers["content-type"];
          outgoing.writeHead(response.statusCode ?? 502, response.headers);
          if ((response.statusCode ?? 0) >= 400) {
            response.on("data", (chunk) => {
              record.refusal = `${record.refusal ?? ""}${chunk}`.slice(0, 600);
            });
          }
          response.pipe(outgoing);
        },
      );
      forward.on("error", (error) => {
        record.status = `no response: ${error.code ?? error.message}`;
        outgoing.destroy();
      });
      outgoing.on("close", () => forward.destroy());
      forward.end(body);
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return {
    url: `http://127.0.0.1:${server.address().port}/mcp`,
    records,
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(done);
      }),
  };
}
