# The fixture of the Scenarios

[AGENTS.md](AGENTS.md) tells what an instance is and how to write a Scenario.

## Add an ability

An ability is one file `src/abilities/<name>.mjs` whose default export comes from `ability({ ... })`.
`startCogwork` takes each file of the folder, in the order of the names, so a new ability changes no
other file. `src/ability.mjs` holds the typedef of the six parts (`prepare`, `onStart`, `onWindow`,
`verbs`, `onReady`, `stop`) and of their `context`. `abilities/choose-folder.mjs` is the example.

- Each file of `abilities/` holds the typedef of its verbs. The typedefs `Cogwork`
  (`src/start-cogwork.mjs`) and `FakeGitHub` list the verbs that each test gets.
- An ability calls `context.cogwork.send`. It does not import `src/daemon-client.ts`: plain Node loads
  each ability, and it cannot load `@cogwork/contracts`.
- A fake takes each time from `now(file)` of `src/clock.mjs`. `file` is the variable
  `COGWORK_SCENARIO_CLOCK` in the environment of a fake that is a process.
- Keep the state of an ability for each `context.instance`: one process starts many instances.

- `makeProgram(instance, { name, kind, work })` of `src/system-calls.mjs` puts a program into the `PATH` of the
  instance. Its start is an entry of `cogwork.systemCalls()`. `addSystemCall(instance, entry)` adds a different
  entry. `src/caffeinate.mjs` is an example of a `work` file. Add a new `work` file to `knip.json`.
- `startCogworkCommand(instance, args, options)` of `src/abilities/command.mjs` runs `cogwork` in the part `prepare`,
  where no host answers. `startCommand(file, args, options)` of the same file starts any program with the same handle.
- `src/system-calls-preload.mjs` replaces the calls of Electron before the first script of the app. When the app
  uses a new call that leaves the window, replace it there.

## Write a test with an instance

A test of this package that needs the running app has the file name `<name>.instance.test.ts`.

```sh
pnpm --filter @cogwork/desktop build                  # the tests use this build
pnpm --filter @cogwork/scenarios instance-tests       # run only these tests, one file at a time
```

The script `test` leaves them out: its CI job has no built app and no display.

```ts
it.live("answers the folder dialog", () =>
  Effect.gen(function* () {
    const cogwork = yield* acquireCogwork<ChooseFolderVerbs>();
    yield* Effect.promise(() => cogwork.chooseFolder("/tmp"));
  }),
);
```

- `acquireCogwork(options)` gives the object `cogwork` of a Scenario, without `capture` and `step`. The
  instance stops when the Scope closes. A Scenario gives the same options with
  `test.use({ cogworkOptions: { ... } })`.
- A test can read the window (`cogwork.window`), the files of the instance (`cogwork.dataFolder`), the
  daemon, and the main process: `applicationOf(cogwork)` of `src/start-cogwork.mjs` gives the
  `ElectronApplication` of Playwright, and `evaluate` runs in the main process. Its `process.env` is
  the environment of the instance. A Scenario does what a person does, so it does not use `applicationOf`.
- `daemonClient(cogwork.dataFolder)` of `src/daemon-client.ts` reads an RPC that gives a stream. Its
  connection closes with the Scope.
- `daemonEnvironment(cogwork.dataFolder)` of `src/daemon-environment.mjs` reads the variables of the daemon process.
- Use one instance for the file where you can. The CI job has 15 minutes.
- Put code that needs files, processes or HTTP in a `.mjs` module beside the test: the Effect lint rules
  apply to `.ts` files.
