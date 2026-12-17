### Pattern commands

- `thread.jump.1` to `thread.jump.9` are nine static ids. Each has its own row. The label template is "Thread: Jump: {n}". [S] `con/kb:10-20`, `KL:584-586`. The defaults are `mod+1` to `mod+9` with `!modelPickerOpen && isDesktop`. [S] `sh/kb:153-157`.
- `modelPicker.jump.1` to `modelPicker.jump.9` are nine static ids. The label template is "Model Picker: Jump: {n}". The defaults are `mod+1` to `mod+9` with `modelPickerOpen && isDesktop`. [S] `con/kb:23-33`, `KL:587-589`, `sh/kb:158-162`.
- `script.{id}.run` is the one pattern. The id has 1 to 24 characters and matches `^[a-z0-9][a-z0-9-]*$`. [S] `con/kb:7`, `:124-131`. The label template is "Run Script: {name}", where the name is the id in title case with spaces for `-`. [S] `KL:590-606`.
- A `script.*` command has no default. It has a row only when a rule exists. The row is in the group "Project scripts" with the badge "Project". [S] `KL:164-167`, `:288`.
- A command with no label in the table gets a label from its id: each part in title case, joined with ": ". [S] `KL:595`.

