# Contracts glossary: Harness contract

Part of the [contracts glossary](./GLOSSARY.md).

**Harness**:
A coding agent (Cursor, Claude Code, …) the control plane drives to do work in a checkout, identified by a branded `HarnessName`. A harness bundles its own model access and tools.
_Avoid_: Model, provider, target (that word belongs to sync)

**Harness-owned authentication**:
The credentials an external CLI harness owns and resolves from its host installation, such as a Codex CLI `codex login`. Cogwork selects and launches the harness but does not copy, store, refresh, or fall back from those credentials.
_Avoid_: Provider key, Cogwork login, harness fallback
_Note (2026-12-16)_: ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md) changes the target: a Harness has one or more **Harness accounts**. Cogwork still does not copy, store or refresh a credential of Claude Code or Codex. A Cursor account is an API key in the Credential store. A change to the **Fallback model** is a choice of the person, not a fallback of the authentication. This entry describes the code on `main` and changes with the build.

**Harness account**:
One sign-in of one Harness on this machine, with its label and its settings. A Harness has one or more, and the first one uses the sign-in of the installed CLI. A Model selection names the account, the model and the model options, so the account gives the Harness. The usage limits and the **Usage state** belong to an account. See ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md). The code on `main` has one sign-in for each Harness, and it changes with the build.
_Avoid_: Harness instance, provider, provider instance, profile (a Settings profile is a Scope), Connection (that is a system that a Cogwork Tool reaches)

**Usage state**:
For one **Harness account** and one model: has usage, no usage left until a time, or not known. "Not known" counts as "has usage". A usage limit is a problem of a shared thing, and its reset time is its end: a Run that needs the account waits, and it is not a Park. See ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md).
_Avoid_: Budget (a Request budget and the daily budget are different things), quota, rate limit (a short limit that the Harness retries)

**Fallback model**:
The Model selection that a new chat thread uses, and that a thread or a Run can change to, when its own Model selection has no usage left. There is one, as a setting for the machine. A Run changes to it only when the switch "Runs use the fallback model" is on, and that switch is off by default. See ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md).
_Avoid_: Harness fallback, authentication fallback (Cogwork has neither: see **Harness readiness**), the `fallbackModel` setting of Claude Code (that is for a model that the API rejects)

**Harness option catalog**:
The controlled model and option choices one Harness offers: checked-in managed data shipped by that Harness's package, never a runtime observation (ADR 0024). Generated catalogs record the CLI version they were generated against; manually managed catalogs need no invented generator version. Provenance has one value, `managed`. An unsupported option is absent, and a saved choice missing from the current catalog is stale rather than free-form input.
Composite native model ids also publish their normalized selections as the validity oracle for clients that must disable sparse option combinations.
Clients read every registered Harness's catalog through `GetHarnessCatalogs`. That query reads managed data only and never waits on Harness readiness.
_Avoid_: Model catalog, settings, arbitrary option, probed catalog

**Option descriptor**:
The declaration on one catalog model of one selectable axis: a select with its permitted values, or a boolean. Descriptors are what clients render and what validation checks; a model with no descriptors is opaque and offers only itself.
_Avoid_: Setting (that is the saved choice), flag, capability

**Canonical option id**:
The shared name for an option axis more than one Harness has: `effort`, `speed`, `context`. Only the axis name unifies — each catalog keeps its own native value list. A Harness-specific axis keeps its own id.
_Avoid_: reasoningEffort, fastMode, per-Harness synonyms for a shared axis

**Model options**:
The saved option selections (`id` → value pairs) of one Operation, stored and cleared atomically with its model: options mean nothing apart from the model they modify. Each Harness translates them to its native form at dispatch. Replaces the retired standalone effort setting.
_Avoid_: Effort setting (retired), model suffix, traits (the desktop menu, not the data)

