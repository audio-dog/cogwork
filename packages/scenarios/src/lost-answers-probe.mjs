import menus from "./abilities/menus.mjs";

const lostAnswer = "jsHandle.evaluate: Resulting promise was garbage collected.";

/**
 * The ability of the menus on a main process that loses one answer after the function ran. The menu bar has the item
 * "Send", which is enabled after the first call.
 *
 * @param {"look" | "click"} lost The call that loses its answer.
 */
export const menusThatLoseAnswer = async (lost) => {
  const state = { clicks: 0, isLost: false };
  const send = { label: "Send", visible: true, enabled: false, click: () => (state.clicks += 1) };
  class Menu {
    static getApplicationMenu = () => ({ items: [send] });
  }
  const evaluateOn =
    (target) =>
    async (run, ...args) => {
      const before = state.clicks;
      const answer = run(target, ...args);
      send.enabled = true;
      const kind = state.clicks === before ? "look" : "click";
      if (kind !== lost || state.isLost) return answer;
      state.isLost = true;
      throw new Error(lostAnswer);
    };
  await menus.onStart({ evaluate: async (run) => run({ Menu }) });
  const app = { browserWindow: async () => ({ evaluate: evaluateOn({}) }) };
  const { clickMenuItem } = menus.verbs({ app, window: {}, cogwork: {} });
  return { clickSend: () => clickMenuItem(["Send"]), clicks: () => state.clicks };
};
