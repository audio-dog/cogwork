// PROTOTYPE (#1781), not for a pull request.
import { appendFileSync } from "node:fs";

import {
  CALLS,
  FIELDS,
  SdkObject,
  SdkValue,
  answerSender,
  deepMap,
  errorOf,
  recorded,
  sdkModule,
  sdkObject,
  toJson,
} from "./sdk-surface.mjs";

export const recordingWriter = (path, toFixed) => {
  if (!path) return () => undefined;
  const startedAt = Date.now();
  return (entry) =>
    appendFileSync(path, `${toFixed(JSON.stringify({ ...entry, at: Date.now() - startedAt }, toJson))}\n`);
};

export const recordedSdk = (real, write) => {
  const targets = new Map();
  let nextId = 1;
  const answered = answerSender((answer) => write({ type: "out", ...answer }));

  const realArgs = (id, args) =>
    deepMap(args, (value, key) => {
      if (value instanceof SdkObject) return targets.get(value.ref);
      if (value instanceof SdkValue) return new real[value.className](...value.args);
      if (typeof value !== "function") return value;
      return (...eventArgs) => {
        write({ type: "in", of: id, event: key, args: eventArgs });
        return answered(id, key, value(...recorded(eventArgs)));
      };
    });

  const given = (kind, id, value) => {
    const ref = `${kind}#${id}`;
    const fields = recorded(Object.fromEntries(FIELDS[kind].map((field) => [field, value[field]])));
    targets.set(ref, value);
    write({ type: "in", id, return: fields });
    return sdkObject(kind, ref, fields, invoke);
  };

  const invoke = async (name, on, args) => {
    const id = nextId++;
    const { gives, real: callReal } = CALLS[name];
    write({ type: "out", id, call: name, on, args });
    const value = await Promise.resolve()
      .then(() => callReal(real, targets.get(on), realArgs(id, args)))
      .catch((error) => {
        write({ type: "in", id, throw: errorOf(error) });
        throw error;
      });
    if (gives) return given(gives, id, value);
    write({ type: "in", id, return: value });
    return recorded(value);
  };

  return sdkModule(invoke);
};
