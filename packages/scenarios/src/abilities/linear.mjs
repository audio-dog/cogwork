import { ability } from "../ability.mjs";
import { clockFileOf, now } from "../clock.mjs";
import { makeFakeLinear } from "../fake-linear.mjs";

/**
 * @typedef {object} LinearVerbs
 * @property {import("../fake-linear.mjs").FakeLinear} linear The fake Linear at `api.linear.app`.
 */

const fakes = new WeakMap();

export default ability({
  prepare: (instance) => {
    const clock = clockFileOf(instance.folder);
    const linear = makeFakeLinear(() => now(clock));
    instance.addHosts({ "api.linear.app": linear.handle }, { provider: "linear" });
    fakes.set(instance, linear);
  },
  verbs: ({ instance }) => ({ linear: fakes.get(instance) }),
});
