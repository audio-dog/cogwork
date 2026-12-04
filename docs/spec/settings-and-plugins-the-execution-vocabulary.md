### The execution vocabulary ([#128](https://github.com/taylorfsteele/cogwork/issues/128))

One chain: **Workflow → Operation (+ Work Context) → Run Plan → Run.** A Workflow is a reusable
automation of Operations and Transitions; cogwork owns the graph today. An **Operation Definition**
is the engine-authored contract — behavior, defaults, required needs, Operating Instructions,
outcomes. **Operation Settings** are the scoped choices that configure it. **Operating
Instructions** (mandatory, engine-authored) are resolved separately from **Work Context** (the
work-specific facts for one Run). The **Run Plan** is the immutable, engine-validated resolution of
one Operation and its Work Context before dispatch; a **Run** executes one Plan. Retired: playbook,
playbook skill, lifecycle stage, run manifest.
