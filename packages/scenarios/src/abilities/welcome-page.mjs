import { ability } from "../ability.mjs";

/**
 * @typedef {object} WelcomePageOptions
 * @property {"finished" | "shown"} [welcomePage] The state of the Welcome page at the start of the Scenario, also in a
 *   live run.
 *   - `"finished"`, the default: the fixture calls `finishWelcomePage` before the Scenario gets the window, so the
 *     Scenario starts on the home screen. It calls it one time for each Data folder, after the first start of the
 *     app. It does not call it after `cogwork.start()` or `cogwork.restart()`, because the app keeps the fact that a
 *     person finished the page.
 *   - `"shown"`: the fixture does nothing, and the Scenario starts on the Welcome page.
 *
 *   A different value stops the start before the app starts.
 */

/**
 * Finishes the Welcome page as a person does with "Start without an agent", with `cogwork.send` or with a click in
 * `cogwork.window`, and ends when the home screen shows. An error of it stops the start of the instance.
 *
 * The app has no Welcome page yet, so it does nothing. The ticket that builds the page fills it in the same change.
 *
 * @type {(cogwork: import("../start-cogwork.mjs").Cogwork) => Promise<void>}
 */
export const finishWelcomePage = async () => {};

const states = ["finished", "shown"];

/** @param {typeof finishWelcomePage} finish */
export const welcomePageAbility = (finish) =>
  ability({
    prepare: (_instance, { welcomePage = "finished" }) => {
      if (!states.includes(welcomePage))
        throw new Error(
          `The option \`welcomePage\` takes "finished" or "shown". It got ${JSON.stringify(welcomePage)}.`,
        );
    },
    onReady: async ({ cogwork, options }) => {
      if (options.welcomePage !== "shown") await finish(cogwork);
    },
  });

export default welcomePageAbility(finishWelcomePage);
