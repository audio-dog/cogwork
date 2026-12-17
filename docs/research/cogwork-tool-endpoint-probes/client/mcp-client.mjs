// PROTOTYPE, not for a pull request. A very small MCP client on streamable HTTP, and the client of
// the `/control` route of the probe daemon. A driver uses it to send a request that a Harness
// cannot send: a request with no token, and a second call with the `_meta` of a first call.

const eventsOf = (text) =>
  text
    .split(/\r?\n\r?\n/)
    .map((event) =>
      event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n"),
    )
    .filter((data) => data.length > 0)
    .map((data) => JSON.parse(data));

const messageOf = async (response, id) => {
  const text = await response.text();
  if (text.length === 0) return undefined;
  if ((response.headers.get("content-type") ?? "").includes("text/event-stream")) {
    return eventsOf(text).find((message) => message.id === id);
  }
  return JSON.parse(text);
};

/** One MCP session. `request` gives `{ status, message }`, so a caller can read an HTTP refusal. */
export function mcpSession({ url, token, protocolVersion = "2025-11-25", name = "scripted-client" }) {
  const session = { id: undefined, version: undefined, nextId: 0 };
  const post = async (body) => {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(session.id ? { "mcp-session-id": session.id } : {}),
        ...(session.version ? { "mcp-protocol-version": session.version } : {}),
      },
      body: JSON.stringify(body),
    });
    return { response, message: await messageOf(response, body.id) };
  };
  const request = async (method, params) => {
    session.nextId += 1;
    const { response, message } = await post({ jsonrpc: "2.0", id: session.nextId, method, params });
    return { status: response.status, headers: response.headers, message };
  };
  return {
    request,
    async open() {
      const opened = await request("initialize", {
        protocolVersion,
        capabilities: {},
        clientInfo: { name, version: "0.0.0" },
      });
      if (opened.status !== 200) return opened;
      session.id = opened.headers.get("mcp-session-id") ?? undefined;
      session.version = opened.message.result.protocolVersion;
      await post({ jsonrpc: "2.0", method: "notifications/initialized" });
      return opened;
    },
    list: () => request("tools/list", {}),
    call: (tool, input, meta) =>
      request("tools/call", { name: tool, arguments: input, ...(meta ? { _meta: meta } : {}) }),
  };
}

/** The calls that the owner of a Harness process makes in the daemon. */
export function control(origin) {
  const send = async (body) => {
    const response = await fetch(`${origin}/control`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.json();
  };
  return {
    issue: async (grant) => (await send({ op: "issue", ...grant })).token,
    revoke: (token) => send({ op: "revoke", token }),
    records: async () => (await send({ op: "records" })).records,
    state: () => send({ op: "state" }),
    answer: (id, answer) => send({ op: "answer", id, answer }),
  };
}
