import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { hostsOfPrepare, runCursorClient, startCursorNetwork } from "./fake-cursor-api-probe.mjs";

const signedIn = { signedIn: true, usage: null, checkError: null, limitsError: false, paidPlan: true };
const usage = { usedPercent: 42, resetsAt: "2027-01-01T00:00:00.000Z" };
const checkError = "The check broke.";

const accounts = {
  noLimit: signedIn,
  withUsage: { ...signedIn, usage },
  limitsError: { ...signedIn, usage, limitsError: true },
  signedOut: { ...signedIn, signedIn: false },
  noPaidPlan: { ...signedIn, paidPlan: false },
  checkError: { ...signedIn, checkError },
  eachFailure: { ...signedIn, signedIn: false, paidPlan: false, checkError },
  noPaidPlanAndCheckError: { ...signedIn, paidPlan: false, checkError },
};

const invalidKey = { status: 401, body: { code: "error", message: "Invalid User API Key" } };
const planRequired = {
  status: 403,
  body: { error: { code: "plan_required", message: "Not available for free users." } },
};

const startNetwork = () => Effect.promise(() => startCursorNetwork(accounts));

const acquireNetwork = () =>
  Effect.acquireRelease(startNetwork(), ({ close }) => Effect.promise(() => close()));

describe("the fake Cursor API", () => {
  it.live("[AS-2317] answers the check of an account, and the proxy refuses a host with no fake", () =>
    Effect.gen(function* () {
      const { environment, refused } = yield* acquireNetwork();
      const { refusedHost, checks, keyWithNoScheme, unknownToken, otherPath } = yield* Effect.promise(() =>
        runCursorClient(environment, Object.keys(accounts)),
      );

      assert.strictEqual(refusedHost, "failed");
      assert.deepStrictEqual(refused, ["CONNECT provider.invalid:443"]);

      assert.strictEqual(checks.noLimit?.usage?.status, 200);
      assert.notProperty(checks.noLimit?.usage?.body, "planUsage");
      assert.deepStrictEqual(checks.withUsage?.usage, {
        status: 200,
        body: { billingCycleEnd: "1798761600000", planUsage: { totalPercentUsed: 42 } },
      });
      assert.strictEqual(checks.limitsError?.exchange.status, 200);
      assert.strictEqual(checks.limitsError?.usage?.status, 500);

      assert.deepStrictEqual(checks.signedOut, { exchange: invalidKey });
      assert.deepStrictEqual(checks.noPaidPlan, { exchange: planRequired });
      assert.deepStrictEqual(checks.checkError, {
        exchange: { status: 500, body: { code: "error", message: checkError } },
      });
      assert.deepStrictEqual(checks.eachFailure, { exchange: invalidKey });
      assert.deepStrictEqual(checks.noPaidPlanAndCheckError, { exchange: planRequired });

      assert.deepStrictEqual(keyWithNoScheme, invalidKey);
      assert.strictEqual(unknownToken.status, 401);
      assert.strictEqual(otherPath.status, 404);
    }),
  );

  it.effect("is a host of the proxy of an instance, and not of a live run", () =>
    Effect.gen(function* () {
      const live = { name: "cursor", hosts: [".cursor.sh"] };
      assert.deepStrictEqual(yield* Effect.promise(() => hostsOfPrepare({})), { cursor: ["api2.cursor.sh"] });
      assert.deepStrictEqual(yield* Effect.promise(() => hostsOfPrepare({ live })), {});
    }),
  );
});
