# Workflow templates

Cogwork ships six Workflow templates. Each one has a GitHub form and a Linear form, and each form is
one Workflow document in `packages/engine/src/workflows/`: `template-<name>-github.md` and
`template-<name>-linear.md`. The front matter holds the Triggers and the settings, and the body holds
the instructions.

A template ships only after its instructions ran with a real agent and it has a Scenario. The texts of
these files are not the texts to ship yet: they are the instructions that the engine uses
today, moved into the new form.

| Template          | Triggers of the GitHub form                                                                                                                                                                                              | Triggers of the Linear form                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Triage            | `github.issue-has-label` (`needs-triage`), `github.new-comment-from-person` (`needs-info`)                                                                                                                               | `linear.issue-has-label` (`needs-triage`), `linear.new-comment-from-person` (`needs-info`)                                                           |
| Implement         | `github.issue-has-label` (`ready-for-agent`), with the filters `github.issue-not-blocked` and `github.issue-has-no-open-pull-request`                                                                                    | `linear.issue-has-label` (`ready-for-agent`), with the filters `linear.issue-not-blocked` and `linear.issue-has-no-open-pull-request`                |
| Follow-up         | `github.pull-request-checks-failed`, `github.pull-request-conflicts-with-base`, `github.new-review-comment-from-person`, `github.new-finding-from-bot` (`cursor[bot]`)                                                   | The same as the GitHub form                                                                                                                          |
| Stacked implement | `github.issue-has-label` (`ready-for-agent`), with the filters `github.blockers-have-open-pull-requests` and `github.issue-has-no-open-pull-request`                                                                     | `linear.issue-has-label` (`ready-for-agent`), with the filters `linear.blockers-have-open-pull-requests` and `linear.issue-has-no-open-pull-request` |
| Stacked follow-up | `github.pull-request-checks-failed`, `github.pull-request-conflicts-with-base`, `github.pull-request-behind-merged-pull-request`, `github.new-review-comment-from-person`, `github.new-finding-from-bot` (`cursor[bot]`) | The same as the GitHub form                                                                                                                          |
| Granola to Issue  | `granola.note-generated`                                                                                                                                                                                                 | `granola.note-generated`                                                                                                                             |

The two follow-up templates have the same Triggers in the two forms, because the Trigger entries of a
pull request exist only for GitHub.

The Staleness sweep and the Slack review are not shipped.

Proves: WM-08
