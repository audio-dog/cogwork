import { ability } from "../ability.mjs";

/**
 * @typedef {object} ComposeVerbs
 * @property {(texts: ReadonlyArray<string>) => Promise<void>} compose Writes a word with an input method at the
 *   focus, for example `compose(["に", "にほ", "日本"])`: starts a composition, changes its text to each value of
 *   the list, and ends it with the last value. The Promise ends when the composition ended. The page gets the
 *   last value in two events `compositionupdate`. It rejects for an empty list, while the app does not run, and
 *   when the focus is in no text field and in no editable element.
 */

// Chromium makes no composition in a field for a date or a time, and it reports no error.
const writableFieldSelector =
  ':read-write:not([type="date"], [type="datetime-local"], [type="month"], [type="time"], [type="week"])';

const requireTextFocus = async (window) => {
  const isWritable = await window.evaluate(
    (selector) => document.activeElement?.matches(selector),
    writableFieldSelector,
  );
  if (!isWritable)
    throw new Error(
      "`compose` writes at the focus, and the focus is in no text field and in no editable element.",
    );
};

export default ability({
  verbs: (context) => ({
    compose: async (texts) => {
      if (texts.length === 0) throw new Error("`compose` needs one text or more.");
      const { window } = context;
      await requireTextFocus(window);
      const session = await window.context().newCDPSession(window);
      for (const text of texts) {
        await session.send("Input.imeSetComposition", {
          text,
          selectionStart: text.length,
          selectionEnd: text.length,
        });
      }
      await session.send("Input.insertText", { text: texts.at(-1) });
      await session.detach();
    },
  }),
});
