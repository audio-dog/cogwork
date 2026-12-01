import { Connection, type ConnectionItem, ConnectionReadiness, connectionIdOf } from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { connectionAction, connectionStatus, workspaceConnectionChoices } from "./connections-view";

const item = (over: Partial<ConnectionItem>): ConnectionItem => ({
  system: "linear",
  connection: null,
  readiness: ConnectionReadiness.cases.NotReady.make({ reason: "Not connected" }),
  ...over,
});

describe("Connections view", () => {
  it("presents establish, ready, and re-connect states", () => {
    expect(connectionStatus(item({})).label).toBe("Not connected");
    expect(connectionAction(item({}))).toBe("establish");
    expect(
      connectionAction(
        item({
          connection: Connection.make({
            id: connectionIdOf("linear", "acme"),
            system: "linear",
            account: "acme",
            status: "established",
          }),
          readiness: ConnectionReadiness.cases.Ready.make({}),
        }),
      ),
    ).toBe("none");
    expect(
      connectionStatus(
        item({
          connection: Connection.make({
            id: connectionIdOf("linear", "acme"),
            system: "linear",
            account: "acme",
            status: "established",
          }),
          readiness: ConnectionReadiness.cases.Ready.make({}),
        }),
      ),
    ).toEqual({ label: "Connected", tone: "positive" });
    expect(
      connectionAction(
        item({
          connection: Connection.make({
            id: connectionIdOf("linear", "acme"),
            system: "linear",
            account: "acme",
            status: "revoked",
          }),
        }),
      ),
    ).toBe("re-connect");
  });

  it("keeps only the selected unavailable workspace binding visible", () => {
    const selectedConnection = Connection.make({
      id: connectionIdOf("linear", "selected"),
      system: "linear",
      account: "selected",
      status: "revoked",
    });
    const hiddenConnection = Connection.make({
      id: connectionIdOf("linear", "hidden"),
      system: "linear",
      account: "hidden",
      status: "revoked",
    });
    const readyConnection = Connection.make({
      id: connectionIdOf("linear", "ready"),
      system: "linear",
      account: "ready",
      status: "established",
    });
    const selected = item({
      connection: selectedConnection,
    });
    const hidden = item({
      connection: hiddenConnection,
    });
    const ready = item({
      connection: readyConnection,
      readiness: ConnectionReadiness.cases.Ready.make({}),
    });

    expect(
      workspaceConnectionChoices({ connections: [selected, hidden, ready] }, [selectedConnection.id]),
    ).toEqual([selectedConnection, readyConnection]);
  });
});
