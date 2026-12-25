# The rules of the build of the chat

This area has no feature. It holds the rows that say how the rework is built: the documents of the
direction, the packages and the modules, the checks of the structure, what goes and what stays, the
Data folder, and the research that the decisions come from. A person who uses the app sees almost none
of them. An agent that builds a ticket needs them to put its code in the correct place.

| File                         | Subject                                                   |
| ---------------------------- | --------------------------------------------------------- |
| This file                    | The documents of the direction, the form of a spec file   |
| [File 2](process-rules-2.md) | The packages, the modules and the checks of the structure |
| [File 3](process-rules-3.md) | What goes and what stays                                  |
| [File 4](process-rules-4.md) | The Data folder, the Thread store, and the open question  |
| [File 5](process-rules-5.md) | The research on Work items that waited                    |

The rules PD-24, CS-31, CS-32 and MA-301 are not in a part here: `pnpm decisions print` writes each one
into each build ticket.

## The documents of the direction

Ticket 1511 changed the documents to the chat-first direction. These rows are the record of each change.

<!-- decisions:rows PD-01, PD-02, PD-03, PD-04, PD-05, PD-06, PD-07, PD-08, PD-09, PD-10, PD-11, PD-12, PD-13, PD-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PD-01** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | `docs/agents/product.md` | Mission control, then the owned runtime, then chat ("Interactive sessions follow the runtime") | Rewritten. The chat is the main interface. A Workflow lets a Trigger start an agent with no person. The chat does not wait for the owned runtime. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-02** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | Technical disposition | "The engine constrains the model" | Removed. "The engine computes; the agent decides; Tools act" replaces it. "Models are for intelligence; the engine is for everything else" keeps its name and has a new body. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-03** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | ADR 0048 (new) | | The decision, what does not change, the open questions with the ticket that owns each one, and the rejected options. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-04** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | ADR 0007 | Inform and offer override, no gate | Note: this stands for a Run with no person. The chat is open on [Grill: what an agent may do, and what the person sees and controls](https://github.com/audio-dog/cogwork/issues/1524). | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-05** (decision, chat only, proof: document) | Document | Before | After | | --- | --- | --- | | ADR 0016 | "No queued Run", because steer and queue come after the owned runtime | Note: that reason is gone. [Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526) decides steer and queue. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-06** (decision, AFK, proof: document) | Document | Before | After | | --- | --- | --- | | ADR 0030, ADR 0035 | The engine owns each tracker write, from a frozen Action plan | Note: a write becomes a Tool. The mechanism stays until [Grill: Tools, and what replaces Output actions](https://github.com/audio-dog/cogwork/issues/1527) closes. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-07** (decision, AFK, proof: document) | Document | Before | After | | --- | --- | --- | | ADR 0042, engine ADR 0019 | MCP read tools only; a list of writes that a Run never makes | Note: the rule that they apply is removed, so each decision is open again on the ticket for what an agent may do. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-08** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | Engine ADR 0005 (MCP) | Relies on "writes stay with the engine" | Note: that boundary is reversed. The split "the engine assembles, the runner renders" stands. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-09** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | Engine ADR 0006 | The first-party runner is the default path, and a Harness session is second-class | Note: the Harnesses come first. The first-party runner stays a later capability. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-10** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | Engine ADR 0010 | Rejected a `codex app-server` client | Note: Codex moves to `codex app-server`. [Prototype the Codex adapter on codex app-server with the live turn](https://github.com/audio-dog/cogwork/issues/1520) owns the change. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-11** (decision, AFK, proof: document) | Document | Before | After | | --- | --- | --- | | `docs/spec/customizable-workflows*.md` | "Agents never write to a shared system"; the chat surface is out of scope | Banner on the index. The constraint is now "An agent writes to a shared system through a Tool". The out-of-scope line says that the chat is now the direction. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-12** (decision, chat only, proof: document) | Document | Before | After | | --- | --- | --- | | `docs/spec/desktop-shell-revamp*.md` | A chat-first home is out of scope | Banner on the index, and the line points to [Prototype: the app layout with chat as the home screen](https://github.com/audio-dog/cogwork/issues/1535). | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-13** (decision, shared, proof: structure-check) | Document | Before | After | | --- | --- | --- | | `docs/spec/next-phase-*.md` | Four parts that told the old direction and its roadmap | Deleted. The index and the Decision log stay. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-14** (decision, shared, proof: document) | Document | Before | After | | --- | --- | --- | | `apps/desktop/GLOSSARY-surfaces.md`, **Feed** | "It stays mission-control; there is no chat-first home" | The sentence is removed. The entry is provisional until the layout prototype closes. | · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The direction

These rows say what the product is and what its later parts are.

<!-- decisions:rows PD-15, PD-16, PD-17, PD-18, PD-19, PD-20, PD-21, PD-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PD-15** (decision, shared, proof: document) The identity stays "a productivity assistant for a software engineer". The chat and Workflows are its capabilities. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-16** (decision, AFK, proof: document) A Workflow can act on work that is not code. No design may assume that a Trigger is a tracker poll or that a Work item is an issue. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-17** (decision, AFK, proof: document) The north star stays: a meeting to a pull request with no human in the middle. It is the capstone of Workflows. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-18** (decision, shared, proof: document) The audience paragraph about non-coders stays as it is written. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-19** (decision, AFK, proof: document) The proactive layer stays, as Workflows that a real-world source starts. Feldspar stays its product reference. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-20** (decision, shared, proof: document) The owned runtime stays as a later capability. The chat does not wait for it. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-21** (decision, shared, proof: document) The name "mission control" leaves the direction. Its job stays: the app shows the agents that work with no person, and a person acts on the decisions that a Workflow cannot make alone. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-22** (decision, shared, proof: document) "The premise is still being proved" becomes "One part of the first hypothesis is retired": current models do not need the constraints, and the constraints stopped work that the agent could complete. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## What the change of the documents left

These rows are the limits of that change, and two questions that it gave to later tickets. Each question
has an assumption.

<!-- decisions:rows PD-23, PD-25, PD-26, AS-7902, PD-27, AS-7901 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PD-23** (decision, shared, proof: none, a scope line, nothing to build) ### Documents that stay The glossaries (except the Feed entry), `README.md`, `GLOSSARY-MAP.md`, and the other parts of the two specs describe the code on `main`. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-25** (decision, shared, proof: none, a scope line, owned by other tickets) The rule "Verification comes first" is not in these documents, because its tickets own it. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-26** (decision, chat only, proof: none, deferred) The old spec named the **Cogwork Bot** with the chat surface. The charting session did not decide it. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **AS-7902** (assumption, open, chat only, proof: none, a thing that the build does not make) PD-26 says that no session decided the Cogwork Bot, which posts in Slack about the state of Cogwork. The spec assumes that the build makes no Cogwork Bot. The other choice: the chat spec gets a feature for it. · Reason: No feature of the inventory is a bot, and DL-07 removes the Slack write actions. NO-01 and AU-06 tell the person what needs an answer. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **PD-27** (decision, shared, proof: none, deferred to the layout prototype and #1532) `README.md`, `GLOSSARY-MAP.md` and the desktop glossary name the desktop app "mission control". The layout prototype and [Grill: what the rework deletes, and the target code structure](https://github.com/audio-dog/cogwork/issues/1532) decide if that name stays. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
- **AS-7901** (assumption, open, shared, proof: document) PD-21 takes the name "mission control" out of the direction, and PD-27 leaves its use in `README.md`, `GLOSSARY-MAP.md` and the desktop glossary to two tickets that did not decide it. PD-23 keeps these documents as a description of the code on `main`. The spec assumes that the build ticket of TH-01, which puts the chat in the place of the Feed as the home screen (RD-908), changes the name in `README.md`, `GLOSSARY-MAP.md` and `apps/desktop/GLOSSARY.md`: they then say "the desktop app". Before that ticket, the documents do not change. The entry **Feed** of `apps/desktop/GLOSSARY-surfaces.md` goes with the ticket that deletes the Feed (RD-633). An ADR and an old spec keep the name, because they are records. The other choice: the documents keep "mission control" as the name of the desktop app. · Reason: It follows PD-21, and PD-24: the ticket that replaces a mechanism changes its documents. The two tickets that PD-27 names are closed, and no row of them has the name. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1511#issuecomment-7559901119)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The form of a spec file

This row says how the rows of one large feature go into more than one spec file.

<!-- decisions:rows CD-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CD-05** (decision, shared, proof: none, a rule of the decisions script; the tests of the script check it, and the proof scan does not read them) A `rows` part of a spec file can name an acceptance line or a row of the `bears` of a feature. `pnpm decisions print` then writes the words of that row in the `rows` part. Under each feature of the same spec, it writes one line for the file of the part, with a link and the IDs. So the rows of one large feature can be in more than one file, and each file stays below the limit of the commit hook (20,000 bytes). · Reason: The maintainer decided (2026-12-21): split in print, and keep the file limit for the spec files. `print` wrote a feature with each row of its `bears` as one block that no author could split: ST-03 was 54,000 bytes with 102 rows [R]. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537#issuecomment-7928515547)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
