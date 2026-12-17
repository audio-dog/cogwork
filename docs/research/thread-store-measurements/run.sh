#!/usr/bin/env bash
# Usage: docs/research/thread-store-measurements/run.sh [rounds] [work folder]
# The work folder gets about 3 GB of store files. Each configuration runs one time in each round,
# so a busy period of the machine changes each configuration and not only one of them. A result
# file holds one round, because a commit refuses a text file of more than 20,000 bytes.
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
rounds=${1:-5}
work=${2:-${TMPDIR%/}/cogwork-thread-measure}
results=$here/results
node=$root/node_modules/.bin/node

mkdir -p "$results" "$work"
rm -f "$results"/*.jsonl "$results/run-log.txt"
cd "$root/packages/engine" || exit 1

log() {
  echo "$(date +%H:%M:%S) load $(uptime | sed 's/.*averages*: //') | $*" >> "$results/run-log.txt"
}

measure() {
  local script=$1 out=$2
  shift 2
  "$node" --no-warnings --expose-gc --import tsx "src/thread-measure-$script.ts" "$@" \
    --dir="$work" --out="$results/$out.jsonl" > /dev/null 2>> "$results/run-log.txt" ||
    log "FAILED $script $*"
}

log "turn-bytes"
measure turn-bytes turn-bytes

for shape in harness engine; do
  log "long-thread $shape"
  measure long-thread long-thread "$shape" 1 10 50
  measure long-thread long-thread "$shape" 47 50 --snapshot-bytes=8000000 --snapshot-ms=86400000
done
log "long-thread harness, a new host for each turn"
measure long-thread long-thread harness 10 --turns-for-each-open=1

for round in $(seq "$rounds"); do
  log "open, round $round"
  for shape in harness engine; do
    for size in 1 10 50; do
      for mode in open open-no-snapshot read-last-turns; do
        measure open "open-round-$round" "$mode" "$work/thread-$shape-${size}mb.db"
      done
    done
    for size in 47 50; do
      measure open "open-round-$round" open "$work/thread-$shape-snapshot-8000000-${size}mb.db"
    done
    measure open delete delete "$work/thread-$shape-50mb.db"
  done
done

for options in "search" "no-search" "search" "search --page-rows=100"; do
  log "rebuild $options"
  read -ra arguments <<< "$options"
  measure rebuild rebuild "$work/thread-harness-10mb.db" 1000 "${arguments[@]}"
done

run_rounds() {
  local out=$1 count=$2
  shift 2
  for round in $(seq "$count"); do
    log "$out, round $round"
    for config in "$@"; do
      read -ra arguments <<< "$config"
      measure eight-threads "$out-round-$round" "${arguments[@]}" --round="$round"
    done
  done
}

# <journal> <synchronous> <threads> <load> <repeats> <stagger ms> [options]
run_rounds eight-threads "$rounds" \
  "wal normal 8 stream 1 13" \
  "wal full 8 stream 1 13" \
  "delete normal 8 stream 1 13" \
  "delete full 8 stream 1 13" \
  "wal normal 8 stream 1 0" \
  "wal normal 1 stream 1 13" \
  "wal normal 16 stream 1 13" \
  "wal normal 8 agent 1 13" \
  "wal full 8 agent 1 13" \
  "delete full 8 agent 1 13" \
  "wal normal 8 stream 1 13 --drive-flush=checkpoint" \
  "wal normal 8 agent 1 13 --drive-flush=checkpoint" \
  "wal full 8 stream 1 13 --drive-flush=commit" \
  "wal normal 8 stream 1 13 --checkpoint-worker=plain" \
  "wal normal 8 stream 1 13 --checkpoint-worker=flush"

# The disk load writes some gigabytes in each run, so it gets fewer rounds.
run_rounds eight-threads-disk-load 3 \
  "wal normal 8 stream 1 13" \
  "wal normal 8 stream 1 13 --disk-load" \
  "wal normal 8 stream 1 13 --drive-flush=checkpoint" \
  "wal normal 8 stream 1 13 --disk-load --drive-flush=checkpoint" \
  "wal full 8 stream 1 13 --disk-load" \
  "delete full 8 stream 1 13 --disk-load" \
  "wal normal 8 stream 1 13 --disk-load --checkpoint-worker=plain"

rm -rf "$work"/disk-load-*
log "done"
