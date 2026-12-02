import type { KeyboardEvent, ReactNode } from "react";
import { vi } from "vitest";

export const navigate = vi.fn<(destination: unknown) => Promise<undefined>>(() => Promise.resolve(undefined));

export const withRouterLinks = <Router extends object>(router: Router) => ({
  ...router,
  Link: ({
    children,
    to,
    params,
    onClick,
    onKeyDown,
    "aria-label": ariaLabel,
  }: {
    readonly children?: ReactNode;
    readonly to?: string;
    readonly params?: { readonly workflowId?: string };
    readonly onClick?: (event: { readonly defaultPrevented: boolean }) => void;
    readonly onKeyDown?: (event: KeyboardEvent<HTMLAnchorElement>) => void;
    readonly "aria-label"?: string;
  }) => (
    <a
      href={to ?? "/workflows"}
      aria-label={ariaLabel}
      onClick={(event) => {
        onClick?.(event);
        const workflowId =
          event.defaultPrevented || to !== "/workflows/$workflowId" ? undefined : params?.workflowId;
        return workflowId ? navigate({ to, params: { workflowId } }) : Promise.resolve(undefined);
      }}
      onKeyDown={onKeyDown}
    >
      {children}
    </a>
  ),
  useNavigate: () => navigate,
});
