# Settings files prototype

PROTOTYPE for [issue 1738](https://github.com/audio-dog/cogwork/issues/1738). Not for merge.
The report is `docs/research/settings-files-prototype.md`.

## Run

```sh
pnpm --filter @cogwork/settings-prototype typecheck
pnpm --filter @cogwork/settings-prototype test
```

## Run the proofs of the watch on a second operating system

The proofs run with no test runner from one bundled file. Run these commands in this folder.

```sh
ESBUILD=$(ls -d ../../node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
BANNER='import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);'
OUT=$(mktemp -d)
$ESBUILD src/watch-probe-main.ts --bundle --platform=node --format=esm --main-fields=module,main --banner:js="$BANNER" --outfile=$OUT/watch-probe.mjs
$ESBUILD src/proof-loop-main.ts --bundle --platform=node --format=esm --main-fields=module,main --banner:js="$BANNER" --outfile=$OUT/proof-loop.mjs
```

`--main-fields=module,main` is necessary: the default entry of `jsonc-parser` is a UMD file, and a
bundle of it fails at start.

On this machine:

```sh
node $OUT/watch-probe.mjs
node $OUT/proof-loop.mjs "a deleted file, and then a new file" 40
```

On Linux, in a container. The files go to the file system of the container, because a folder that
Docker shares from macOS does not give inotify events as a Linux disk does.

```sh
docker run --rm -v $OUT:/probe:ro node:24-bookworm-slim sh -c 'apt-get update -qq && apt-get install -y -qq git vim >/dev/null && cp /probe/*.mjs /root/ && cd /root && node watch-probe.mjs'
```

## The files

| File                                   | What it holds                                                           |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `src/setting-definition.ts`            | The Setting definition, the key with an identity, and the table checks. |
| `src/setting-definitions.ts`           | The 13 definitions of the prototype.                                    |
| `src/setting-resolution.ts`            | The function that gives the value of a setting and its source.          |
| `src/settings-json-schema.ts`          | The JSON Schema of each file.                                           |
| `src/jsonc-text.ts`                    | The parse, and the set and the reset that keep the text of the person.  |
| `src/settings-file-watch.ts`           | The watch.                                                              |
| `src/settings-file-io.ts`              | The read, the write, and the copy of the last good values.              |
| `src/settings-store.ts`                | The settings store: the interface that the daemon gives.                |
| `src/watch-proofs.ts`, `src/*-main.ts` | The cases of the watch on a real disk.                                  |
| `src/editor-fixtures.ts`               | The JSON language service of VS Code, as a library.                     |
