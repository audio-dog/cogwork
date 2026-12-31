import { BranchName, RunId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

export const BranchLeaseHolder = Schema.Struct({ run: RunId, workItem: WorkItemId });
export type BranchLeaseHolder = typeof BranchLeaseHolder.Type;

export interface LeasedBranch {
  readonly workspace: WorkspaceId;
  readonly branch: BranchName;
}

export class BranchLeaseBusy extends Schema.TaggedError<BranchLeaseBusy, { readonly brand: unique symbol }>()(
  "BranchLeaseBusy",
  {
    workspace: WorkspaceId,
    branch: BranchName,
    holder: BranchLeaseHolder,
  },
) {}

export const busyReason = ({ branch, holder }: BranchLeaseBusy) =>
  `Run ${holder.run} of ${holder.workItem} holds the lease of branch ${branch}`;

type Leases = ReadonlyMap<string, BranchLeaseHolder>;

const leaseKey = ({ workspace, branch }: LeasedBranch) => `branch:${workspace}:${branch}`;

const without = (leases: Leases, key: string) => {
  const next = new Map(leases);
  next.delete(key);
  return next;
};

interface TakeAttempt {
  readonly held: BranchLeaseHolder;
  readonly taken: boolean;
}

const takeIfFree =
  (lease: LeasedBranch, holder: BranchLeaseHolder) =>
  (current: Leases): readonly [TakeAttempt, Leases] => {
    const held = current.get(leaseKey(lease));
    if (held !== undefined) return [{ held, taken: false }, current];
    return [{ held: holder, taken: true }, new Map(current).set(leaseKey(lease), holder)];
  };

export const make = Effect.gen(function* () {
  const leases = yield* Ref.make<Leases>(new Map());

  const take = (lease: LeasedBranch, holder: BranchLeaseHolder) =>
    Effect.acquireRelease(
      Ref.modify(leases, takeIfFree(lease, holder)).pipe(
        Effect.filterOrFail(
          ({ held }) => held.run === holder.run,
          ({ held }) => new BranchLeaseBusy({ ...lease, holder: held }),
        ),
      ),
      ({ taken }) =>
        taken ? Ref.update(leases, (current) => without(current, leaseKey(lease))) : Effect.void,
    ).pipe(Effect.asVoid);

  return { take } as const;
});

export class BranchLease extends Context.Service<BranchLease, Effect.Success<typeof make>>()(
  "@cogwork/engine/git/branch-lease/BranchLease",
) {}

export const layer = Layer.effect(BranchLease, make);
