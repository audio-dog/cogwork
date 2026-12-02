import { Connection, type ConnectionItem, ConnectionReadiness, connectionIdOf } from "@cogwork/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ConnectionsValue } from "./connections-provider";
import { Connections } from "./connections-surface";

const notConnected = (system: ConnectionItem["system"]): ConnectionItem => ({
  system,
  connection: null,
  readiness: ConnectionReadiness.cases.NotReady.make({ reason: "Not connected" }),
});

const connected = (system: ConnectionItem["system"], account: string): ConnectionItem => ({
  system,
  connection: new Connection({ id: connectionIdOf(system, account), system, account, status: "established" }),
  readiness: ConnectionReadiness.cases.Ready.make({}),
});

const scriptedClient = (
  connections: readonly ConnectionItem[],
  notionLogin: ConnectionsValue["state"]["notionLogin"] = null,
): ConnectionsValue => ({
  state: {
    overview: { connections },
    plugins: { plugins: [] },
    pluginsLoad: "ready",
    notionLogin,
  },
  actions: {
    establish: () => Promise.resolve(null),
    reconnect: () => Promise.resolve(null),
    loginGranola: () => Promise.resolve(null),
    loginSlack: () => Promise.resolve(null),
    loginNotion: () => Promise.resolve(null),
    loginMagicPatterns: () => Promise.resolve(null),
    remove: () => undefined,
  },
  meta: { failure: null, danglingWorkspaces: [] },
});

const render = (value: ConnectionsValue) =>
  renderToStaticMarkup(
    <Connections.Provider value={value}>
      <Connections.Content />
    </Connections.Provider>,
  );

const notionPerson = { id: "user-stub", name: "Stub Person", email: "person@example.com" };

const notionLoginAs = (account: string) => ({
  overview: { connections: [connected("notion", account)] },
  danglingWorkspaces: [],
  person: notionPerson,
});

describe("Connections surface", () => {
  it("renders browser login actions from the provider seam", () => {
    const markup = render(scriptedClient([notConnected("granola"), notConnected("slack")]));

    expect(markup).toContain("Granola");
    expect(markup).toContain("Log in");
    expect(markup).toContain("Add key");
    expect(markup).toContain("Slack");
    expect(markup).toContain("Connect Slack");
  });

  it.each([
    { case: "the login that connected the workspace", loginAccount: "workspace-stub", shown: true },
    { case: "a login to an earlier workspace", loginAccount: "workspace-earlier", shown: false },
  ])("shows the Notion workspace and the person from $case", ({ loginAccount, shown }) => {
    const markup = render(
      scriptedClient([connected("notion", "workspace-stub")], notionLoginAs(loginAccount)),
    );

    expect(markup).toContain("workspace-stub");
    expect(markup.includes("Connected by Stub Person &lt;person@example.com&gt;")).toBe(shown);
  });
});
