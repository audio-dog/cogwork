# The Harness events that the timeline needs: Codex, the notifications and the server requests

Part of [the Codex part](./harness-events-for-timeline-codex.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## What the translator reads

### The `ServerNotification` variants of the app-server

The vendored source has 89 [S, `P/common.rs:2100-2231`]. "(exp)" is the mark `#[experimental]` in
the source. This table has the 33 that carry a fact for a row of this note.

| Notification (`P/common.rs` line)                                                                                      | Can the translator make an event, through the map?                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error` (`:2102`)                                                                                                      | Partly. The probe keeps the message of an error with `willRetry: false`, and gives it as `turn.failed` at the end [S, `PR:776-779`, `PR:704-711`]. Lost: `codexErrorInfo`, `additionalDetails`, each notice with `willRetry: true` |
| `thread/started` (`:2103`)                                                                                             | Not read. The probe makes `thread.started` from the response of `thread/start` [S, `PR:914`]. Lost: `thread.parentThreadId`                                                                                                        |
| `thread/status/changed` (`:2104`)                                                                                      | No place                                                                                                                                                                                                                           |
| `thread/closed` (`:2110`)                                                                                              | No place                                                                                                                                                                                                                           |
| `thread/goal/updated`, `thread/goal/cleared` (`:2116`, `:2119`)                                                        | No place                                                                                                                                                                                                                           |
| `thread/settings/updated` (`:2131`, exp)                                                                               | No place                                                                                                                                                                                                                           |
| `thread/tokenUsage/updated` (`:2132`)                                                                                  | Partly. The probe keeps `total` and gives it as the `usage` of `turn.completed` [S, `PR:765-775`]. Lost: `last`, `modelContextWindow`, and each update before the end                                                              |
| `turn/started` (`:2133`)                                                                                               | Partly. The translator makes `RUN_STARTED` from the first event. Lost: `turn.id`, `turn.startedAt`                                                                                                                                 |
| `turn/completed` (`:2135`)                                                                                             | Partly. `completed` gives `RUN_FINISHED`, `failed` gives `RUN_ERROR` [S, `PR:698-715`]. `interrupted` has no event. Lost: `durationMs`, `completedAt`, `error.codexErrorInfo`                                                      |
| `hook/started`, `hook/completed` (`:2134`, `:2136`)                                                                    | No place                                                                                                                                                                                                                           |
| `turn/diff/updated` (`:2137`)                                                                                          | No place                                                                                                                                                                                                                           |
| `turn/plan/updated` (`:2138`)                                                                                          | No place in the probe. A map can make a `todo_list` item: see PL-04                                                                                                                                                                |
| `item/started`, `item/completed` (`:2139`, `:2144`)                                                                    | See the item table                                                                                                                                                                                                                 |
| `item/autoApprovalReview/started`, `item/autoApprovalReview/completed` (`:2140`, `:2141`, "[UNSTABLE]" in the comment) | No place                                                                                                                                                                                                                           |
| `item/agentMessage/delta` (`:2149`)                                                                                    | Yes. The map adds the delta to the text and sends `item.updated` [S, `PR:736-744`]                                                                                                                                                 |
| `item/plan/delta` (`:2151`, "EXPERIMENTAL" in the comment)                                                             | No place                                                                                                                                                                                                                           |
| `item/commandExecution/outputDelta` (`:2162`)                                                                          | No place: the translator drops `item.updated` of a tool                                                                                                                                                                            |
| `item/commandExecution/terminalInteraction` (`:2163`)                                                                  | No place                                                                                                                                                                                                                           |
| `item/fileChange/outputDelta` (`:2165`)                                                                                | Not applicable: "The server no longer emits this notification" [S, `P/v2/item.rs:1651-1653`]                                                                                                                                       |
| `item/fileChange/patchUpdated` (`:2166`)                                                                               | No place                                                                                                                                                                                                                           |
| `serverRequest/resolved` (`:2167`)                                                                                     | No place                                                                                                                                                                                                                           |
| `item/mcpToolCall/progress` (`:2168`)                                                                                  | No place. No code in `CX/app-server/src` and `CX/core/src` sends it [S]                                                                                                                                                            |
| `account/rateLimits/updated` (`:2175`)                                                                                 | No place                                                                                                                                                                                                                           |
| `item/reasoning/summaryTextDelta`, `item/reasoning/summaryPartAdded`, `item/reasoning/textDelta` (`:2181-2183`)        | No place                                                                                                                                                                                                                           |
| `thread/compacted` (`:2185`, deprecated)                                                                               | No place. The server does not send it to a client of this protocol [S, `AS/bespoke_event_handling.rs:1014-1018`]                                                                                                                   |
| `model/rerouted` (`:2186`)                                                                                             | No place                                                                                                                                                                                                                           |
| `warning` (`:2193`)                                                                                                    | No place                                                                                                                                                                                                                           |

The other 56 have no place in the translator, and no row of this note needs them:
`thread/archived`, `thread/deleted`, `thread/unarchived`, `thread/reverted`,
`thread/name/updated`, `thread/section/changed`, `thread/attachment/updated`, `skills/changed`,
`thread/readState/changed` (exp), `thread/prediction/updated` (exp), `thread/queue/changed` (exp),
`project/changed` (exp), `thread/project/updated` (exp), `thread/environment/connected` (exp),
`thread/environment/disconnected` (exp), `autoApprovalReview/strictReviewRequired` (exp),
`rawResponseItem/completed`, `rawResponse/completed`, `command/exec/outputDelta`,
`process/outputDelta` (exp), `process/exited` (exp), `thread/search/partial` (exp),
`mcpServer/oauthLogin/completed`, `mcpServer/startupStatus/updated`,
`mcpServer/event/stream/notification` (exp), `account/updated`, `account/gatewayOAuth/changed`,
`account/login/completed`, `app/list/updated`, `remoteControl/status/changed`,
`externalAgentConfig/import/progress`, `externalAgentConfig/import/completed`, `fs/changed`,
`model/verification`, `modelProvider/authRecoveryStarted`, `modelProvider/authRecoveryCompleted`,
`turn/moderationMetadata` (exp), `model/safetyBuffering/updated`, `guardianWarning`,
`deprecationNotice`, `configWarning`, `fuzzyFileSearch/sessionUpdated`,
`fuzzyFileSearch/sessionCompleted`, `windows/worldWritableWarning`,
`windowsSandbox/setupCompleted`, and the 11 of `thread/realtime/` (exp): `started`, `itemAdded`,
`item/started`, `item/transcript/delta`, `item/completed`, `transcript/delta`, `transcript/done`,
`outputAudio/delta`, `sdp`, `error`, `closed`.

### The server requests

The app-server has 10 server requests [S, `P/common.rs:1952-2016`]. The translator reads none.
The live turn holds an approval and a question: that is the layer of `@tanstack/ai-harness`, which
the parent note has. One request is a timeline fact: `item/tool/call` runs a tool that the client
gave to Codex (`dynamicToolCall`). The probe refuses it [S, `PR:683-684`].
