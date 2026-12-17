// PROTOTYPE, not for a pull request. Case 14 on Cursor: what the two files of the case share.
import { scrub } from "./cursor-probe-setup.mjs";

export const errorOf = (error) =>
  scrub(`${error?.name}: ${error?.message}${error?.code ? ` (code ${error.code})` : ""}`);
