## 2. Electron's official performance guidance

The [performance checklist](https://www.electronjs.org/docs/latest/tutorial/performance) opens
with measure-first: "The most successful strategy for building a performant Electron app is to
profile the running code, find the most resource-hungry piece of it, and to optimize it." It names
Chrome DevTools (Performance and Memory tabs) and the multi-process Chrome tracing tool as the
instruments. Checklist items most relevant here:

1. **Carelessly including modules** — measure `require()` cost with
   `node --cpu-prof --heap-prof -e "require('module')"`; "a seemingly excellent module written
   primarily for Node.js servers running Linux might be bad news for your app's performance."
2. **Loading and running code too soon** — defer expensive setup; lazy-`require` on first use.
3. **Blocking the main process** — "Under no circumstances should you block this process and the
   UI thread with long-running operations." Named remedies: worker threads, moving work to another
   process, avoiding synchronous IPC, preferring async Node APIs.
4. **Blocking the renderer** — Web Workers and `requestIdleCallback()` for renderer-side work.

The [process model doc](https://www.electronjs.org/docs/latest/tutorial/process-model) explains
why main-process blocking makes the whole app "chug": the main process owns every window and the
app lifecycle, and the utility process exists precisely for "untrusted services, CPU intensive
tasks or crash prone components."

Electron 43 itself shipped startup-performance work (embedded Node startup snapshot, bytecode-cached
preloads) — worth knowing so a startup regression is not misattributed
([Electron 43 blog](https://www.electronjs.org/blog/electron-43-0)).

---
