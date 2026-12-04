## Testing Decisions

**What makes a good test here:** it exercises a decided contract at its seam — command in, picture
out; inputs in, Plan or rejection out — and never asserts on internals (which table a row landed
in, which private function ran). The decisions above are behavioral promises; the tests restate
them as tables of cases. Filesystem behavior runs against real temp directories and real SQLite
files, not mocks — several decisions (atomic provision, tree scanning, fail-closed boot) are
precisely about what disk does.

Three seams, highest first:

1. **The daemon management contract.** Every act in ADR 0016's closed list, driven as a command
   through the RPC layer: assert the returned picture, the published `ControlStoreChanged` /
   `WorkspaceChanged` event, and the refuse-versus-accept axis (enumerable-in-memory faults refuse;
   disk-dependent faults accept and surface as diagnostics). Covers the deregister cascade, re-bind
   identity survival, the limits write order, install/uninstall against a temp provision root, and
   last-write-wins convergence. Prior art: the board-fold tests in the shared kernel, which already
   test this event-in, state-out shape.
2. **Run Plan resolution.** Given Control store rows, Authoring-tree contents, and an Operation
   Definition: assert the resolved Plan (members, projected names, embedded trace, Work Context
   split) or the rejection with **every** cause. ADR 0016 already fixed the harness: the engine's
   resolver and the shared kernel's ladder resolver are **tested against the same table** of
   scope-set cases, so one table of cases — the two families, the empty cells, the four conflict
   classes, offer-versus-enable, Authority-qualified duplicates — feeds both.
3. **The Control store boot loop.** Real database files: pending migration triggers the copy then
   migrates; a poisoned store fails closed (daemon serves RPC, dispatch stopped, evidence
   preserved); restore re-seeds; the generated migration module matches its committed SQL.

UI surfaces keep the prototype's existing component tests (PR #215), swapping placeholder fixtures
for the kernel fold and resolver at the AtomRpc seam — no new UI seam is introduced.
