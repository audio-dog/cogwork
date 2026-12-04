## 4. Codex: the project-layer denylist

Because project config is repository content, twelve top-level keys are deleted from every project
layer before it enters the stack, with the reasoning stated in the source
(`config/src/loader/mod.rs:66-84`):

> Project-local config comes from repository contents, so it should not get to choose where a user's
> credentials are sent or which local commands are run.

The list: `openai_base_url`, `chatgpt_base_url`, `apps_mcp_product_sku`, `responses_api_metadata`,
`model_provider`, `model_providers`, `notify`, `profile`, `profiles`,
`experimental_realtime_webrtc_call_base_url`, `experimental_realtime_ws_base_url`, `otel`. Plus two
targeted removals: `features.respect_system_proxy`, and the `tui.keymap.chat.{previous,next}_permission_mode`
bindings, because "repository contents must not turn an ordinary key into a permission increase"
(`config/src/loader/mod.rs:1126-1145`). Stripped keys produce a startup warning telling the user to
set them at user level instead (`config/src/loader/mod.rs:1147-1163`).

Note what is *not* on the list: `mcp_servers`. A trusted repository can add MCP servers.

Trust is the other project-layer gate. Untrusted directories still produce layers, but with a
`disabled_reason`, and disabled layers are excluded from `effective_config()` and `origins()` while
remaining visible to the UI (`config/src/loader/mod.rs:1096-1112`, `config/src/state.rs:477-480`,
`config/src/loader/README.md`).
