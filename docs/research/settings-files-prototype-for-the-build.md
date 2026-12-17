# Prototype: the settings files. For the build, and what is not verified

A part of [the result note of the prototype](settings-files-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## For the build

- A key with an identity: the family and the field have no dot, and the schema of the identity has
  no check.
- The schema of a file changes when the list of known identities changes.
- The Project file has no `$schema` key that each person can load. A person gets no completion in
  it until Cogwork publishes its schemas at a URL. That is a later decision, and nothing here
  depends on it.
- The watch of the prototype writes a debug log when `fs.watch` fails, and then it is silent. The
  build must give that failure as data, as it gives a fault of a file.
- `jsonc-parser` has a UMD entry as its default. A bundle for Node needs the `module` entry.
- `vscode-json-languageservice` is a dependency of the tests only.

## Not verified

- **Windows.** No case ran there.
- **The VS Code app, and each other editor.** The proof is the JSON language service as a library,
  with the settings that VS Code gives it [S]. Zed, a JetBrains editor and Neovim did not run.
- **A real editor other than Vim.** A save by rename and a save with a backup are functions of the
  test, which make the same calls on the disk.
- **A network drive, and a folder that Docker shares.**
- **Many Projects.** A Project has up to 5 watches. No test ran with more than one Project.
- **A save of the person between the read and the write of the daemon.** The daemon reads the file
  again before each write, so the time for this is small. No test makes it [I].
- **The default of the release-age gate of pnpm 12.16.1.** `pnpm-workspace.yaml` sets no value. The
  install passed [R], and the version is 30 months old.
