import { ability } from "../ability.mjs";
import { makeFakeOpenVsx } from "../fake-open-vsx.mjs";

/**
 * @typedef {object} OpenVsxVerbs
 * @property {import("../fake-open-vsx.mjs").FakeOpenVsx} openVsx The fake Open VSX at `open-vsx.org` and
 *   `openvsx.eclipsecontent.org`, also in a live run. At the start it has no extension.
 */

const fakes = new WeakMap();

export default ability({
  prepare: (instance) => {
    const { hosts, openVsx } = makeFakeOpenVsx();
    instance.addHosts(hosts, { provider: "open-vsx" });
    fakes.set(instance, openVsx);
  },
  verbs: ({ instance }) => ({ openVsx: fakes.get(instance) }),
  stop: ({ instance }) => fakes.get(instance).release(),
});
