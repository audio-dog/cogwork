import * as Predicate from "effect/Predicate";

import type { OpenPullRequest, StackedOnRecord } from "../source-control";
import { branchBelongsToTicketSlug, ticketSlug } from "./worktree-naming";

interface LinkKeyPull {
  readonly headRef: string;
  readonly closingIssueNumbers: ReadonlyArray<number>;
}

const numericIssue = /^#(\d+)$/;

export const pullClosesWorkItem = (id: string, pull: LinkKeyPull) => {
  const match = numericIssue.exec(id);
  return match ? pull.closingIssueNumbers.includes(Number(match[1])) : false;
};

export const pullMatchesLinkKey = (id: string, pull: LinkKeyPull) =>
  pullClosesWorkItem(id, pull) || branchBelongsToTicketSlug(pull.headRef, ticketSlug(id));

export const recordForPull = (records: ReadonlyArray<StackedOnRecord>, pull: LinkKeyPull) =>
  records.find(({ item }) => Predicate.isTagged(item, "Issue") && pullMatchesLinkKey(item.id, pull));

export const recordForPullRequest = (
  records: ReadonlyArray<StackedOnRecord>,
  open: ReadonlyArray<OpenPullRequest>,
  pullRequest: { readonly number: number; readonly headBranch: string },
) =>
  recordForPull(records, {
    headRef: pullRequest.headBranch,
    closingIssueNumbers: open.find(({ number }) => number === pullRequest.number)?.closingIssueNumbers ?? [],
  });
