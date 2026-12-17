# Prototype: the settings files. The watch, the edit and the copy

A part of [the result note of the prototype](settings-files-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## The watch

- **The watch is on the folder, not on the file [R].** A watch on a file follows the inode, and it
  sees nothing after a save by rename. The kind of an event has no meaning: Node reports a save in
  place as a rename also. An event is thus only a reason to read the file again.
- **A ladder of watches goes from a folder that exists to the file [R].** The Data folder and the
  Project folder exist. Each folder below can be absent, appear and go. A change at one level puts
  the watch of the next level in place again. FSEvents follows a path through a removed folder and
  inotify does not, and the ladder does not depend on that difference.
- **The daemon reads the file after the watch is in place [R].** The stream gives one tick at
  `onReady`, so no change is lost between the first read and the start of the watch. A spike
  measured `fs.watch` of Node on macOS: 0 of 420 changes had no event, from 0 ms to 500 ms after
  the call returned. The spike is not on the branch, because the design does not depend on it.
- **A symbolic link [R].** A person can keep `settings.jsonc` in another folder and put a link in
  its place. A save then changes the folder of the target, so the watch also watches that folder.
  A write of the daemon goes to the target, and the link stays [S, the code of the prototype; no
  test makes this write].
- **A debounce of 100 ms** joins the events of one save. The number is a choice, not a measurement.
- **The cases:** a new file; a save in place; a save by rename; a save that moves the old file to a
  backup; a save by Vim; a deleted file and then a new file; a file that does not parse and then
  its repair; `projects/` that does not exist yet; `.cogwork` that does not exist yet; a checkout
  and a pull of Git; a symbolic link.

## The edit that keeps the text

`Jsonc.modify` changes the value of a key that exists, and that part is correct [R]. It has three
defects [R, each one has a test that shows it]:

1. **A new key takes the comment at the end of the line of the last key.** This is the defect that
   ADR 0062 names.
2. **A removal of the first key removes the comments above the next key.**
3. **A removal of a later key removes the comment at the end of the line of the key before.**

The prototype corrects the three. It does not use `Jsonc.modify` for an insert or for a removal.
`jsonc-text.ts` (251 lines) finds the positions with `Jsonc.parseTree` and `Jsonc.visit`, and it
writes with `Jsonc.applyEdits`. It also keeps the tabs and the line ends of the file, changes the
last of two equal keys (the one that applies), and makes the object when the file is empty or holds
only a comment. `Jsonc.parse` returns a part of the value when the text has a fault, so the parse
function gives a value only when the list of faults is empty.

The cost to accept the defects is that Cogwork moves or deletes a comment of the person at a click
in Settings. ADR 0062 says "Cogwork never deletes what a person wrote", so the prototype corrects
them.

## The copy of the last good values

- **The place.** `cache/settings/machine.json`, `cache/settings/keybindings.json`, and
  `cache/settings/projects/<ProjectId>/project.json` and `project-file.json`. The copy is plain
  JSON of the values that parsed.
- **The daemon writes the copy only when the values change,** and it writes with a rename, so a
  reader never sees a part of the text [S, the code of the prototype].
- **A file that does not exist is not a fault [R].** The person removed each value: the defaults
  apply, and the daemon removes the copy.
- **A file that Cogwork cannot read** gives the fault "Cogwork cannot read the file" and the last
  good values [S, the code of the prototype; no test makes this failure].
- **A refused write puts the fault into the state first [R].** A test found that a caller got the
  refusal while the state had no fault yet, because the watch was later. The store now reads the
  file again before it refuses.

## The interface of the settings store

Two modules, and one seam between the daemon and the window.

- **`resolveSetting(definition, layers)` is a function with no effect.** It gives
  `{ value, source, offered, problems }`. The daemon and the window call the same function on the
  same data, so the window needs no request for a read.
- **The settings store** is the deep module of the daemon. Its interface: `snapshot` (the state of
  each file, with each later state as a stream), `get`, `set`, `reset`, `addKeybindingRule`, and
  `turnOn`. Behind it: the watch, the debounce, the parse, the copy of the last good values, the
  edit of the text, the write with a rename, and the JSON Schemas.
- **A write has one error type, `SettingsWriteRefused`,** with four reasons: `file-not-valid`,
  `value-not-valid`, `scope-not-permitted` and `unknown-project`. A read has no error: a problem is
  data.
- **The target of a write is the machine or one Project.** The Project file is not a target, so the
  type holds the rule that the daemon never writes it.
- **In the build, `turnOn` goes.** The "on" row is in the Control store (ADR 0069), and the
  prototype holds it in memory.
