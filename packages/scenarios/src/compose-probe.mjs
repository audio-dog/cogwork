/**
 * @param {import("@playwright/test").Page} window
 * @param {string} tag
 * @param {{ contentEditable?: string, type?: string }} [properties]
 */
export const addFocusedElement = (window, tag, properties = {}) =>
  window.evaluate(
    ([name, given]) => {
      const field = Object.assign(document.createElement(name), given);
      const events = [];
      for (const type of ["compositionstart", "compositionupdate", "compositionend"]) {
        field.addEventListener(type, ({ data }) => events.push({ type, data }));
      }
      const carets = [];
      field.addEventListener("input", () => carets.push(field.selectionEnd ?? getSelection().focusOffset));
      document.body.append(field);
      field.focus();
      globalThis.cogworkComposeProbe = { field, events, carets };
    },
    [tag, properties],
  );

/**
 * @param {import("@playwright/test").Page} window
 * @returns {Promise<{ text: string, events: ReadonlyArray<{ type: string, data: string }>, carets: ReadonlyArray<number> }>}
 *   `carets` has the place of the caret after each change of the text.
 */
export const readField = (window) =>
  window.evaluate(() => {
    const { field, events, carets } = globalThis.cogworkComposeProbe;
    return { text: field.value ?? field.textContent, events, carets };
  });
