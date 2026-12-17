# Prototype: the settings files

Date: 2026-12-17. Ticket:
[Prototype the settings files](https://github.com/audio-dog/cogwork/issues/1738).

**Purpose.** ADR 0062 and ADR 0069 depend on four library calls that did not run before: a JSON
Schema from the Setting definitions, a file watch, an edit that keeps the text of the person, and
the copy of the last good values. This prototype runs them.

**The code.** `packages/settings-prototype` on the branch `research/settings-files-prototype`. The
branch is not for merge. `README.md` in that folder has the commands. 71 tests pass, and the
typecheck passes. `oxlint` gives 102 errors of the code rules in that folder. They are not
corrected, because the code is not for merge: the build writes this code again under the rules.

**Where it ran.** macOS 26 (darwin arm64) with Node 22.23.1, and Linux arm64 in a container
(`node:24-bookworm-slim`, Node 24.20.0, on the file system of the container). Effect 4.2.1,
`jsonc-parser` 3.3.1, `vscode-json-languageservice` 5.7.2. Windows did not run.

**Labels.** **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The answer

Each of the four calls works. One decision changes: the four files that a person edits get the
extension `.jsonc`. One line of evidence in ADR 0062 changes: `jsonc-parser` has three defects, not
one, and the prototype corrects the three.

## The cases of the ticket

| #   | Case                                                                                         | Result                                                                                                                                                                                                                                                                              | Label    |
| --- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | `Schema.toJsonSchemaDocument` gives a JSON Schema for a flat object with dotted keys.        | Pass. `Schema.StructWithRest` of one `Schema.Struct` and one `Schema.Record` for each key with an identity gives `properties`, `patternProperties` and `additionalProperties: false`.                                                                                               | [R]      |
| 1   | An editor accepts it: completion of a key, and an error for a bad value.                     | Pass in the JSON language service of VS Code, as a library: completion of a key, completion of the fixed words, the title and the description on hover, an error for a bad value, for an unknown key and for a bad value of a key with an identity. The VS Code app was not opened. | [R], [I] |
| 1   | A key with an identity needs a pattern.                                                      | Pass, with one condition. See [the JSON Schema](settings-files-prototype-schema-and-comments.md).                                                                                                                                                                                   | [R]      |
| 2   | The watch sees a save in place, a save by rename, a deleted file and a new file.             | Pass. 11 cases, each one 40 times on macOS and 40 times on Linux: 0 of 880 runs failed. Vim ran as a real program.                                                                                                                                                                  | [R]      |
| 2   | The watch sees a Project folder in `projects/` that does not exist yet.                      | Pass. Also after a person removes `projects/` while the daemon runs.                                                                                                                                                                                                                | [R]      |
| 3   | A set and a reset keep the text of the person.                                               | Pass, with code of Cogwork for the insert and for the removal. The known defect is corrected, and two more defects of `Jsonc.modify` are corrected.                                                                                                                                 | [R]      |
| 4   | A file that does not parse: the last good values stay, the error has its line, and no write. | Pass. The fault has line 3 for a comma that is absent after line 2. A set is refused with the reason `file-not-valid`, and the text of the file is the same after it.                                                                                                               | [R]      |
| 4   | A restart gives the same values from the copy in `cache/`.                                   | Pass. The daemon part stops, the person breaks the file, and the daemon part starts again: the value is the last good value, and the fault has its line. With no copy, the defaults apply.                                                                                          | [R]      |
| 5   | A value that fails its schema: the next source applies, and the problem comes back as data.  | Pass. The result of a read holds `problems`, and each Settings file holds its list of problems for the Settings pages.                                                                                                                                                              | [R]      |
| 6   | The function that reads a setting gives the type of its definition, with no cast.            | Pass. `expectTypeOf` proves it for a set of fixed words, for a number or `"never"`, for a list of structs, for a text or `null`, and for a key with an identity. The prototype has no `as` on a value.                                                                              | [R]      |
| 7   | `jsonc-parser` passes the release-age gate.                                                  | Pass. Version 3.3.1 is from 2024-06-24. `pnpm install` passed, and `pnpm-workspace.yaml` got no `minimumReleaseAgeExclude` block.                                                                                                                                                   | [R]      |

## The points from the grill of the Project file

| Point            | Result                                                                                                                                                                                                                                                                                | Label |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| PF-01, PF-17     | The daemon watches the Project file and has no function that writes it. The watch saw the change at a checkout of a different branch, at a checkout of a branch with no Project file, and at a pull. It also saw a `.cogwork` folder that did not exist at the start.                 | [R]   |
| PF-08            | The key is `repository.<path>.ignored`. The first dot and the last dot of a key give the three parts, so the path can hold `.` and `/`. `repository.a.b/c.d.ignored` passes in Resolution, in the JSON Schema and in the editor. Git reads `branch.<name>.remote` with the same rule. | [R]   |
| PF-09, PF-11     | The definition of the Project actions has the mark `offer-to-import`. In the Project file, its list is never the value. The result of a read holds it in `offered`.                                                                                                                   | [R]   |
| PF-12            | The definition of a custom worktree command has the mark `offer-to-turn-on`. The value applies only while a row has the SHA-256 of its exact text. A change of one character turns it off. A table check fails when such a definition names a Scope that is not the Project input.    | [R]   |
| PF-04, PF-16     | A key that does not name the Project input Scope gives the problem `ScopeNotPermitted` with the key and the file, and the next source applies. The JSON Schema of the Project file does not have the key, so the editor shows an error for it.                                        | [R]   |
| PF-01, a comment | A `$schema` key removes the error for a comment only while the editor can load the schema. See [a comment in a `.json` file](settings-files-prototype-schema-and-comments.md).                                                                                                        | [R]   |

## Decisions that must change

| Decision                                    | Change                                                                                                                                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR 0062, the table "A file for each Scope" | `settings.json` becomes `settings.jsonc`, and `projects/<ProjectId>/settings.json` becomes `projects/<ProjectId>/settings.jsonc`.                                                       |
| ADR 0062, "App commands and keybindings"    | `keybindings.json` becomes `keybindings.jsonc`.                                                                                                                                         |
| ADR 0069, PF-01                             | `.cogwork/settings.json` becomes `.cogwork/settings.jsonc`.                                                                                                                             |
| ADR 0062, "Evidence"                        | `jsonc-parser` has three defects at an insert and at a removal, not one. Cogwork corrects them with its own code for the insert and for the removal. The four calls of this ticket ran. |

No other decision of ADR 0062 or of ADR 0069 changes.

## The parts

- [The JSON Schema, and a comment in a file](settings-files-prototype-schema-and-comments.md)
- [The watch, the edit that keeps the text, the copy of the last good values, and the interface of the settings store](settings-files-prototype-watch-edit-and-copy.md)
- [For the build, and what is not verified](settings-files-prototype-for-the-build.md)
