// PROTOTYPE (#1781), not for a pull request. The program gets `@cursor/sdk`
// only as `sdkModule` and `sdkObject`, so a member with no row in `CALLS` does
// not exist for it: a live run fails before a Recording can miss a call.
import { readFileSync } from "node:fs";

import { stopShells, watchShells } from "./sdk-background-patch.mjs";

const member = (name) => (_sdk, target, args) => target[name](...args);

/** `on`: the kind of SDK object that has the member. `gives`: the kind of SDK object that the call returns. */
export const CALLS = {
  "Agent.create": { gives: "agent", real: (sdk, _target, args) => sdk.Agent.create(...args) },
  "agent.send": { on: "agent", gives: "run", real: member("send") },
  "agent.close": { on: "agent", real: member("close") },
  "run.wait": { on: "run", real: member("wait") },
  "run.cancel": { on: "run", real: member("cancel") },
  "run.steer": { on: "run", real: member("steer") },
  // The two members that the patch of BG-01 adds to the SDK.
  "backgroundShells.watch": { real: (_sdk, _target, args) => watchShells(...args) },
  "backgroundShells.stopAll": { real: () => stopShells() },
};

export const FIELDS = { agent: ["agentId"], run: ["id"] };

export class SdkObject {
  constructor(ref) {
    this.ref = ref;
  }
  toJSON() {
    return { $object: this.ref };
  }
}

/** An instance of an SDK class that the program makes and passes in a call. It is a value of that call, not a call. */
export class SdkValue {
  constructor(className, args) {
    this.className = className;
    this.args = args;
  }
  toJSON() {
    return { $new: this.className, args: this.args };
  }
}

export const sdkObject = (kind, ref, fields, invoke) =>
  Object.assign(
    new SdkObject(ref),
    fields,
    Object.fromEntries(
      Object.entries(CALLS)
        .filter(([, call]) => call.on === kind)
        .map(([name]) => [name.split(".")[1], (...args) => invoke(name, ref, args)]),
    ),
  );

/** Each call returns a promise, also where the SDK returns a value: the fake answers a call in its turn. */
export const sdkModule = (invoke) => ({
  Agent: { create: (...args) => invoke("Agent.create", undefined, args) },
  backgroundShells: {
    watch: (...args) => invoke("backgroundShells.watch", undefined, args),
    stopAll: (...args) => invoke("backgroundShells.stopAll", undefined, args),
  },
  JsonlLocalAgentStore: class extends SdkValue {
    constructor(...args) {
      super("JsonlLocalAgentStore", args);
    }
  },
});

const JSON_FORMS = [
  [(value) => typeof value === "function", () => "[callback]"],
  [(value) => typeof value === "bigint", String],
  [(value) => value instanceof Uint8Array, (value) => Buffer.from(value).toString("base64")],
  [() => true, (value) => value],
];

/** The program and the recorder write JSON with this one replacer, so a replayed value gives the same line as the live value. */
export const toJson = (_key, value) => JSON_FORMS.find(([matches]) => matches(value))[1](value);

export const recorded = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value, toJson)));

export const errorOf = (error) => ({
  name: error?.name ?? "Error",
  message: error?.message ?? String(error),
  ...(error?.code === undefined ? {} : { code: String(error.code) }),
});

const isBranch = (value) =>
  Array.isArray(value) || (typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype);

const pathOf = (key, name) => (key === undefined ? name : `${key}.${name}`);

/** `leaf` gets each value that is not plain data, with the path of keys that holds it: `local.onToolApproval`. */
export const deepMap = (value, leaf, key) => {
  if (!isBranch(value)) return leaf(value, key);
  if (Array.isArray(value)) return value.map((inner) => deepMap(inner, leaf, key));
  return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, deepMap(inner, leaf, pathOf(key, name))]));
};

export const callbacksOf = (value, key) => {
  if (typeof value === "function") return [[key, value]];
  if (!isBranch(value)) return [];
  return Object.entries(value).flatMap(([name, inner]) => callbacksOf(inner, Array.isArray(value) ? key : pathOf(key, name)));
};

/**
 * The answer of a callback is a thing that the program sends (CR-10). `sent` gets one `out` entry for
 * each answer that is not `undefined`: `of` and `event` name the callback, and `n` counts its calls.
 */
export const answerSender = (sent) => {
  const counts = new Map();
  return (of, event, answer) => {
    const key = `${of} ${event}`;
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    if (answer === undefined) return answer;
    return Promise.resolve(answer).then(
      (value) => {
        sent({ of, event, n, answer: value });
        return value;
      },
      (error) => {
        sent({ of, event, n, throw: errorOf(error) });
        throw error;
      },
    );
  };
};

export const FIXED_KEY = "cogwork-fixed-key";

/** The first line of a Cursor Recording names this value: a replay stands in place of this SDK version (TS-29). */
export const cursorSdkVersion = () =>
  `@cursor/sdk ${JSON.parse(readFileSync(new URL("../../package.json", import.meta.resolve("@cursor/sdk")), "utf8")).version}`;
