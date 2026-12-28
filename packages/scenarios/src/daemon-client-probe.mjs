/**
 * The type of `send` refuses a name that gives no answer. A Scenario has no type check, so it can send one.
 *
 * @param {import("./start-cogwork.mjs").Cogwork} cogwork
 * @param {string} command
 * @returns {Promise<string>}
 */
export const sendUnchecked = (cogwork, command) => cogwork.send(command);
