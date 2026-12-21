// PROTOTYPE (#1782), not for a pull request. The patch of `@cursor/sdk` of
// BG-01, made in memory when Node.js loads the SDK chunk that has the shell
// manager. The published SDK stops each background shell when its run ends,
// and it gives no event for one. The three edits are the edits of the t3code
// patch (`patches/@cursor__sdk@1.5.5.patch`): the manager gives each new shell
// to a hook, and it does not stop a shell that the hook keeps. The edits
// depend on the minified text of one SDK version.
import { registerHooks } from "node:module";

const SHELL_HOOK = Symbol.for("@cursor/sdk.backgroundShell");

const hookCall = (input, shell, pid) =>
  `{const __h=globalThis[Symbol.for("@cursor/sdk.backgroundShell")];if(typeof __h==="function")try{__h({toolCallId:${input}.toolCallId,command:${input}.command,pid:${pid},shell:${shell}})===!0&&(${shell}.__kept=!0)}catch{}}`;

const EDITS = [
  {
    name: "spawn",
    find: "async spawn(e,t){const r=await this.factory.spawn(e,t),n=Date.now(),o=performance.now();",
    put: (found) => found + hookCall("e", "r", "r.pid"),
  },
  {
    name: "adopt",
    find: "async adopt(e){const t=await this.factory.adopt(e);",
    put: (found) => found + hookCall("e", "t", "e.pid"),
  },
  {
    name: "dispose",
    find: "dispose(){for(const[e,t]of this.runningShells)t.dispose(),this.clearShellWork(e);",
    put: () => "dispose(){for(const[e,t]of this.runningShells)t.__kept||t.dispose(),this.clearShellWork(e);",
  },
];

const shells = new Map();

const textOf = (source) => (typeof source === "string" ? source : Buffer.from(source).toString("utf8"));

/** The SDK loads the chunk when it needs it, so an edit that does not apply fails that load, and the run with it. */
const patched = (source) =>
  EDITS.reduce((text, edit) => {
    const count = text.split(edit.find).length - 1;
    if (count !== 1) throw new Error(`The patch of @cursor/sdk did not apply: ${edit.name} matched ${count} times (BG-01).`);
    return text.replace(edit.find, edit.put(edit.find));
  }, source);

/** Call it before the import of `@cursor/sdk`. */
export const patchSdkSource = () =>
  registerHooks({
    load: (url, context, nextLoad) => {
      const result = nextLoad(url, context);
      const isSdkChunk = url.includes("/@cursor/sdk/dist/") && url.endsWith(".js") && result.source != null;
      if (!isSdkChunk) return result;
      const source = textOf(result.source);
      return source.includes("this.runningShells=new Map") ? { ...result, source: patched(source) } : result;
    },
  });

const outcomeOf = (completion) => ({
  stopped: completion?.aborted === true,
  ...(typeof completion?.code === "number" ? { exitCode: completion.code } : {}),
});

/**
 * The SDK object of a shell stays on this side of the seam: the program gets
 * data only. Each shell is kept, so that it continues after its run.
 */
export const watchShells = ({ onStarted, onEnded }) => {
  globalThis[SHELL_HOOK] = ({ toolCallId, command, pid, shell }) => {
    const id = String(shell.id);
    shells.set(id, shell);
    shell.onComplete?.((completion) => {
      shells.delete(id);
      onEnded({ id, ...outcomeOf(completion) });
    });
    onStarted({ id, pid: pid ?? shell.pid, command, toolCallId });
    return true;
  };
};

export const stopShells = () => {
  const ids = [...shells.keys()];
  shells.forEach((shell) => shell.abort());
  return ids;
};
