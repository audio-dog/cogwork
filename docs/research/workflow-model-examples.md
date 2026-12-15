# The Workflow model of #1528, checked with example documents

This note is the check of the model that
[Grill: the Workflow model](https://github.com/audio-dog/cogwork/issues/1528) decided. The
resolution comment on that ticket has the decisions (WM-01 to WM-70).

The judge is not the design. Each Workflow that the Workflows spec must express is written here as
a document in the new form, and one schema decodes it. A second set of documents has what the model
must refuse.

Labels: **ran**, **read in source**, **inference**.

## What ran

`node docs/research/workflow-model-examples/check.mjs`, from the repository root, on Effect 4.2.1
and `yaml` 2.9.0 (ran, 2026-12-15).

- The check reads each document in `workflow-model-examples/valid/` and in
  `workflow-model-examples/refused/`.
- It divides the text into the YAML front matter and the body, and it decodes the two with one
  Effect schema. A key that the schema does not have is an error.
- It makes a check from each `result` schema with `SchemaRepresentation.fromJsonSchemaDocument`.
- For each Trigger `cogwork.run-ended`, it finds the Workflow that the Trigger names, and it checks
  each field of the match against the `result` schema of that Workflow.

The result: 18 documents, 3 result values, and 0 wrong verdicts.

## The documents that the model accepts

| Document                      | Form            | What it shows                                                                 |
| ----------------------------- | --------------- | ----------------------------------------------------------------------------- |
| `triage-github.md`            | Starts a Run    | A condition and an occurrence in one Workflow. It works in the Project folder |
| `implement-github.md`         | Starts a Run    | The filter "the issue has no open pull request" makes the work done           |
| `follow-up-github.md`         | Starts a Run    | Three conditions and two occurrences on a pull request                        |
| `stacked-implement-github.md` | Starts a Run    | The filter "the blockers have open pull requests", and the stack Tools        |
| `stacked-follow-up-github.md` | Starts a Run    | The condition "behind a merged pull request"                                  |
| `granola-to-issue-linear.md`  | Starts a Run    | One agent makes each issue. The Linear MCP server is required                 |
| `verify-a-pull-request.md`    | Starts a Run    | A new pull request and a new commit. Its own time limit and limit of Runs     |
| `review.md`                   | Starts a Run    | The chain Trigger, and a result with a field `verdict`                        |
| `correct-the-findings.md`     | Starts a Run    | The chain Trigger with a match: `verdict` is `changes-requested`              |
| `morning-summary.md`          | Sends a message | A schedule, a chat thread, and a new Session first                            |

The instructions in each document are short. They are not the instructions that Cogwork will ship:
the instructions of `main` are 15 KB to 20 KB for each agent (read in source), and the Workflows
spec decides the text.

## The documents that the model refuses

| Document                                              | The reason that the check gives                            |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| `a-transition.md`                                     | The key `transitions` is not in the schema                 |
| `message-with-a-harness.md`                           | A Workflow that sends a message has no setting of a Run    |
| `message-with-an-issue-trigger.md`                    | A Workflow that sends a message has only schedule Triggers |
| `started-by-on-a-schedule.md`                         | Only a GitHub Trigger says who can start a Run             |
| `no-instructions.md`                                  | The body is empty                                          |
| `a-chain-from-a-workflow-that-is-not-there.md`        | No Workflow has the name "Deploy"                          |
| `a-match-on-a-field-that-the-result-does-not-have.md` | The result of "Review" has no field "decision"             |
| `a-match-on-a-value-that-the-field-cannot-have.md`    | The field "verdict" cannot have the value "rejected"       |

The last three are not errors of the text. Each one depends on a second Workflow, so in Cogwork each
one is a Diagnostic that stops the Workflow, and the save is not refused.

## The value of a result

The check decodes three values against the `result` schema of `review.md`, as the `result` Tool
will. It accepts `{"verdict":"approved","findings":[]}`. It refuses `{"verdict":"maybe"}` and a
value with no `verdict` (ran).

## What the check found

- **The message for a wrong form is not good.** A Workflow that sends a message and has a `harness`
  gets the message "Expected no excess property at `sends-to`". The schema is a union of the two
  forms, and the decoder reports the first form. The build must select the form first, from the key
  `sends-to`, and then decode that form, so that the message names `harness` (inference).
- **`Schema.optionalKey` and `onExcessProperty: "error"`** give a closed document: a key of `main`,
  such as `transitions`, is an error and is not ignored (ran).
- **A JSON Schema that an author writes in YAML** becomes a check with one call (ran). The call is
  "best-effort" for some keywords of JSON Schema (read in source,
  `node_modules/effect/src/SchemaRepresentation.ts`). The check here uses `type`, `required`,
  `properties`, `enum` and `items`.

## What the check does not prove

- No Trigger fired, and no Run started. The check proves that the documents can be written and
  decoded. It does not prove a behaviour of the engine.
- The names of the fields are working names. The Workflows spec and
  [the editor prototype](https://github.com/audio-dog/cogwork/issues/1536) can change them.
- The write of the front matter from a form control of the editor did not run.
- The Linear forms of Triage, Implement and Follow-up are not here. They differ only in the entry
  names and in the instructions.
