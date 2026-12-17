// PROTOTYPE — throwaway. The error and setup alerts of the banner lane of the chat home layout
// prototype (wayfinder ticket #1535), after `ThreadErrorBanner.tsx` and `ProviderStatusBanner.tsx`
// of t3code.
// Delete this file with the other layout-prototype files.

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { RiCloseLine, RiErrorWarningLine, RiInformationLine } from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import type { Harness } from "./layout-prototype-data";
import { InlineButton, type NoticeOf } from "./layout-prototype-notices-inline";

const harnessName: Record<Harness, string> = { claude: "Claude", codex: "Codex", cursor: "Cursor" };

/** The `alert-glass` surface of t3code under a cogwork `Alert`. */
const glassSurface = "rounded-lg bg-background/80 backdrop-blur-md backdrop-saturate-[1.14]";

/** E1: `ThreadErrorBanner` of t3code. */
export function ThreadErrorBanner({ notice }: { notice: NoticeOf<"error"> }) {
  const { actions } = useChatSession();
  return (
    <div className="pointer-events-auto mx-auto w-fit max-w-[min(48rem,calc(100%-2rem))] pt-3">
      <div className={glassSurface}>
        <Alert variant="error">
          <RiErrorWarningLine />
          <AlertTitle>{notice.title}</AlertTitle>
          {notice.detail && (
            <AlertDescription>
              <Collapsible>
                <CollapsibleContent className="break-words whitespace-pre-wrap">
                  {notice.detail}
                </CollapsibleContent>
                <CollapsibleTrigger render={<InlineButton tone="muted" className="mt-1" />}>
                  <span className="in-data-[panel-open]:hidden">Show full error</span>
                  <span className="hidden in-data-[panel-open]:inline">Show less</span>
                </CollapsibleTrigger>
              </Collapsible>
            </AlertDescription>
          )}
          <AlertAction>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Dismiss error"
              onClick={() => actions.dismissNotice("error")}
            >
              <RiCloseLine />
            </Button>
          </AlertAction>
        </Alert>
      </div>
    </div>
  );
}

/** E8: the setup banner of `ProviderStatusBanner` of t3code. The machine is "this Mac". */
export function HarnessSetupBanner({ notice }: { notice: NoticeOf<"provider-setup"> }) {
  const { actions } = useChatSession();
  const harness = harnessName[notice.harness];
  const install = notice.state === "missing";
  return (
    <div className="pointer-events-auto mx-auto w-fit max-w-[calc(100%-2rem)] pt-3">
      <div className={glassSurface}>
        <Alert className="bg-transparent">
          <RiInformationLine />
          <AlertTitle>
            {install ? `${harness} is not set up on this Mac` : `${harness} is not signed in on this Mac`}
          </AlertTitle>
          <AlertDescription>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {install ? "Install it and sign in. It takes about a minute." : "Sign in to use it here."}
              </span>
              <Button size="xs">Set up {harness}</Button>
            </div>
          </AlertDescription>
          <AlertAction>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Dismiss ${harness} setup`}
              onClick={() => actions.dismissNotice("provider-setup")}
            >
              <RiCloseLine />
            </Button>
          </AlertAction>
        </Alert>
      </div>
    </div>
  );
}
