// PROTOTYPE — throwaway. The motion of the thread list of the chat home layout prototype (wayfinder
// ticket #1535). t3code measures each row and moves it with the Web Animations API after each
// commit (`Sidebar.motion.ts`). That needs a layout effect, which the coding standards do not
// permit. A view transition gives the same motion from the event handler: the browser takes a
// picture of each named row before and after the change, and it moves each picture to its new
// place. The names and the timing are in `layout-prototype.css`.
// Delete this file with the other layout-prototype files.

import { flushSync } from "react-dom";

const nothing = () => undefined;

/**
 * Makes a change to the thread list with motion. React must commit the change before the callback
 * ends. An atom can tell React about a change in a microtask, so the callback commits a second
 * time after one.
 */
export function withListMotion(update: () => void) {
  function commit() {
    flushSync(update);
    return Promise.resolve().then(() => flushSync(nothing));
  }
  const transition = document.startViewTransition(commit);
  // The browser rejects `ready` when it skips a transition, for example in a hidden window. The
  // change is committed in that case also.
  transition.ready.catch(nothing);
}
