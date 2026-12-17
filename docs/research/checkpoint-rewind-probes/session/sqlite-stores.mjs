// PROTOTYPE, not for a pull request. A durable `LogStore` and a durable
// `SessionIndexStore` on one SQLite file, with `node:sqlite` (`DatabaseSync`).
//
// It is a port of the memory reference stores of `@tanstack/ai-persistence`
// (`src/memory.ts`), with the tables of the earlier log store prototype
// (`thread_log_records`, `thread_log_owners`, `thread_log_offers`,
// `thread_log_snapshots`, `thread_log_hosts`, `thread_index`). The earlier
// stores are Effect code on the `SqlClient` of the Control store: they do not
// run in a driver script. Each method is synchronous inside, as the memory
// store is, so one call ends before the next one starts.
//
// The conformance suite of `@tanstack/ai-persistence` did not run on it.
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS thread_log_records (
  log_id TEXT NOT NULL, seq INTEGER NOT NULL, record TEXT NOT NULL,
  PRIMARY KEY (log_id, seq)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS thread_log_logs (
  log_id TEXT PRIMARY KEY, head INTEGER NOT NULL DEFAULT 0, first_seq INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0, affinity TEXT, lane_harness TEXT
);
CREATE TABLE IF NOT EXISTS thread_log_owners (
  log_id TEXT PRIMARY KEY, harness TEXT NOT NULL, owner_id TEXT NOT NULL, epoch INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, released INTEGER NOT NULL DEFAULT 0, wake_at INTEGER
);
CREATE TABLE IF NOT EXISTS thread_log_offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, log_id TEXT NOT NULL, input_id TEXT NOT NULL,
  record TEXT NOT NULL, offered_at INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0,
  UNIQUE (log_id, input_id)
);
CREATE TABLE IF NOT EXISTS thread_log_snapshots (
  log_id TEXT PRIMARY KEY, seq INTEGER NOT NULL, snapshot TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS thread_log_hosts (host_id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS thread_index (
  tenant_id TEXT NOT NULL, thread_id TEXT NOT NULL, updated_at REAL NOT NULL, entry TEXT NOT NULL,
  revision INTEGER NOT NULL, PRIMARY KEY (tenant_id, thread_id)
);
CREATE TABLE IF NOT EXISTS thread_index_revision (id INTEGER PRIMARY KEY CHECK (id = 1), last INTEGER NOT NULL);
INSERT OR IGNORE INTO thread_index_revision (id, last) VALUES (1, 0);
`;

function assertMs(name, value, allowZero) {
  const isValid = Number.isFinite(value) && (allowZero ? value >= 0 : value > 0);
  if (!isValid) throw new RangeError(`${name} must be ${allowZero ? "0 or more" : "more than 0"}.`);
}

/** The listeners of each log, shared by each store of this process on one file. */
const listenersByFile = new Map();

/**
 * `path`: the SQLite file. `persistence`: the module `@tanstack/ai-persistence`
 * that the host uses, for `NO_OWNER_EPOCH` and the error classes of the contract.
 */
export function openSqliteStores({ path, persistence }) {
  const { NO_OWNER_EPOCH, LogConflictError, LogTruncatedError, OwnershipLostError } = persistence;
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  const listeners = listenersByFile.get(path) ?? new Map();
  listenersByFile.set(path, listeners);

  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const now = () => Date.now();
  /** Each `append` call that wrote records, for the probe: its first position and its record types. */
  const batches = [];

  /** Run `fn` in one transaction: all of its writes, or none. */
  function atomic(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function notify(logId) {
    for (const listener of [...(listeners.get(logId) ?? [])]) {
      try {
        listener();
      } catch (error) {
        console.error("[sqlite-stores] log listener failed", error);
      }
    }
  }

  const logOf = (logId) =>
    get(
      "SELECT head, first_seq, deleted, affinity, lane_harness FROM thread_log_logs WHERE log_id = ?",
      logId,
    ) ?? {
      head: 0,
      first_seq: 1,
      deleted: 0,
      affinity: null,
      lane_harness: null,
    };
  const ensureLog = (logId) => run("INSERT OR IGNORE INTO thread_log_logs (log_id) VALUES (?)", logId);
  const ownerOf = (logId) => get("SELECT * FROM thread_log_owners WHERE log_id = ?", logId);
  const canWrite = (logId, epoch) => {
    if (logOf(logId).deleted === 1) return false;
    const owner = ownerOf(logId);
    if (owner === undefined) return epoch === NO_OWNER_EPOCH;
    return owner.epoch === epoch && owner.released === 0;
  };
  const assertOwned = (logId, epoch) => {
    if (epoch === NO_OWNER_EPOCH || !canWrite(logId, epoch)) throw new OwnershipLostError(logId, epoch);
  };
  const heldBy = (logId, ownerId, epoch) => {
    const owner = ownerOf(logId);
    return owner?.owner_id === ownerId && owner.epoch === epoch && owner.released === 0 ? owner : undefined;
  };
  const isPinnedElsewhere = (logId, affinity, at) => {
    const pin = logOf(logId).affinity;
    if (pin === null || pin === affinity) return false;
    return (get("SELECT expires_at FROM thread_log_hosts WHERE host_id = ?", pin)?.expires_at ?? 0) > at;
  };
  const pending = (logId) =>
    all(
      "SELECT input_id, record, offered_at FROM thread_log_offers WHERE log_id = ? AND consumed = 0 ORDER BY id",
      logId,
    );

  const log = {
    async append({ logId, seq, epoch, records, consumes = [] }) {
      if (records.length === 0 && consumes.length === 0) return;
      atomic(() => {
        if (!canWrite(logId, epoch)) throw new OwnershipLostError(logId, epoch);
        if (seq !== logOf(logId).head + 1) throw new LogConflictError(logId, seq);
        for (const inputId of consumes) {
          const changed = run(
            "UPDATE thread_log_offers SET consumed = 1 WHERE log_id = ? AND input_id = ? AND consumed = 0",
            logId,
            inputId,
          );
          if (changed.changes !== 1) {
            throw new TypeError(
              `Input ${JSON.stringify(inputId)} is not a pending offer of log ${JSON.stringify(logId)}.`,
            );
          }
        }
        const copies = records.map((record) => JSON.stringify(record));
        if (copies.some((copy) => copy === undefined)) throw new TypeError("A record cannot become JSON.");
        ensureLog(logId);
        copies.forEach((copy, index) =>
          run(
            "INSERT INTO thread_log_records (log_id, seq, record) VALUES (?, ?, ?)",
            logId,
            seq + index,
            copy,
          ),
        );
        run("UPDATE thread_log_logs SET head = ? WHERE log_id = ?", seq + copies.length - 1, logId);
        if (records.length > 0) {
          batches.push({
            seq,
            types: records.map((record) =>
              record.type === "harness.event"
                ? `event:${record.event.name ?? record.event.type}`
                : record.type,
            ),
          });
        }
      });
      notify(logId);
    },
    async read({ logId, after = 0, limit }) {
      const { first_seq: firstSeq } = logOf(logId);
      if (after < firstSeq - 1) throw new LogTruncatedError(logId, firstSeq);
      return all(
        "SELECT seq, record FROM thread_log_records WHERE log_id = ? AND seq > ? ORDER BY seq LIMIT ?",
        logId,
        after,
        limit ?? -1,
      ).map((row) => ({ seq: row.seq, record: JSON.parse(row.record) }));
    },
    subscribe({ logId, listener }) {
      const set = listeners.get(logId) ?? new Set();
      listeners.set(logId, set);
      set.add(listener);
      return () => {
        set.delete(listener);
      };
    },
    async acquireOwnership({ logId, harness, ownerId, ttlMs, affinity }) {
      assertMs("ttlMs", ttlMs, false);
      return atomic(() => {
        const at = now();
        const owner = ownerOf(logId);
        const isLive = owner !== undefined && owner.released === 0 && owner.expires_at > at;
        if (isLive && owner.owner_id !== ownerId) return null;
        if (isPinnedElsewhere(logId, affinity, at)) return null;
        if (isLive) {
          run("UPDATE thread_log_owners SET expires_at = ? WHERE log_id = ?", at + ttlMs, logId);
          return { epoch: owner.epoch };
        }
        const epoch = (owner?.epoch ?? NO_OWNER_EPOCH) + 1;
        const expired = owner !== undefined && owner.released === 0 && owner.owner_id !== ownerId;
        ensureLog(logId);
        run("UPDATE thread_log_logs SET deleted = 0 WHERE log_id = ?", logId);
        run(
          `INSERT INTO thread_log_owners (log_id, harness, owner_id, epoch, expires_at, released, wake_at)
           VALUES (?, ?, ?, ?, ?, 0, NULL)
           ON CONFLICT (log_id) DO UPDATE SET harness = excluded.harness, owner_id = excluded.owner_id,
             epoch = excluded.epoch, expires_at = excluded.expires_at, released = 0, wake_at = NULL`,
          logId,
          harness,
          ownerId,
          epoch,
          at + ttlMs,
        );
        return expired ? { epoch, expired: true } : { epoch };
      });
    },
    async renewOwnership({ logId, ownerId, epoch, ttlMs }) {
      assertMs("ttlMs", ttlMs, false);
      if (heldBy(logId, ownerId, epoch) === undefined) return false;
      run("UPDATE thread_log_owners SET expires_at = ? WHERE log_id = ?", now() + ttlMs, logId);
      return true;
    },
    async releaseOwnership({ logId, ownerId, epoch, wakeInMs }) {
      if (wakeInMs !== undefined) assertMs("wakeInMs", wakeInMs, true);
      if (heldBy(logId, ownerId, epoch) === undefined) return;
      run(
        "UPDATE thread_log_owners SET released = 1, wake_at = COALESCE(?, wake_at) WHERE log_id = ?",
        wakeInMs === undefined ? null : now() + wakeInMs,
        logId,
      );
    },
    async pinToWorkers({ logId, epoch, affinity }) {
      assertOwned(logId, epoch);
      ensureLog(logId);
      run("UPDATE thread_log_logs SET affinity = ? WHERE log_id = ?", affinity, logId);
    },
    async markHostAlive({ hostId, ttlMs }) {
      assertMs("ttlMs", ttlMs, false);
      run(
        `INSERT INTO thread_log_hosts (host_id, expires_at) VALUES (?, ?)
         ON CONFLICT (host_id) DO UPDATE SET expires_at = excluded.expires_at`,
        hostId,
        now() + ttlMs,
      );
    },
    async listLogsWithoutOwner({ limit, harnesses, affinity }) {
      const at = now();
      const logIds = new Set([
        ...all("SELECT log_id FROM thread_log_owners").map((row) => row.log_id),
        ...all("SELECT DISTINCT log_id FROM thread_log_offers WHERE consumed = 0").map((row) => row.log_id),
      ]);
      const due = [];
      for (const logId of logIds) {
        const owner = ownerOf(logId);
        const [firstPending] = pending(logId);
        const found = (reason, harness, dueAt) => ({ orphan: { logId, harness, reason }, dueAt });
        let orphan;
        if (owner !== undefined && owner.released === 0) {
          if (owner.expires_at <= at) orphan = found("expired", owner.harness, owner.expires_at);
        } else if (firstPending !== undefined) {
          orphan = found("offered", owner?.harness ?? logOf(logId).lane_harness, firstPending.offered_at);
        } else if (owner !== undefined && owner.wake_at !== null && owner.wake_at <= at) {
          orphan = found("wake", owner.harness, owner.wake_at);
        }
        if (orphan === undefined) continue;
        const isOtherHarness = harnesses !== undefined && !harnesses.includes(orphan.orphan.harness);
        if (isOtherHarness || isPinnedElsewhere(logId, affinity, at)) continue;
        due.push(orphan);
      }
      due.sort((left, right) => left.dueAt - right.dueAt);
      return due.slice(0, limit).map(({ orphan }) => orphan);
    },
    async offerInput({ logId, harness, inputId, record }) {
      const copy = JSON.stringify(record);
      const offered = atomic(() => {
        if (logOf(logId).deleted === 1) return "deleted";
        const previous = get(
          "SELECT record FROM thread_log_offers WHERE log_id = ? AND input_id = ?",
          logId,
          inputId,
        );
        if (previous !== undefined) return previous.record === copy ? "duplicate" : "conflict";
        run(
          "INSERT INTO thread_log_offers (log_id, input_id, record, offered_at) VALUES (?, ?, ?, ?)",
          logId,
          inputId,
          copy,
          now(),
        );
        ensureLog(logId);
        run(
          "UPDATE thread_log_logs SET lane_harness = COALESCE(lane_harness, ?) WHERE log_id = ?",
          ownerOf(logId)?.harness ?? harness,
          logId,
        );
        return "offered";
      });
      if (offered === "offered") notify(logId);
      return offered;
    },
    async listOfferedInputs({ logId }) {
      return pending(logId).map((row) => ({
        inputId: row.input_id,
        record: JSON.parse(row.record),
        offeredAt: row.offered_at,
      }));
    },
    async getSnapshot({ logId }) {
      const row = get("SELECT seq, snapshot FROM thread_log_snapshots WHERE log_id = ?", logId);
      return row === undefined ? null : { seq: row.seq, ...JSON.parse(row.snapshot) };
    },
    async putSnapshot({ logId, epoch, seq, version, state }) {
      assertOwned(logId, epoch);
      const { head, first_seq: firstSeq } = logOf(logId);
      if (seq > head || seq < firstSeq - 1) {
        throw new RangeError(
          `Snapshot position ${seq} of log ${JSON.stringify(logId)} is not from ${firstSeq - 1} to ${head}.`,
        );
      }
      run(
        `INSERT INTO thread_log_snapshots (log_id, seq, snapshot) VALUES (?, ?, ?)
         ON CONFLICT (log_id) DO UPDATE SET seq = excluded.seq, snapshot = excluded.snapshot`,
        logId,
        seq,
        JSON.stringify({ version, state }),
      );
    },
    async truncate({ logId, epoch, beforeSeq }) {
      assertOwned(logId, epoch);
      const snapshot = get("SELECT seq FROM thread_log_snapshots WHERE log_id = ?", logId);
      if (snapshot === undefined || snapshot.seq < beforeSeq - 1) {
        throw new RangeError(
          `Log ${JSON.stringify(logId)} has no snapshot at position ${beforeSeq - 1} or later, so it keeps the records before ${beforeSeq}.`,
        );
      }
      if (beforeSeq <= logOf(logId).first_seq) return;
      atomic(() => {
        run("DELETE FROM thread_log_records WHERE log_id = ? AND seq < ?", logId, beforeSeq);
        run("UPDATE thread_log_logs SET first_seq = ? WHERE log_id = ?", beforeSeq, logId);
      });
    },
    async deleteLog({ logId }) {
      atomic(() => {
        ensureLog(logId);
        run("DELETE FROM thread_log_records WHERE log_id = ?", logId);
        run("DELETE FROM thread_log_snapshots WHERE log_id = ?", logId);
        run("DELETE FROM thread_log_offers WHERE log_id = ?", logId);
        run(
          "UPDATE thread_log_logs SET head = 0, first_seq = 1, deleted = 1, affinity = NULL, lane_harness = NULL WHERE log_id = ?",
          logId,
        );
        run("UPDATE thread_log_owners SET released = 1, wake_at = NULL WHERE log_id = ?", logId);
      });
      notify(logId);
    },
  };

  // --- The session index ---
  const find = ({ tenantId = "", threadId }) =>
    get("SELECT entry, revision FROM thread_index WHERE tenant_id = ? AND thread_id = ?", tenantId, threadId);
  const write = (entry) => {
    run("UPDATE thread_index_revision SET last = last + 1 WHERE id = 1");
    const { last } = get("SELECT last FROM thread_index_revision WHERE id = 1");
    run(
      `INSERT OR REPLACE INTO thread_index (tenant_id, thread_id, updated_at, entry, revision)
       VALUES (?, ?, ?, ?, ?)`,
      entry.tenantId ?? "",
      entry.threadId,
      entry.updatedAt,
      JSON.stringify(entry),
      last,
    );
    return String(last);
  };
  const bySessionOrder = (a, b) =>
    b.updatedAt - a.updatedAt || Buffer.compare(Buffer.from(a.threadId), Buffer.from(b.threadId));
  const sessions = {
    async get(key) {
      const stored = find(key);
      return stored && JSON.parse(stored.entry);
    },
    async getVersioned(key) {
      const stored = find(key);
      return stored && { entry: JSON.parse(stored.entry), revision: String(stored.revision) };
    },
    async upsert(entry) {
      atomic(() => write(entry));
    },
    async upsertIf({ entry, revision }) {
      return atomic(() => {
        const stored = find(entry);
        const current = stored === undefined ? null : String(stored.revision);
        if (current !== revision) return { ok: false, reason: "conflict" };
        return { ok: true, revision: write(entry) };
      });
    },
    async list(options = {}) {
      // ponytail: the filters run in JavaScript. The earlier prototype has them in SQL.
      const { limit, cursor, parentThreadId, memberId, search, harness } = options;
      const split = cursor?.indexOf(":") ?? -1;
      if (cursor !== undefined && (split <= 0 || !Number.isFinite(Number(cursor.slice(0, split))))) {
        throw new Error(`Invalid session index cursor: ${cursor}`);
      }
      const after =
        cursor === undefined
          ? undefined
          : { updatedAt: Number(cursor.slice(0, split)), threadId: cursor.slice(split + 1) };
      const needle = search?.toLowerCase();
      const metadata = Object.entries(options.metadata ?? {});
      const matching = all("SELECT entry FROM thread_index WHERE tenant_id = ?", options.tenantId ?? "")
        .map((row) => JSON.parse(row.entry))
        .filter(
          (entry) =>
            (options.withArchived === true || entry.archived !== true) &&
            (parentThreadId === undefined || (entry.parentThreadId ?? null) === parentThreadId) &&
            (memberId === undefined || entry.members.some((member) => member.userId === memberId)) &&
            (needle === undefined || (entry.title?.toLowerCase().includes(needle) ?? false)) &&
            (harness === undefined || entry.harness === harness) &&
            metadata.every(([key, value]) => entry.metadata?.[key] === value) &&
            (after === undefined || bySessionOrder(after, entry) < 0),
        )
        .sort(bySessionOrder);
      const page = limit === undefined ? matching : matching.slice(0, limit);
      const last = page.at(-1);
      const hasMore = limit !== undefined && matching.length > limit && last !== undefined;
      return {
        entries: page,
        ...(hasMore ? { cursor: `${last.updatedAt}:${last.threadId}`, truncated: true } : {}),
      };
    },
    async delete({ tenantId = "", threadId }) {
      run("DELETE FROM thread_index WHERE tenant_id = ? AND thread_id = ?", tenantId, threadId);
    },
  };

  return {
    log,
    sessions,
    /** The rows of the log of `logId`, straight from the table: for the counts of the probe. */
    rows: (logId) =>
      all("SELECT seq, record FROM thread_log_records WHERE log_id = ? ORDER BY seq", logId).map((row) => ({
        seq: row.seq,
        record: JSON.parse(row.record),
      })),
    /** The `append` calls of this store object, in order. */
    batches,
    snapshotSeq: (logId) => get("SELECT seq FROM thread_log_snapshots WHERE log_id = ?", logId)?.seq,
    owner: (logId) => ownerOf(logId),
    close: () => db.close(),
  };
}
