// The Node wrapper of `abilities/clock.mjs` loads this script into the daemon of an instance, and
// `abilities/command.mjs` loads it into each command of the CLI.
import { AsyncLocalStorage } from "node:async_hooks";
import { syncBuiltinESMExports } from "node:module";
import timers from "node:timers";

import { appliedFileOf, readOffset, replaceFile, writeOffset } from "./clock.mjs";

const file = process.env.COGWORK_SCENARIO_CLOCK;
// Only the wrapper sets the variable. A command of the CLI gets this script too, and it must not replace the ID of the
// daemon, or report a move of the clock that the daemon did not make yet.
const daemonIdFile = process.env.COGWORK_SCENARIO_DAEMON_ID_FILE;
const longestDelay = 2 ** 31 - 1;
const millisecondsBetweenReads = 20;

// `tsx` starts the engine in a second Node process, which gets this script from the `NODE_OPTIONS` of
// the first one. The first one waits some milliseconds for a signal, so it keeps the real timers.
const startsTheEngine = /[\\/]tsx[\\/]dist[\\/]cli\.mjs$/.test(process.argv[1] ?? "");

const installClock = () => {
  const { setTimeout, clearTimeout, setInterval } = globalThis;
  const RealDate = Date;
  const realNow = Date.now;
  const clock = { offset: readOffset(file), refused: undefined };
  const active = new Set();
  const now = () => realNow() + clock.offset;

  const delayOf = (delay) => {
    const milliseconds = Number(delay);
    return milliseconds >= 1 && milliseconds <= longestDelay ? milliseconds : 1;
  };

  class InstanceTimer {
    #run;
    #delay;
    #repeats;
    #real;
    #keepsProcess = true;

    constructor(callback, delay, args, repeats) {
      // A move starts the timer again from a different async context.
      this.#run = AsyncLocalStorage.bind(() => callback.apply(this, args));
      this.#delay = delayOf(delay);
      this.#repeats = repeats;
      this.#start(this.#delay);
    }

    #start(delay) {
      clearTimeout(this.#real);
      this.due = now() + delay;
      this.#real = setTimeout(() => this.#end(), delay);
      if (!this.#keepsProcess) this.#real.unref();
      active.add(this);
    }

    #end() {
      active.delete(this);
      if (this.#repeats) this.#start(this.#delay);
      this.#run();
    }

    #keepProcess(keeps) {
      this.#keepsProcess = keeps;
      if (keeps) this.#real.ref();
      else this.#real.unref();
      return this;
    }

    followClock() {
      this.#start(Math.max(0, this.due - now()));
    }

    ref() {
      return this.#keepProcess(true);
    }

    unref() {
      return this.#keepProcess(false);
    }

    refresh() {
      this.#start(this.#delay);
      return this;
    }

    close() {
      clearTimeout(this.#real);
      active.delete(this);
      return this;
    }
  }

  const clear = (timer) => {
    if (timer instanceof InstanceTimer) timer.close();
    else clearTimeout(timer);
  };
  const instanceTimers = {
    setTimeout: (callback, delay, ...args) => new InstanceTimer(callback, delay, args, false),
    clearTimeout: clear,
    setInterval: (callback, delay, ...args) => new InstanceTimer(callback, delay, args, true),
    clearInterval: clear,
  };
  Object.assign(globalThis, instanceTimers);
  Object.assign(timers, instanceTimers);
  syncBuiltinESMExports();

  // The session of a Harness bounds a turn with this signal.
  AbortSignal.timeout = (delay) => {
    const controller = new AbortController();
    const reason = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    new InstanceTimer(() => controller.abort(reason), delay, [], false).unref();
    return controller.signal;
  };

  const InstanceDate = new Proxy(RealDate, {
    construct: (target, args, newTarget) =>
      Reflect.construct(target, args.length === 0 ? [now()] : args, newTarget),
    apply: () => new InstanceDate().toString(),
  });
  RealDate.now = now;
  RealDate.prototype.constructor = InstanceDate;
  globalThis.Date = InstanceDate;

  const reportOffset = () => {
    if (daemonIdFile !== undefined) writeOffset(appliedFileOf(file), clock.offset);
  };

  const refuse = (offset) => {
    if (offset === clock.refused) return;
    clock.refused = offset;
    process.stderr.write(
      `The clock of the instance only goes forward: it keeps the difference ${clock.offset} ms and refuses ${offset} ms.\n`,
    );
  };

  const followFile = () => {
    const offset = readOffset(file);
    if (offset === clock.offset) return;
    if (offset < clock.offset) return refuse(offset);
    clock.offset = offset;
    [...active].toSorted((one, other) => one.due - other.due).forEach((timer) => timer.followClock());
    // Node ends the timers of one delay in the order of their start, so each timer that is due ends first.
    setTimeout(reportOffset, 1);
  };

  reportOffset();
  setInterval(followFile, millisecondsBetweenReads).unref();
};

const reportDaemonId = () => {
  if (daemonIdFile === undefined) return;
  delete process.env.COGWORK_SCENARIO_DAEMON_ID_FILE;
  replaceFile(daemonIdFile, String(process.pid));
};

if (!startsTheEngine) {
  // No Harness and no other program of the daemon gets the script.
  delete process.env.NODE_OPTIONS;
  reportDaemonId();
  installClock();
}
