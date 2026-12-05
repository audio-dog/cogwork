## Problem Statement

Setting up and steering cogwork's agents today means editing executable TypeScript. A workspace is
a committed `*.workspace.ts` file holding absolute personal paths, a credential's env-var name, a
harness choice, concurrency, and per-operation model settings — a shape only its author can safely
touch, and one a cloned repository could abuse. Personal rules reach agents through a hard-coded
path in one person's checkout. Skills live in a directory an external tool writes, with no way to
see which ones a Run will receive or why. The daemon's scheduler numbers have three rival
authorities — a CLI flag, an in-memory setting that dies with the process, and the workspace file —
so the desktop's settings rows silently revert on every restart.

There is no one place to answer: what will this Run be given, who turned it on, where did it come
from, and what happens when it is missing? A required input that is absent fails at launch, after
tokens are spent, instead of before dispatch. Nothing distinguishes a file you wrote from a file a
cloned repository shipped. And the desktop app and the CLI have no shared management contract, so
anything one changes the other cannot see.
