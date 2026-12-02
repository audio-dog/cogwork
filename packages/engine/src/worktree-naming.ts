import { BranchName as BranchNameSchema } from "@cogwork/contracts";

import type { WorktreeSettings } from "./worktree-settings";

export interface WorkItemRef {
  readonly id: string;
  readonly title: string;
}

export const joinPath = (base: string, segment: string) => `${base.replace(/\/+$/, "")}/${segment}`;

const kebab = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const codePointSlug = (value: string) =>
  Array.from(value, (character) => character.codePointAt(0)?.toString(36).padStart(5, "0") ?? "00000").join(
    "",
  );

export const ticketSlug = (id: string) => kebab(id) || `u--${codePointSlug(id)}`;

export const branchBelongsToTicketSlug = (branch: string, slug: string) =>
  branch === slug || (branch.startsWith(`${slug}-`) && !branch.startsWith(`${slug}--`));

export const slugify = (title: string) => kebab(title);

export const branchName = (item: WorkItemRef) => {
  const ticket = ticketSlug(item.id);
  const slug = slugify(item.title);
  return BranchNameSchema.make(slug ? `${ticket}-${slug}` : ticket);
};

export const worktreeRoot = (checkoutPath: string, config?: WorktreeSettings) =>
  (config?.root ?? `${checkoutPath}.worktrees`).replace(/\/+$/, "");

export const worktreePathFor = (root: string, branch: string) => joinPath(root, branch);
