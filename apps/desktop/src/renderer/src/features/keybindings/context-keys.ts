import { detectPlatform } from "@tanstack/hotkeys";
import * as Equal from "effect/Equal";
import * as Atom from "effect/reactivity/Atom";

interface ContextKeyValue {
  readonly name: string;
  readonly value: boolean;
}

const fixedContextKeys = (): ReadonlyMap<string, boolean> =>
  new Map([
    ["true", true],
    ["false", false],
    ["isMac", detectPlatform() === "mac"],
    ["isDesktop", true],
  ]);

const writeContextKey = (
  ctx: Atom.WriteContext<ReadonlyMap<string, boolean>>,
  { name, value }: ContextKeyValue,
) => ctx.setSelf(new Map([...ctx.get(contextKeysAtom), [name, value], ...fixedContextKeys()]));

export const contextKeysAtom: Atom.Writable<ReadonlyMap<string, boolean>, ContextKeyValue> = Atom.writable(
  fixedContextKeys,
  writeContextKey,
).pipe(Atom.withEquality(Equal.equals), Atom.keepAlive);
