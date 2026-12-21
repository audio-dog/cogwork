// PROTOTYPE (#1735), not for a pull request. The state of a thread (SS-56),
// the hold rule, and the commands that a live Session applies in order (PO-13).
import * as Context from "effect/Context";
import type * as Deferred from "effect/Deferred";
import type * as Queue from "effect/Queue";
import * as SubscriptionRef from "effect/SubscriptionRef";

import type {
  BackgroundKind,
  Fact,
  HarnessConnection,
  HarnessDriver,
  HarnessName,
  HarnessRequest,
  LaunchInputs,
  RequestAnswer,
  RequestEnded,
} from "./driver";
import type { HarnessProcess } from "./harness-process";

export interface BackgroundItem {
  readonly id: string;
  readonly kind: BackgroundKind;
  readonly label?: string;
  /** A marked item holds the thread. Each item keeps the process (PO-31). */
  readonly holdsThread: boolean;
}

export interface ThreadView {
  readonly threadId: string;
  readonly harness: HarnessName;
  readonly inputs: LaunchInputs;
  readonly process: { readonly pid: number; readonly startedAt: number } | null;
  readonly turn: { readonly inputId: string; readonly operationId?: string } | null;
  readonly requests: ReadonlyArray<HarnessRequest>;
  readonly background: ReadonlyArray<BackgroundItem>;
  readonly activity: "working" | "waiting for a person" | "idle";
  readonly hold: "keep" | "stop after the idle time";
}

export type ViewFields = Omit<ThreadView, "activity" | "hold">;

/** A pure function of the state gives "keep" or "stop after a time" (PO-13, PO-31). */
export const holdOf = (view: Pick<ThreadView, "turn" | "requests" | "background">): ThreadView["hold"] =>
  view.turn !== null || view.requests.length > 0 || view.background.length > 0
    ? "keep"
    : "stop after the idle time";

/** The hold of the thread is not the hold of the process: a dev server does not make the thread working. */
export const activityOf = (
  view: Pick<ThreadView, "turn" | "requests" | "background">,
): ThreadView["activity"] =>
  view.requests.length > 0
    ? "waiting for a person"
    : view.turn !== null || view.background.some((item) => item.holdsThread)
      ? "working"
      : "idle";

export const derive = (view: ViewFields): ThreadView => ({
  ...view,
  activity: activityOf(view),
  hold: holdOf(view),
});

export interface Receipt {
  readonly inputId: string;
  readonly operationId: string;
  readonly pid: number;
}

export interface SteerReceipt {
  readonly inputId: string;
  readonly taken: true;
}

export class InteractionError extends Error {
  constructor(
    readonly reason: "busy" | "no-live-session" | "unknown-request" | "timeout" | "failed",
    message: string,
  ) {
    super(message);
  }
}

export type EndReason =
  | { readonly _tag: "release"; readonly detail: string; readonly restart: boolean }
  | { readonly _tag: "idle" }
  | { readonly _tag: "process-ended"; readonly detail: string };

export type Command =
  | {
      readonly _tag: "Send";
      readonly text: string;
      readonly inputId: string;
      readonly inputs: LaunchInputs;
      readonly reply: Deferred.Deferred<Receipt | "restart", InteractionError>;
    }
  | {
      readonly _tag: "Steer";
      readonly text: string;
      readonly inputId: string;
      readonly reply: Deferred.Deferred<SteerReceipt, InteractionError>;
    }
  | { readonly _tag: "Stop"; readonly reply: Deferred.Deferred<void> }
  | {
      readonly _tag: "Answer";
      readonly requestId: string;
      readonly answer: RequestAnswer;
      readonly reply: Deferred.Deferred<void, InteractionError>;
    }
  | {
      readonly _tag: "MarkItem";
      readonly id: string;
      readonly holds: boolean;
      readonly reply: Deferred.Deferred<void>;
    }
  | { readonly _tag: "StopItem"; readonly id: string; readonly reply: Deferred.Deferred<void> }
  | { readonly _tag: "Release"; readonly reason: string; readonly reply: Deferred.Deferred<void> };

export interface LiveSession {
  readonly threadId: string;
  readonly driver: HarnessDriver;
  inputs: LaunchInputs;
  readonly state: SubscriptionRef.SubscriptionRef<ThreadView>;
  readonly commands: Queue.Queue<Command>;
  readonly facts: Queue.Queue<Fact>;
  readonly requests: Map<
    string,
    { readonly request: HarnessRequest; readonly answer: Deferred.Deferred<RequestAnswer, RequestEnded> }
  >;
  connection?: HarnessConnection;
  process?: HarnessProcess;
  session?: any;
  operation?: any;
  /** The input of the turn that runs: from `send`, or from the recovery hook. */
  currentTurn?: { readonly inputId: string; readonly continuation: boolean };
  /** The OS processes below the Harness process, seen at each start of an item (PO-41). */
  readonly descendants: Set<number>;
  readonly closed: Deferred.Deferred<void>;
  closing: boolean;
}

export const setView = (live: LiveSession, change: (view: ViewFields) => ViewFields) =>
  SubscriptionRef.update(live.state, (view) => derive(change(view)));

export interface InteractionConfig {
  readonly dataDir: string;
  readonly idleMs: number;
  readonly env: Record<string, string>;
}

export class InteractionConfigService extends Context.Service<InteractionConfigService, InteractionConfig>()(
  "prototype/harness-interaction/InteractionConfig",
) {}
