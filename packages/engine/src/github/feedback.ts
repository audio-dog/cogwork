import { hasCogworkMarker } from "./markers";
import type { BotAllowlist } from "./source-control-target";

export interface GitHubFeedback {
  readonly authorLogin: string;
  readonly body: string;
  readonly inReplyToId?: number | null;
  readonly subjectType?: "line" | "file";
}

interface AuthoredText {
  readonly authorLogin: string;
  readonly authorType?: string;
  readonly body: string;
}

export const machineAuthored =
  (botAllowlist: BotAllowlist) =>
  ({ authorLogin, authorType, body }: AuthoredText) =>
    authorType === "Bot" || botAllowlist.has(authorLogin) || hasCogworkMarker(body);

const isTrustedBotFeedback = (allowlist: BotAllowlist) => (item: GitHubFeedback) => {
  const mode = allowlist.get(item.authorLogin);
  if (!mode || hasCogworkMarker(item.body)) return false;
  return mode.acceptsAnyComment || (item.inReplyToId === null && item.subjectType === "line");
};

export const trustedBotFeedback = <A extends GitHubFeedback>(
  feedback: ReadonlyArray<A>,
  allowlist: BotAllowlist,
) => feedback.filter(isTrustedBotFeedback(allowlist));
