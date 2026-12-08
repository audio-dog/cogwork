import {
  AttemptRecord,
  type Cause,
  Claim,
  HandbackRecord,
  keyOf,
  ParkRecord,
  type SourceRevision,
  TrimmedNonEmptyString,
  type WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import type * as SqlConnection from "effect/sql/SqlConnection";

import { ControlStore } from "./control-store";
import {
  Coordination,
  CoordinationError,
  type CoordinationLedger,
  coordinationFromAuthority,
} from "./coordination";
import {
  type DecodedClaimEvent,
  ParkReasonJson,
  StoredAttempt,
  StoredClaimEvent,
  StoredHandback,
  StoredObservedRevision,
  StoredPark,
  StoredProcessedRevisions,
  StoredStackedOn,
  StoredStackedOnRow,
  stackedOnRecordIn,
  storedParkInput,
} from "./coordination-control-store-rows";
import { StackSelection } from "./stack-selection";

const noStackedOn = { stackedOn: null, stackedOnClosedAtMillis: null };

// `coordination_items` is last: the other tables reference its rows.
const itemRecordTables = [
  "coordination_source_revisions",
  "coordination_claim_events",
  "coordination_attempts",
  "coordination_parks",
  "coordination_handbacks",
  "coordination_stacked_on",
  "coordination_items",
] as const;

const coordinationError = (
  reason: CoordinationError["reason"],
  message: string,
  retryable = reason === "unavailable",
) => new CoordinationError({ reason, message, retryable });

const claimsMatch = (actual: Claim, expected: Claim) =>
  actual.by === expected.by &&
  actual.claimedAtMillis === expected.claimedAtMillis &&
  actual.operation.workflow === expected.operation.workflow &&
  actual.operation.operation === expected.operation.operation &&
  actual.lineage.root === expected.lineage.root &&
  actual.lineage.parent === expected.lineage.parent &&
  actual.lineage.hop === expected.lineage.hop;

const makeControlStoreAuthority = () =>
  Effect.gen(function* () {
    const store = yield* ControlStore;
    if (store.health === "unavailable") {
      return yield* coordinationError("unavailable", store.message);
    }
    const sql = yield* SqlClient.SqlClient;
    const reported = new Set<string>();

    const decoded = Effect.fn("ControlStoreCoordination.decoded")(function* <A>(
      kind: string,
      result: Result.Result<A, unknown>,
    ) {
      if (Result.isSuccess(result)) return Option.some(result.success);
      if (!reported.has(kind))
        yield* Effect.logError("invalid persisted coordination record dropped", { kind });
      reported.add(kind);
      return Option.none<A>();
    });

    const thenDecoded = <A, B>(next: (value: A) => Effect.Effect<Option.Option<B>>) =>
      Effect.flatMap((value: Option.Option<A>) =>
        Option.match(value, { onNone: () => Effect.succeedNone, onSome: next }),
      );

    const decodedRows = <B>(
      rows: ReadonlyArray<SqlConnection.Row>,
      decodeRow: (row: SqlConnection.Row) => Effect.Effect<Option.Option<B>>,
    ) => Effect.forEach(rows, decodeRow, { concurrency: 1 }).pipe(Effect.map(Arr.getSomes));

    const decodeClaim = (row: StoredClaimEvent) =>
      decoded(
        "Claim",
        Schema.decodeUnknownResult(Claim)({
          by: row.by,
          claimedAtMillis: row.claimedAtMillis,
          operation: { workflow: row.workflow, operation: row.operation },
          lineage: { root: row.lineageRoot, parent: row.lineageParent, hop: row.lineageHop },
        }),
      );

    const decodeClaimEvent = Effect.fn("ControlStoreCoordination.decodeClaimEvent")(function* (
      row: SqlConnection.Row,
    ) {
      const decodedEvent = yield* decoded("Claim event", Schema.decodeUnknownResult(StoredClaimEvent)(row));
      if (Option.isNone(decodedEvent)) return Option.none<DecodedClaimEvent>();
      const event = decodedEvent.value;
      if (event.action === "release") return Option.some<DecodedClaimEvent>({ event, claim: null });
      const claim = yield* decodeClaim(event);
      return Option.map(claim, (claim): DecodedClaimEvent => ({ event, claim }));
    });

    const claimEvents = Effect.fn("ControlStoreCoordination.claimEvents")(function* (workItem: string) {
      const rows = yield* sql`
      SELECT sequence, action, by, claimed_at_millis AS claimedAtMillis,
        workflow, operation, lineage_root AS lineageRoot,
        lineage_parent AS lineageParent, lineage_hop AS lineageHop
      FROM coordination_claim_events
      WHERE work_item = ${workItem}
      ORDER BY sequence DESC
    `;
      return yield* decodedRows(rows, decodeClaimEvent);
    });

    const activeClaim = Effect.fn("ControlStoreCoordination.activeClaim")(function* (workItem: string) {
      const [latest] = yield* claimEvents(workItem);
      return latest?.claim ? { event: latest.event, claim: latest.claim } : null;
    });

    const ensureItem = Effect.fn("ControlStoreCoordination.ensureItem")(function* (workItem: string) {
      const rows = yield* sql`SELECT work_item FROM coordination_items WHERE work_item = ${workItem} LIMIT 1`;
      if (rows.length === 0) {
        return yield* coordinationError("refused", "source revision must be observed first", false);
      }
    });

    const readAttempts = Effect.fn("ControlStoreCoordination.readAttempts")(function* (workItem: string) {
      const rows = yield* sql`
      SELECT workflow, operation, outcome, at_millis AS atMillis,
        lineage_root AS lineageRoot, lineage_parent AS lineageParent, lineage_hop AS lineageHop
      FROM coordination_attempts
      WHERE work_item = ${workItem}
      ORDER BY sequence
    `;
      return yield* decodedRows(rows, (unknown) =>
        decoded("Attempt row", Schema.decodeUnknownResult(StoredAttempt)(unknown)).pipe(
          thenDecoded((row) =>
            decoded(
              "Attempt",
              Schema.decodeResult(AttemptRecord)({
                operation: { workflow: row.workflow, operation: row.operation },
                outcome: row.outcome,
                atMillis: row.atMillis,
                lineage: { root: row.lineageRoot, parent: row.lineageParent, hop: row.lineageHop },
              }),
            ),
          ),
        ),
      );
    });

    const readHandbacks = Effect.fn("ControlStoreCoordination.readHandbacks")(function* (workItem: string) {
      const rows = yield* sql`
      SELECT by, at_millis AS atMillis, note
      FROM coordination_handbacks
      WHERE work_item = ${workItem}
      ORDER BY sequence
    `;
      return yield* decodedRows(rows, (unknown) =>
        decoded("Handback row", Schema.decodeUnknownResult(StoredHandback)(unknown)).pipe(
          thenDecoded((row) => decoded("Handback", Schema.decodeResult(HandbackRecord)(row))),
        ),
      );
    });

    const decodePark = (row: typeof StoredPark.Type) =>
      decoded("Park reason", Schema.decodeResult(ParkReasonJson)(row.reason)).pipe(
        thenDecoded((reason) =>
          decoded("Park record", Schema.decodeUnknownResult(ParkRecord)(storedParkInput(row, reason))),
        ),
      );

    const readParks = Effect.fn("ControlStoreCoordination.readParks")(function* (workItem: string) {
      const rows = yield* sql`
      SELECT reason, workflow, operation, at_millis AS atMillis
      FROM coordination_parks
      WHERE work_item = ${workItem}
      ORDER BY sequence
    `;
      return yield* decodedRows(rows, (unknown) =>
        decoded("Park row", Schema.decodeUnknownResult(StoredPark)(unknown)).pipe(thenDecoded(decodePark)),
      );
    });

    const readProcessed = Effect.fn("ControlStoreCoordination.readProcessed")(function* (workItem: string) {
      const rows = yield* sql`
      SELECT admission.workflow AS workflow, revision.revision AS revision
      FROM trigger_admissions AS admission
      JOIN coordination_source_revisions AS revision
        ON revision.work_item = admission.work_item AND revision.revision = admission.revision
      WHERE admission.work_item = ${workItem} AND admission.processed = 1
      ORDER BY revision.sequence
    `;
      const processed = yield* decoded(
        "Processed source revisions",
        Schema.decodeUnknownResult(StoredProcessedRevisions)(rows),
      );
      return Object.fromEntries(
        Option.getOrElse(processed, () => []).map(({ workflow, revision }) => [workflow, revision]),
      );
    });

    const readRevision = Effect.fn("ControlStoreCoordination.readRevision")(function* (workItem: string) {
      const [unknown] = yield* sql`
      SELECT revision AS observed
      FROM coordination_source_revisions
      WHERE work_item = ${workItem}
      ORDER BY sequence DESC
      LIMIT 1
    `;
      if (unknown === undefined) return Option.none<SourceRevision>();
      const stored = yield* decoded(
        "Source revision",
        Schema.decodeUnknownResult(StoredObservedRevision)(unknown),
      );
      if (Option.isNone(stored)) return Option.none<SourceRevision>();
      return Option.some<SourceRevision>({
        observed: stored.value.observed,
        processed: yield* readProcessed(workItem),
      });
    });

    const readStackedOn = Effect.fn("ControlStoreCoordination.readStackedOn")(function* (workItem: string) {
      const [unknown] = yield* sql`
      SELECT pull_request AS pullRequest, head_branch AS headBranch, stack, closed_at_millis AS closedAtMillis
      FROM coordination_stacked_on
      WHERE work_item = ${workItem}
    `;
      if (unknown === undefined) return noStackedOn;
      const row = yield* decoded("Stacked on", Schema.decodeUnknownResult(StoredStackedOnRow)(unknown));
      if (Option.isNone(row)) return noStackedOn;
      const { closedAtMillis, ...stackedOn } = row.value;
      return { stackedOn, stackedOnClosedAtMillis: closedAtMillis };
    });

    const stackedOnIn = Effect.fn("ControlStoreCoordination.stackedOnIn")(function* (workspace: WorkspaceId) {
      const rows = yield* sql`
      SELECT work_item AS workItem, pull_request AS pullRequest, head_branch AS headBranch, stack,
        closed_at_millis AS closedAtMillis
      FROM coordination_stacked_on
    `;
      const records = yield* decodedRows(rows, (row) =>
        decoded(
          "Stacked on row",
          Schema.decodeUnknownResult(StoredStackedOn)({
            workItem: row.workItem,
            stackedOn: row,
            closedAtMillis: row.closedAtMillis,
          }),
        ),
      );
      return Arr.getSomes(records.map(stackedOnRecordIn(workspace)));
    });

    const read = Effect.fn("ControlStoreCoordination.read")(function* (ref: WorkItemRef) {
      const workItem = keyOf(ref);
      const [claims, attempts, handbacks, parks, revision, stacked] = yield* Effect.all(
        [
          claimEvents(workItem),
          readAttempts(workItem),
          readHandbacks(workItem),
          readParks(workItem),
          readRevision(workItem),
          readStackedOn(workItem),
        ],
        { concurrency: 1 },
      );
      const [latest] = claims;
      const claimHistory = claims.flatMap(({ claim }) => (claim === null ? [] : [claim]));
      const [latestClaim] = claimHistory;
      return {
        claim: latest?.claim ?? null,
        claims: claimHistory,
        latestClaimAtMillis: latestClaim?.claimedAtMillis,
        latestClaimOperation: latestClaim?.operation,
        attempts,
        handbacks,
        parks,
        revision: Option.getOrNull(revision),
        ...stacked,
      } satisfies CoordinationLedger;
    });

    const applyStackSelection = (workItem: string, selection: StackSelection | undefined) =>
      selection === undefined
        ? Effect.void
        : StackSelection.match(selection, {
            StackedOn: (top) => sql`
      INSERT INTO coordination_stacked_on (work_item, pull_request, head_branch, stack)
      VALUES (${workItem}, ${top.pullRequest}, ${top.headBranch}, ${top.stack})
      ON CONFLICT (work_item) DO UPDATE SET
        pull_request = excluded.pull_request,
        head_branch = excluded.head_branch,
        stack = excluded.stack,
        closed_at_millis = CASE
          WHEN coordination_stacked_on.pull_request = excluded.pull_request
          THEN coordination_stacked_on.closed_at_millis
        END
    `,
            BaseBranch: () => sql`DELETE FROM coordination_stacked_on WHERE work_item = ${workItem}`,
            Wait: () => Effect.void,
          });

    const claim = Effect.fn("ControlStoreCoordination.claim")(function* (
      ref: WorkItemRef,
      record: Claim,
      stackSelection?: StackSelection,
    ) {
      const workItem = keyOf(ref);
      yield* ensureItem(workItem);
      if ((yield* activeClaim(workItem)) !== null) {
        return yield* coordinationError("claim-held", "item already has an active Claim", false);
      }
      yield* sql`
      INSERT INTO coordination_claim_events (
        work_item, action, by, claimed_at_millis, workflow, operation,
        lineage_root, lineage_parent, lineage_hop
      ) VALUES (
        ${workItem}, 'claim', ${record.by}, ${record.claimedAtMillis},
        ${record.operation.workflow}, ${record.operation.operation}, ${record.lineage.root},
        ${record.lineage.parent}, ${record.lineage.hop}
      )
    `;
      yield* applyStackSelection(workItem, stackSelection);
    });

    const release = Effect.fn("ControlStoreCoordination.release")(function* (
      ref: WorkItemRef,
      expected: Claim,
    ) {
      const workItem = keyOf(ref);
      const active = yield* activeClaim(workItem);
      if (active === null || !claimsMatch(active.claim, expected)) {
        return yield* coordinationError("stale-claim", "active Claim does not match expected Claim", false);
      }
      yield* sql`
      INSERT INTO coordination_claim_events (work_item, action, released_claim_sequence)
      VALUES (${workItem}, 'release', ${active.event.sequence})
    `;
    });

    const recordAttempt = Effect.fn("ControlStoreCoordination.recordAttempt")(function* (
      ref: WorkItemRef,
      record: AttemptRecord,
    ) {
      const workItem = keyOf(ref);
      yield* ensureItem(workItem);
      yield* sql`
      INSERT INTO coordination_attempts (
        work_item, workflow, operation, outcome, at_millis,
        lineage_root, lineage_parent, lineage_hop
      ) VALUES (
        ${workItem}, ${record.operation.workflow}, ${record.operation.operation}, ${record.outcome},
        ${record.atMillis}, ${record.lineage.root}, ${record.lineage.parent}, ${record.lineage.hop}
      )
    `;
    });

    const handBack = Effect.fn("ControlStoreCoordination.handBack")(function* (
      ref: WorkItemRef,
      record: HandbackRecord,
    ) {
      const workItem = keyOf(ref);
      yield* ensureItem(workItem);
      yield* sql`
      INSERT INTO coordination_handbacks (work_item, by, at_millis, note)
      VALUES (${workItem}, ${record.by}, ${record.atMillis}, ${record.note})
    `;
    });

    const park = Effect.fn("ControlStoreCoordination.park")(function* (ref: WorkItemRef, record: ParkRecord) {
      const workItem = keyOf(ref);
      yield* ensureItem(workItem);
      const reason = yield* Schema.encodeEffect(ParkReasonJson)(record.reason);
      yield* sql`
      INSERT INTO coordination_parks (work_item, reason, workflow, operation, at_millis)
      VALUES (
        ${workItem},
        ${reason},
        ${record.operation?.workflow ?? null},
        ${record.operation?.operation ?? null},
        ${record.atMillis}
      )
    `;
    });

    const observe = Effect.fn("ControlStoreCoordination.observe")(function* (
      ref: WorkItemRef,
      revision: string,
    ) {
      const workItem = keyOf(ref);
      const decodedRevision = yield* Schema.decodeEffect(TrimmedNonEmptyString)(revision);
      yield* sql`INSERT OR IGNORE INTO coordination_items (work_item) VALUES (${workItem})`;
      const inserted = yield* sql`
      INSERT OR IGNORE INTO coordination_source_revisions (work_item, revision)
      VALUES (${workItem}, ${decodedRevision})
      RETURNING revision
    `;
      return inserted.length === 0 ? "redelivered" : "moved";
    });

    const startOver = Effect.fn("ControlStoreCoordination.startOver")(function* (ref: WorkItemRef) {
      const workItem = keyOf(ref);
      if ((yield* activeClaim(workItem)) !== null) {
        return yield* coordinationError("claim-held", "item has an active Claim", false);
      }
      yield* Effect.forEach(
        itemRecordTables,
        (table) => sql`DELETE FROM ${sql(table)} WHERE work_item = ${workItem}`,
        { concurrency: 1, discard: true },
      );
    });

    const recordStackedOnClosed = Effect.fn("ControlStoreCoordination.recordStackedOnClosed")(function* (
      ref: WorkItemRef,
      pullRequest: number,
      atMillis: number,
    ) {
      const updated = yield* sql`
      UPDATE coordination_stacked_on
      SET closed_at_millis = ${atMillis}
      WHERE work_item = ${keyOf(ref)} AND pull_request = ${pullRequest} AND closed_at_millis IS NULL
      RETURNING work_item
    `;
      return updated.length === 0 ? "unchanged" : "changed";
    });

    const clearStackedOnClosed = Effect.fn("ControlStoreCoordination.clearStackedOnClosed")(function* (
      ref: WorkItemRef,
      pullRequest: number,
    ) {
      const updated = yield* sql`
      UPDATE coordination_stacked_on
      SET closed_at_millis = NULL
      WHERE work_item = ${keyOf(ref)} AND pull_request = ${pullRequest} AND closed_at_millis IS NOT NULL
      RETURNING work_item
    `;
      return updated.length === 0 ? "unchanged" : "changed";
    });

    const mapFailure = (cause: unknown) =>
      Schema.is(CoordinationError)(cause)
        ? cause
        : coordinationError("unavailable", cause instanceof Error ? cause.message : String(cause));
    const write = <A, E>(effect: Effect.Effect<A, E>) =>
      store.withWrite(effect).pipe(Effect.mapError(mapFailure));
    const safeRead = <A, E>(effect: Effect.Effect<A, E>) => effect.pipe(Effect.mapError(mapFailure));

    return {
      read: (ref: WorkItemRef) => safeRead(read(ref)),
      stackedOnIn: (workspace: WorkspaceId) => safeRead(stackedOnIn(workspace)),
      claim: (ref: WorkItemRef, record: Claim, stackSelection?: StackSelection) =>
        write(sql.withTransaction(claim(ref, record, stackSelection))),
      release: (ref: WorkItemRef, record: Claim) => write(release(ref, record)),
      recordAttempt: (ref: WorkItemRef, record: AttemptRecord) => write(recordAttempt(ref, record)),
      park: (ref: WorkItemRef, record: ParkRecord) => write(park(ref, record)),
      handBack: (ref: WorkItemRef, record: HandbackRecord) => write(handBack(ref, record)),
      observe: (ref: WorkItemRef, revision: string, _cause: Cause) => write(observe(ref, revision)),
      startOver: (ref: WorkItemRef) => startOver(ref).pipe(Effect.mapError(mapFailure)),
      recordStackedOnClosed: (ref: WorkItemRef, pullRequest: number, atMillis: number) =>
        write(recordStackedOnClosed(ref, pullRequest, atMillis)),
      clearStackedOnClosed: (ref: WorkItemRef, pullRequest: number) =>
        write(clearStackedOnClosed(ref, pullRequest)),
    };
  });

export const makeControlStoreCoordination = coordinationFromAuthority(makeControlStoreAuthority());

export const layer = Layer.effect(Coordination, makeControlStoreCoordination);
