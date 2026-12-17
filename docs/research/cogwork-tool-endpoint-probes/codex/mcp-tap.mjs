// PROTOTYPE, not for a pull request. A tap between Codex and the daemon: an HTTP server on the
// loopback address that sends each request to the endpoint with no change, and logs it. The stdout
// of the daemon has the HTTP status of each request and not its MCP method. The tap shows the MCP
// method, the MCP session, and the `_meta` of a call. It logs no `Authorization` value.
import { createServer, request as httpRequest } from "node:http";

import { at, log, short } from "./codex-probe-setup.mjs";

/** Start the tap for the daemon at `origin`. `requests` has one entry for each request. */
export function startTap(origin) {
  const target = new URL(origin);
  const requests = [];
  const sessions = new Map();
  const labelOf = (id) => {
    if (id === undefined) return "-";
    if (!sessions.has(id)) sessions.set(id, `session-${sessions.size + 1}`);
    return sessions.get(id);
  };
  const server = createServer((incoming, outgoing) => {
    const chunks = [];
    incoming.on("data", (chunk) => chunks.push(chunk));
    incoming.on("end", () => {
      const body = Buffer.concat(chunks);
      let rpc;
      try {
        rpc = body.length > 0 ? JSON.parse(body.toString("utf8")) : undefined;
      } catch {
        rpc = undefined;
      }
      const entry = {
        at: at(),
        http: incoming.method,
        path: incoming.url,
        hasToken: incoming.headers.authorization !== undefined,
        session: labelOf(incoming.headers["mcp-session-id"]),
        protocolHeader: incoming.headers["mcp-protocol-version"],
        method:
          rpc?.method ?? (rpc?.result !== undefined || rpc?.error !== undefined ? "(a response)" : undefined),
        id: rpc?.id,
        status: undefined,
      };
      requests.push(entry);
      const forward = httpRequest(
        {
          host: target.hostname,
          port: target.port,
          path: incoming.url,
          method: incoming.method,
          headers: { ...incoming.headers, host: target.host },
        },
        (response) => {
          entry.status = response.statusCode;
          const opened = response.headers["mcp-session-id"];
          if (opened !== undefined && entry.session === "-") entry.session = `${labelOf(opened)} (new)`;
          const detail =
            rpc?.method === "initialize"
              ? ` params=${JSON.stringify(rpc.params)}`
              : rpc?.method === "tools/call"
                ? ` name=${rpc.params?.name} _meta=${JSON.stringify(rpc.params?._meta)}`
                : rpc?.method?.startsWith("notifications/")
                  ? ` params=${short(rpc.params, 300)}`
                  : "";
          log(
            `TAP ${entry.http} ${entry.path} -> ${entry.status} ${entry.session} token=${entry.hasToken ? "yes" : "no"} ${entry.method ?? "(no body)"}${entry.id === undefined ? "" : ` id=${entry.id}`}${detail}`,
          );
          outgoing.writeHead(response.statusCode ?? 502, response.headers);
          response.pipe(outgoing);
        },
      );
      forward.on("error", (error) => {
        entry.status = `no connection (${error.code ?? error.message})`;
        log(`TAP ${entry.http} ${entry.path} -> ${entry.status} ${entry.method ?? ""}`);
        outgoing.destroy();
      });
      // Codex closed the request before the response ended.
      outgoing.on("close", () => {
        if (!outgoing.writableFinished) {
          entry.closedByClient = at();
          log(
            `TAP the client closed the request ${entry.method ?? entry.http}${entry.id === undefined ? "" : ` id=${entry.id}`} before its response ended`,
          );
          forward.destroy();
        }
      });
      forward.end(body);
    });
  });
  return new Promise((ready) =>
    server.listen(0, "127.0.0.1", () =>
      ready({
        url: `http://127.0.0.1:${server.address().port}/mcp`,
        requests,
        /** How many requests the tap got for each MCP method, from the index `from`. */
        counts: (from = 0) => {
          const counts = {};
          for (const { http, method, status } of requests.slice(from)) {
            const key = `${method ?? `${http} (no body)`} ${status}`;
            counts[key] = (counts[key] ?? 0) + 1;
          }
          return counts;
        },
        sessions: () => sessions.size,
        close: () => server.close(),
      }),
    ),
  );
}