**Model level**:
The named capability a role or operation asks of its model — `light`, `standard`, or `deep` — instead of a vendor model name. `light` is the cheapest capable model on whatever Harness runs it; `standard` is the Run's own model or the tool's default, rendered as omission where the tool inherits by omitting; `deep` is the reasoning escalation, named and unused. The level is the only model vocabulary a role definition or instruction may use; the mapping to a Harness-native value lives with whoever projects the role: the sync toolkit, whose tier of the same three words this names, and the Harness adapter for a projected Subagent (Claude Code, Codex, and the provider runner each keep a `light` and `deep` table; `standard` runs on the parent Run's model). See ADR 0028.
_Avoid_: Tier (sync's word for its rendering mechanism), pinned model, vendor alias (`sonnet`, `haiku` — those are one Harness's native values), `fast` / `default` / `powerful` (sync's retired tier names), level (bare — that word belongs to where an Operation setting is written)

**Harness readiness**:
An observation of one Harness's installation, compatible version, and selected authentication binding on the current Runtime host. It can block a Run when negative but never guarantees that a later launch will succeed, and it never selects a fallback Harness or authentication mode.
`GetHarnessReadiness` reads the daemon's cached observations. Probe completion publishes the replacement cache through `HarnessesChanged`; neither read path runs a probe.
_Avoid_: Health check, launch guarantee, availability fallback

**Harness state**:
The single conclusion **Harness readiness** folds to for a person: ready, not installed, unsupported version, not signed in, unavailable, or unknown. The engine folds it once, so every client shows the same answer instead of re-deriving one from the four observed axes. Its `NotSignedIn` case carries the **Harness sign-in** command when the Harness declares one.
_Avoid_: Status, health, readiness (that is the observation this folds)

**Harness sign-in**:
The one command that establishes a Harness's own login — `codex login`, `claude auth login` — declared by the adapter that owns that Harness. Cogwork never runs it and never stores what it produces: the credential is **harness-owned**, so this is something a person is shown, not something the product does. Absent for a Harness that verifies its login during the native launch instead.
_Avoid_: Login flow, credential prompt, authenticate action
_Note (2026-12-16)_: ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md) changes the target: Cogwork starts the sign-in of the CLI itself, with the folder of the **Harness account**. It still stores nothing that the sign-in makes. This entry describes the code on `main` and changes with the build.

**Harness test set**:
The cases that each Harness adapter must pass. One list serves the three adapters, and each capability that an adapter declares has a case in it. A test that needs no Harness is not in the set: it is a test of its module. See ADR [0072](../../docs/adr/0072-each-harness-adapter-passes-one-test-set-and-a-recording-is-the-proof-of-a-live-run.md).
_Avoid_: Conformance suite, contract tests, Scenario (that is a test that drives the built app)

**Case**:
One member of the **Harness test set**. It has one definition and two ways to run: a **Live run**, and a replay of its **Recording**. Its check reads a fact of the Harness, not the text of the agent.
_Avoid_: Scenario, live probe, measurement (a rate that a live run reports; it cannot fail)

**Recording**:
A file that holds each message between Cogwork and one Harness in a **Live run**, in the two directions, with the time of each message. It is written only when the **Case** passes, so it is the proof of that pass. Its first line names the Harness, the case, the date, the version of the thing that the replay replaces, and its origin: `recorded`, or `written` by a person for a state that nobody can cause on request.
_Avoid_: Fixture, transcript (that is the conversation of a thread), cassette, replay (a verb only)

**Fake Harness CLI**:
The program that replays a **Recording** in place of a real Harness. For Claude Code and Codex it is a program with the name of the CLI. For Cursor it is the program of Cogwork that imports the SDK, with the replay in place of the SDK. A test and a Scenario use the same one.
_Avoid_: Mock, stub, Replay runner (a measurement tool of the performance glossary, which goes with the rework)

**Live run**:
A run of **Cases** on the real Harness, with a real sign-in and real model calls. It happens only when a feature is built or changed. No test suite, no Scenario and no CI job makes one.
_Avoid_: Live probe, live test, end-to-end test
_Note (2026-12-18)_: A live run of a journey is a second kind of live run. A journey is one long Scenario that goes through many features. The command `pnpm scenarios:live` runs one Scenario file on one real Harness, with the sign-in of the person. An agent starts it when the last feature of the journey merges. The last sentence of the definition stays true for `pnpm scenarios` and for CI: only that command gives a Scenario file a real Harness. See `packages/scenarios/live-run.md`.

**Operation result**:
The tagged, Effect-Schema-defined value an operation returns through the harness stream. For a Workflow Operation the engine derives the schema from the published Operation, with no unions and no optional fields: a summary, the `stuck` flag, and one element — or, for a **fan-out**, a list of elements — each holding its answers, its agent inputs, and, when an action takes its Workspace from the agent (see **Question**), a Workspace. One engine module accepts the result from the final `structured-output.complete` Harness event, or gives a **Refused result**. For a Harness whose structured output is prompt-and-parse, the module reads the agent's text (`raw`) and accepts exactly one JSON object, with a markdown fence or prose around it; it never decodes the object that the adapter repaired. For a native Harness, it decodes the event's `object`. After a refusal that the result is not JSON or does not match the schema, the next attempt resumes the refused attempt's **Session**, and its work request is the refusal's agent text: send the result again and do no other work unless an issue needs it. That resumed Run is a usual attempt, so the attempt limit still applies. A refusal of another kind does not resume the Session.
_Avoid_: Footer, sentinel, disposition line, text protocol
_Note (2026-12-10)_: ADR [0053](../../docs/adr/0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) changes the target: a Harness does not force the result at the end of a turn, and the agent gives the result with a Tool call. This entry describes the code on `main` and changes with the build.
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) decides the carrier: the agent gives the result of a Run with the `result` Tool, which checks the value in the call. A thread that a parent agent started gives its result in the same way. The `stuck` flag, the answers and the agent inputs go.

