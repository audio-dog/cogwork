import { localOwnerId } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { PluginManager } from "./plugin";
import { shippedCatalogLayer } from "./plugin-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect(
    "loads every MCP server file the shipped Plugins contain, and opens only reviewed read Tools",
    () =>
      Effect.gen(function* () {
        const plugins = yield* PluginManager;
        const catalog = yield* plugins.overview;
        yield* Effect.forEach(catalog.plugins, ({ pluginId }) => plugins.install(pluginId, localOwnerId), {
          discard: true,
          concurrency: 1,
        });
        const contributions = (yield* plugins.overview).plugins.flatMap((plugin) => plugin.contributions);

        assert.deepStrictEqual(
          contributions
            .filter(({ load }) => Predicate.isTagged(load, "Failed"))
            .map(({ id, load }) => ({ id, load })),
          [],
        );
        const toolsOf = new Map(
          contributions.flatMap(({ id, load }) =>
            Predicate.isTagged(load, "Loaded") && load.mcpServer ? [[id, load.mcpServer.tools] as const] : [],
          ),
        );
        assert.deepStrictEqual(
          ["github", "slack", "granola"].map((pluginId) => toolsOf.get(`plugin:${pluginId}/mcp/${pluginId}`)),
          [
            {
              read: [
                "get_commit",
                "get_file_contents",
                "get_label",
                "get_latest_release",
                "get_me",
                "get_release_by_tag",
                "get_tag",
                "get_team_members",
                "get_teams",
                "issue_read",
                "list_branches",
                "list_commits",
                "list_issue_fields",
                "list_issue_types",
                "list_issues",
                "list_pull_requests",
                "list_releases",
                "list_repository_collaborators",
                "list_tags",
                "pull_request_read",
                "search_code",
                "search_commits",
                "search_issues",
                "search_pull_requests",
                "search_repositories",
                "search_users",
              ],
              write: [],
            },
            {
              read: [
                "slack_get_reactions",
                "slack_list_channel_members",
                "slack_read_canvas",
                "slack_read_channel",
                "slack_read_file",
                "slack_read_thread",
                "slack_read_user_profile",
                "slack_search_channels",
                "slack_search_emojis",
                "slack_search_public",
                "slack_search_public_and_private",
                "slack_search_users",
              ],
              write: [],
            },
            {
              read: [
                "get_account_info",
                "get_agent_brief",
                "get_meeting_attachment",
                "get_meeting_transcript",
                "get_meetings",
                "list_meeting_folders",
                "list_meetings",
                "list_templates",
                "search_meetings",
                "search_transcripts",
              ],
              write: [],
            },
          ],
        );
      }).pipe(Effect.provide(shippedCatalogLayer())),
  );
});
