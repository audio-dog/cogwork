### 5.2 Exact identifiers

All from `@tanstack/ai-sandbox`.

| Identifier                                                                       | Kind       | Role                                                                                                                                   |
| -------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `defineWorkspace({ skills, plugins, instructions, secrets, ... })`               | function   | the one declaration site                                                                                                               |
| `skills?: Array<WorkspaceSkill>`                                                 | option key | "Guidance/config projected into the harness" (`workspace.d.ts`)                                                                        |
| `plugins?: Array<string>`                                                        | option key | "Harness plugin identifiers installed idempotently by each harness projector (e.g. `['@anthropic/plugin-foo']` for Claude Code)"       |
| `instructions?: string`                                                          | option key | "Natural-language instructions written to AGENTS.md (and symlinked as CLAUDE.md, GEMINI.md, etc.) inside the sandbox during bootstrap" |
| `secrets?: Secrets`                                                              | option key | typed `SecretRef` registry                                                                                                             |
| `agentSkill(name)`                                                               | builder    | `{ kind: 'agent-skill', name }`                                                                                                        |
| `gitSkill({ repo, secret?, into? })`                                             | builder    | `{ kind: 'git', ... }`                                                                                                                 |
| `mcpSkill(name, config)`                                                         | builder    | `{ kind: 'mcp', name, config }`                                                                                                        |
| `fileSkill({ path, content })`                                                   | builder    | `{ kind: 'file', path, content }`                                                                                                      |
| `WorkspaceSkill`                                                                 | union type | "A unit of agent guidance/config projected into the harness's native format"                                                           |
| `McpConfig`                                                                      | type       | `{ headers?: Record<string, string \| SecretRef \| BearerRef>, [key: string]: unknown }`                                               |
| `createSecrets(record)` / `bearer(ref)`                                          | functions  | secret refs and `Bearer <value>` header wrapping                                                                                       |
| `SecretRef`, `Secrets`, `BearerRef`                                              | types      |                                                                                                                                        |
| `resolveSecret`, `resolveAllSecrets`, `resolveBearer`, `isSecretRef`             | functions  | resolution helpers                                                                                                                     |
| `bootstrapWorkspace(handle, workspace, opts?)`                                   | function   | the provider-agnostic half (see 5.3)                                                                                                   |
| `WorkspaceProjection`                                                            | interface  | `{ skills, plugins, resolveSecret, markerPath, root, scripts? }`                                                                       |
| `ProjectionCapability` / `getWorkspaceProjection` / `provideWorkspaceProjection` | capability | how a harness adapter receives the projection                                                                                          |
| `resolveGitSkillDir(root, skill)`                                                | function   | `<root>/.tanstack-skills/<basename>`                                                                                                   |
| `discoverSkillDirs(handle, cloneDir)`                                            | function   | "Find every skill folder under a cloned `gitSkill` repo. A skill folder is a directory that contains `SKILL.md`."                      |
| `DiscoveredSkillDir`                                                             | type       | `{ name: string; dir: string }`                                                                                                        |
| `writeAgentsFile(handle, root, content)`                                         | function   | writes `AGENTS.md` + per-CLI symlinks                                                                                                  |
| `formatWorkspaceScriptsSection` / `mergeAgentsContent`                           | functions  | the scripts section of `AGENTS.md`                                                                                                     |
| `DEFAULT_WORKSPACE_ROOT = '/workspace'`                                          | constant   | the portable root                                                                                                                      |
| `computeWorkspaceHash(workspace)`                                                | function   | feeds the projection marker filename                                                                                                   |

Also present but _not_ part of provisioning: `defineSandboxPolicy` (guardrails, §6),
`defineSandbox` (binding), `withSandbox` (the middleware that runs all of it).
