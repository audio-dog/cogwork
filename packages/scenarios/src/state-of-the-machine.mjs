// The test of the system calls starts this file as the app of a second Electron process, which has no replacement.
// It prints no content of the clipboard: that is the clipboard of the person.
import { app, clipboard, nativeImage } from "electron";

const { text, html, png } = JSON.parse(process.argv.at(-1));

const holdsPicture = () => {
  const written = nativeImage.createFromBuffer(Buffer.from(png, "base64"));
  return clipboard.readImage().toBitmap().equals(written.toBitmap());
};

// With `await app.whenReady()` at the top level of the file, Electron does not start.
app.whenReady().then(() => {
  const state = {
    openAtLogin: app.getLoginItemSettings().openAtLogin,
    clipboardHasWritten:
      clipboard.readText().includes(text) || clipboard.readHTML().includes(html) || holdsPicture(),
  };
  process.stdout.write(`${JSON.stringify(state)}\n`, () => app.quit());
});
