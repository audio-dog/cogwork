/** @param {import("@playwright/test").Page} window */
export const readFonts = (window) =>
  window.evaluate(async () => {
    const { state } = await navigator.permissions.query({ name: "local-fonts" });
    return { permission: state, fonts: await globalThis.queryLocalFonts() };
  });

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} family
 */
export const readComputedFamily = (window, family) =>
  window.evaluate((name) => {
    const element = document.createElement("p");
    element.style.fontFamily = JSON.stringify(name);
    document.body.append(element);
    const { fontFamily } = getComputedStyle(element);
    element.remove();
    return fontFamily;
  }, family);

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} fontList
 */
export const readFixedWidths = (window, fontList) =>
  window.evaluate((list) => {
    const context = document.createElement("canvas").getContext("2d");
    return ["normal 400", "normal 700", "italic 400", "italic 700"].map((style) => {
      context.font = `${style} 32px ${list}`;
      return context.measureText("iiii").width === context.measureText("MMMM").width;
    });
  }, fontList);
