import * as Redacted from "effect/Redacted";

import type { SlackSession } from "./slack-client";

export const session: SlackSession = {
  team: "T123",
  user: "U123",
  token: Redacted.make("xoxp-test"),
};
