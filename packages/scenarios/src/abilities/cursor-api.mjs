import { ability } from "../ability.mjs";
import { makeFakeCursorApi } from "../fake-cursor-api.mjs";

/**
 * @typedef {object} CursorApiVerbs
 * @property {() => ReadonlyArray<string>} refusedRequests The requests that the proxy of the instance
 *   refused, because their host has no fake. Each one is a text with the method and the address. A
 *   request over HTTPS is `CONNECT api.linear.app:443`: the proxy refuses it before it sees the path.
 */

/** @type {import("../fake-cursor-api.mjs").CursorAccount} */
const defaultAccount = {
  signedIn: true,
  usage: null,
  checkError: null,
  limitsError: false,
  paidPlan: true,
};

export default ability({
  prepare: (instance, { live }) => {
    // The live Harness reaches the real hosts.
    if (live !== undefined) return;
    instance.addHosts(
      { "api2.cursor.sh": makeFakeCursorApi({ accountOf: () => defaultAccount }) },
      { provider: "cursor" },
    );
  },
  verbs: ({ instance }) => ({ refusedRequests: () => instance.network.refused }),
});
