import { Claim, refOfKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import type * as SqlClient from "effect/sql/SqlClient";
import type * as SqlConnection from "effect/sql/SqlConnection";

import type { ActiveClaim } from "./coordination";
import {
  type DecodedClaimEvent,
  type RowDecoder,
  StoredClaimEvent,
  StoredActiveClaimEvent,
} from "./coordination-control-store-rows";

export const claimReads = (sql: SqlClient.SqlClient, { decoded, decodedRows }: RowDecoder) => {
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

  const activeClaimOf = Effect.fn("ControlStoreCoordination.activeClaimOf")(function* (
    row: SqlConnection.Row,
  ) {
    const event = yield* decoded(
      "Active Claim event",
      Schema.decodeUnknownResult(StoredActiveClaimEvent)(row),
    );
    if (Option.isNone(event)) return Option.none<ActiveClaim>();
    const { workItem } = event.value;
    const item = yield* decoded(
      "Active Claim work item",
      Result.fromNullishOr(refOfKey(workItem), () => workItem),
    );
    if (Option.isNone(item)) return Option.none<ActiveClaim>();
    const claim = yield* decodeClaim(event.value);
    return Option.map(claim, (claim): ActiveClaim => ({ item: item.value, claim }));
  });

  const activeClaimsBy = Effect.fn("ControlStoreCoordination.activeClaimsBy")(function* (claimant: string) {
    const rows = yield* sql`
      SELECT event.work_item AS workItem, event.sequence, event.action, event.by,
        event.claimed_at_millis AS claimedAtMillis, event.workflow, event.operation,
        event.lineage_root AS lineageRoot, event.lineage_parent AS lineageParent,
        event.lineage_hop AS lineageHop
      FROM coordination_claim_events AS event
      WHERE event.action = 'claim' AND event.by = ${claimant}
        AND event.sequence = (
          SELECT MAX(latest.sequence) FROM coordination_claim_events AS latest
          WHERE latest.work_item = event.work_item
        )
    `;
    return yield* decodedRows(rows, activeClaimOf);
  });

  return { claimEvents, activeClaim, activeClaimsBy };
};
