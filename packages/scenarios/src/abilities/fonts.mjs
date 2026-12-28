import { readFile } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * @typedef {object} InstalledFont
 * @property {string} family The name of the font, for example "Fira Code".
 * @property {boolean} [monospace] Gives the font a fixed width (`true`), or a proportional width (`false` or absent).
 */

/**
 * The option holds for each window of the instance and after a reload of its page, also in a live run.
 *
 * @typedef {object} FontsOptions
 * @property {ReadonlyArray<InstalledFont>} [fonts] The fonts that the machine of the instance has:
 *   `[{ family: "Fira Code", monospace: true }, { family: "Avenir Next" }]`. With no option it has none.
 *   - `queryLocalFonts()` in the window gives one entry for each of them, in this order, with the style `Regular`.
 *     The permission `local-fonts` is granted.
 *   - Each name is also a font of the page, so the app can measure it, and it wins over a font of the machine with
 *     the same name. Its letters are those of a font file in `packages/scenarios/fonts`, not of the real font. The
 *     bold and italic styles have the widths of the normal style.
 *   - The list does not limit the page: a font of the machine that is not in it still shows when a style names it.
 *   - An instance of `pnpm scenarios:open` has the fonts of the machine.
 */

const fontFolder = path.join(import.meta.dirname, "../../fonts");

const readFont = (name) => readFile(path.join(fontFolder, name), "base64");

// Playwright sends the text of this function to each page of the window, so it can use nothing outside it.
const installFonts = ({ fonts, fixedWidthFile, proportionalWidthFile }) => {
  for (const { family, monospace } of fonts) {
    // A `FontFace` from bytes is loaded at once, and the Content-Security-Policy does not apply to it.
    const bytes = Uint8Array.fromBase64(monospace ? fixedWidthFile : proportionalWidthFile);
    document.fonts.add(new FontFace(family, bytes));
  }

  globalThis.queryLocalFonts = async () =>
    fonts.map(({ family }) => ({ family, fullName: family, postscriptName: family, style: "Regular" }));

  const { query } = Permissions.prototype;
  Permissions.prototype.query = async function (descriptor) {
    const status = await query.call(this, descriptor);
    if (descriptor.name !== "local-fonts") return status;
    return Object.defineProperty(status, "state", { value: "granted" });
  };
};

export default ability({
  onWindow: async (window, { options: { fonts = [] } }) => {
    const [fixedWidthFile, proportionalWidthFile] = await Promise.all(
      ["fixed-width.woff2", "proportional-width.woff2"].map(readFont),
    );
    await window.addInitScript(installFonts, { fonts, fixedWidthFile, proportionalWidthFile });
  },
});