**Operating-instructions package**:
The Operation-owned instruction document and supporting resources carrying its mandatory Operating Instructions. It is supplied explicitly to every Harness through an instruction-specific content and resource path outside the driven worktree; `SKILL.md` and Skill paths are reserved for real Skills. The engine ships the default packages, an Operation in a Workflow document names one by name, and a Workspace may replace it whole with an operator-authored package in its private overlay tree (`~/.cogwork/workspaces/<WorkspaceId>/operating-instructions/<name>/`); a replacement that is present but has no readable, non-empty `INSTRUCTIONS.md` fails the Run rather than falling back. Either source stays mandatory, last and highest in the instruction ladder, and is never a contribution (ADR 0019).
_Avoid_: Skill, `SKILL.md`, playbook skill, MCP server

**Harness event**:
The whole AG-UI event a harness run streams, carried inside a stable envelope rather than curated down to a fixed set of fields. A handful of fields are named because our folds and clients read them (text delta, tool call id/name, result, session id, usage, finish reason); every other key the harness emits — tool-call input, reasoning deltas, correlation ids, per-turn cost, and AG-UI fields we don't name yet — rides along instead of being dropped at decode. The engine persists these as run events and republishes them as run activity. Supported external file changes use the shared `sandbox.file.diff` custom event before persistence, so owned and external Runs feed the same client contract. The provider runner emits AG-UI natively; cursor-acp maps its ACP stream best-effort. `SUBAGENT_STARTED`, `SUBAGENT_FINISHED`, and `SUBAGENT_ERROR` are named events. A Subagent child's events carry its `subagentRunId`, and `agUiIsSubagentEvent` is the one test a reader uses to keep a child event out of the parent's text.
_Avoid_: Message, token, curated event (the point is that it is not curated)

**Correlation ids**:
The stable ids a client uses to thread streamed deltas back into one message or one tool call — `threadId`, `messageId`, `toolCallId` — lifted out of the harness event into the run-activity envelope so a consumer can group activity without re-parsing the whole payload. Distinct from our `RunId`, which identifies the local execution, not a span inside it.
_Avoid_: Run id (that's the execution), message id alone (there are several)
