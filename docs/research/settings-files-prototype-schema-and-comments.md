# Prototype: the settings files. The JSON Schema and a comment in a file

A part of [the result note of the prototype](settings-files-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## The JSON Schema

- **The identity part of the key must be `Schema.String` with no check [R].** With
  `Schema.NonEmptyString`, Effect gives `propertyNames` and one schema for all other keys, and the
  pattern is lost. The pattern from `Schema.String` is `^mcp\.[\s\S]*?\.enabled$`.
- **The family and the field of a key with an identity have no dot [R].** A table check fails when
  one has a dot, and when a fixed key is also a key of a family.
- **An editor completes a key only when the schema names it [R].** A pattern gives no completion.
  The schema function thus takes the identities that Cogwork knows, such as the paths of the
  Repositories of a Project, and makes each one a key. The prototype writes the schemas one time,
  at the start, with no identity. The build must write a schema again when the list changes.
- **`allowComments` and `allowTrailingCommas` are not JSON Schema [S].** The JSON language service
  of VS Code reads them from the schema of a file. The prototype adds them after
  `toJsonSchemaDocument`.
- **The daemon writes the schemas to `cache/schemas/` [R].** A new Settings file gets a `$schema`
  key with a path from the file, such as `../../cache/schemas/project-settings.schema.json`. The
  editor loads it [R in the library; S for `resolveRelativePath` in `jsonServer.ts` of VS Code,
  commit `0d17e861`].

## A comment in a `.json` file

VS Code gives a document with the language `json` an error for a comment, and a document with the
language `jsonc` no error [S, `jsonServer.ts` lines 406 to 407].

| File                                            | Result in the editor                                                                        | Label |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- | ----- |
| `.json`, no `$schema` key                       | "Comments are not permitted in JSON."                                                       | [R]   |
| `.json`, a `$schema` key that loads             | No error.                                                                                   | [R]   |
| `.json`, a `$schema` key that does not load     | The error for the comment, and an error for the schema.                                     | [R]   |
| `keybindings.json`, which is a list             | The error for the comment. A list cannot hold a `$schema` key.                              | [R]   |
| `keybindings.json`, with a `json.schemas` entry | No error, and the check of each rule. The person must add the entry to the editor settings. | [R]   |
| `.jsonc`, with a schema or with none            | No error for a comment. With no schema, a comma after the last key is a warning.            | [R]   |

The `$schema` key is sufficient for the two Settings files in the Data folder. It is not sufficient
for `keybindings.json`, and it is not sufficient for the Project file: that file is in Git, so its
`$schema` key cannot be a path on one machine, and Cogwork publishes no schema at a URL.

**The maintainer decided on 2026-12-17: the four files get the extension `.jsonc`.** The prototype
uses `settings.jsonc`, `keybindings.jsonc`, `projects/<ProjectId>/settings.jsonc` and
`.cogwork/settings.jsonc`. The `$schema` key stays in the files that the daemon makes, because it
gives the completion and the check of a value.
