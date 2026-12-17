#!/bin/sh
# Usage: ./measure.sh <script.mjs> [case]
# Runs one probe in a new working folder and lists each file that changed in the
# working folder, in ~/.codex and in ~/.agents during the run.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
scratch=$(mktemp -d /tmp/cw1750-run.XXXXXX)
mkdir "$scratch/cwd"
touch "$scratch/marker"
sleep 1
PROBE_CWD="$scratch/cwd" node "$here/$1" ${2:+"$2"}
echo "--- files newer than the marker (working folder, ~/.codex, ~/.agents)"
find "$scratch/cwd" "$HOME/.codex" "$HOME/.agents" -newer "$scratch/marker" -not -type d 2>/dev/null || true
