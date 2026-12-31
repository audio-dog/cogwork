import {
  type HandoffFileRestore,
  handoffHeader,
  handoffItemText,
  inOneLine,
  referenceList,
} from "./handoff-text";

export type HandoffCause = "harness-change" | "recovery" | "fork" | "side-chat" | "rewind" | "return";

export type HandoffReason =
  | { readonly cause: "rewind"; readonly fileRestore: HandoffFileRestore }
  | { readonly cause: Exclude<HandoffCause, "rewind"> };

interface ItemOrigin {
  readonly ref: string;
  readonly harness: string;
  readonly model: string;
}

type CandidateContent =
  | {
      readonly kind: "user-message";
      readonly text: string;
      readonly sender?: string;
      readonly attachments: ReadonlyArray<{ readonly name: string; readonly mimeType: string }>;
    }
  | {
      readonly kind: "assistant-message" | "proposed-plan" | "error" | "stop-result";
      readonly text: string;
    }
  | {
      readonly kind: "command";
      readonly command: string;
      readonly exitCode: number | null;
      readonly output: string;
    }
  | { readonly kind: "files"; readonly paths: ReadonlyArray<string> };

export type HandoffCandidate = ItemOrigin & CandidateContent;
export type HandoffItem = HandoffCandidate | (ItemOrigin & { readonly kind: "other" });

interface ItemReference {
  readonly thread: string;
  readonly position: number;
  readonly files: boolean;
}

export const itemReference = ({ thread, position, files }: ItemReference) =>
  `${thread}:${position}${files ? ":files" : ""}`;

const referenceForm = /^(.+):(\d+)(:files)?$/s;

export function readItemReference(text: string) {
  const [, thread, position, files] = referenceForm.exec(text) ?? [];
  if (thread === undefined) return undefined;
  const reference = { thread, position: Number(position), files: files !== undefined };
  return itemReference(reference) === text ? reference : undefined;
}

const itemSeparator = "\n\n";
const mostListedReferences = 20;
const listShareOfBudget = 1 / 8;

interface SizedItem {
  readonly kind: HandoffCandidate["kind"];
  readonly ref: string;
  readonly text: string;
  readonly sizeBytes: number;
}

function sizeItem(item: HandoffCandidate) {
  const text = handoffItemText(item);
  return { kind: item.kind, ref: item.ref, text, sizeBytes: Buffer.byteLength(itemSeparator + text) };
}

const conversationKinds = new Set<HandoffCandidate["kind"]>([
  "user-message",
  "assistant-message",
  "proposed-plan",
  "error",
]);
const isConversation = ({ kind }: SizedItem) => conversationKinds.has(kind);

function fillOrder(items: ReadonlyArray<SizedItem>) {
  const newestFirst = items.toReversed();
  const first = [
    newestFirst.find(({ kind }) => kind === "user-message"),
    newestFirst.find(({ kind }) => kind === "assistant-message"),
    items.find(({ kind }) => kind === "user-message"),
    newestFirst.find((item) => !isConversation(item)),
  ].filter((item) => item !== undefined);
  return new Set([...first, ...newestFirst.filter(isConversation), ...newestFirst]);
}

const chooseItems = (items: ReadonlyArray<SizedItem>, freeBytes: number) =>
  [...fillOrder(items)].reduce(
    (fill, item) =>
      item.sizeBytes > fill.freeBytes
        ? fill
        : { freeBytes: fill.freeBytes - item.sizeBytes, chosen: fill.chosen.add(item) },
    { freeBytes, chosen: new Set<SizedItem>() },
  ).chosen;

function reservedReferences(references: ReadonlyArray<string>, budgetBytes: number) {
  const widest = references
    .toSorted((a, b) => Buffer.byteLength(b) - Buffer.byteLength(a))
    .slice(0, mostListedReferences);
  const last = widest.findLastIndex(
    (_, index) =>
      Buffer.byteLength(referenceList(widest.slice(0, index + 1))) <= budgetBytes * listShareOfBudget,
  );
  return widest.slice(0, last + 1);
}

type HandoffSelectionInput = HandoffReason & {
  readonly items: ReadonlyArray<HandoffItem>;
  readonly budgetBytes: number;
  readonly sessionHas: ReadonlySet<string>;
  readonly thread: string;
  readonly canReadThread: boolean;
};

export type HandoffSelection =
  | {
      readonly _tag: "Selected";
      readonly text: string;
      readonly went: ReadonlyArray<string>;
      readonly stayed: ReadonlyArray<string>;
      readonly sizeBytes: number;
    }
  | { readonly _tag: "DoesNotFit"; readonly headerBytes: number };

export function selectHandoff(input: HandoffSelectionInput): HandoffSelection {
  const items = input.items
    .filter((item) => item.kind !== "other")
    .filter(({ ref }) => !input.sessionHas.has(ref))
    .map(sizeItem);
  const references = items.map(({ ref }) => inOneLine(ref));

  const reserved = reservedReferences(references, input.budgetBytes);
  const headerBytes = Buffer.byteLength(
    handoffHeader({ ...input, went: items.length, stayed: items.length, listed: reserved }),
  );
  if (headerBytes > input.budgetBytes) return { _tag: "DoesNotFit" as const, headerBytes };

  const chosen = chooseItems(items, input.budgetBytes - headerBytes);
  const wentItems = items.filter((item) => chosen.has(item));
  const went = wentItems.map(({ ref }) => ref);
  const stayed = items.filter((item) => !chosen.has(item)).map(({ ref }) => ref);
  const listed = stayed.slice(Math.max(0, stayed.length - reserved.length));
  const header = handoffHeader({ ...input, went: went.length, stayed: stayed.length, listed });
  const text = [header, ...wentItems.map((item) => item.text)].join(itemSeparator);
  return { _tag: "Selected" as const, text, went, stayed, sizeBytes: Buffer.byteLength(text) };
}
