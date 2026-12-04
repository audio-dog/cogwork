import { keyOf, type StartOverPreview, type TrackerItem, WorkItemId } from "@cogwork/contracts";
import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@cogwork/ui/components/alert-dialog";
import { Button } from "@cogwork/ui/components/button";
import { Spinner } from "@cogwork/ui/components/spinner";
import { useAtom } from "@effect/atom-react";
import { RiAlertLine, RiRestartLine } from "@remixicon/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { previewStartOverAtom, startOverAtom } from "../daemon/atoms";
import { daemonFailureMessage } from "../features/daemon-failure";
import { workItemLabel } from "../features/feed";

function Refusal({ message }: { readonly message: string }) {
  return (
    <Alert variant="destructive">
      <RiAlertLine />
      <AlertTitle>Cogwork did not start this item over</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

function ReadingPreview() {
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <Spinner />
      Reading what start over deletes…
    </p>
  );
}

function PreviewFacts({ preview }: { readonly preview: StartOverPreview }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
      <dt className="text-muted-foreground">Branch</dt>
      <dd className="truncate font-mono">{preview.branch ?? "None"}</dd>
      <dt className="text-muted-foreground">Commits not pushed</dt>
      <dd className="font-mono">{preview.unpushedCommits}</dd>
      <dt className="text-muted-foreground">Pull request</dt>
      <dd className="font-mono">
        {preview.pullRequest ? (
          <a href={preview.pullRequest.url} rel="noreferrer" target="_blank" className="underline">
            #{preview.pullRequest.number}
          </a>
        ) : (
          "None"
        )}
      </dd>
      <dt className="text-muted-foreground">Runs</dt>
      <dd className="font-mono">{preview.runs}</dd>
    </dl>
  );
}

function PreviewBody({ result }: { readonly result: AsyncResult.AsyncResult<StartOverPreview, unknown> }) {
  if (result.waiting) return <ReadingPreview />;
  return AsyncResult.match(result, {
    onInitial: () => <ReadingPreview />,
    onFailure: ({ cause }) => <Refusal message={daemonFailureMessage(cause)} />,
    onSuccess: ({ value }) => <PreviewFacts preview={value} />,
  });
}

const refusalOf = <A, E>(result: AsyncResult.AsyncResult<A, E>) =>
  AsyncResult.isFailure(result) ? daemonFailureMessage(result.cause) : null;

const startOverRequestedAtom = Atom.family((_instance: string) => Atom.make(false));

export function StartOverDialog({ item }: { readonly item: TrackerItem }) {
  const workItem = WorkItemId.make(keyOf(item));
  const [preview, readPreview] = useAtom(previewStartOverAtom(workItem));
  const [result, startOver] = useAtom(startOverAtom(workItem));
  const [requested, setRequested] = useAtom(startOverRequestedAtom(useId()));
  const startedOver = AsyncResult.isSuccess(result) && !result.waiting;
  const previewReady = AsyncResult.isSuccess(preview) && !preview.waiting;
  const refusal = refusalOf(result);

  const changeOpen = (next: boolean) => {
    if (result.waiting) return;
    setRequested(next);
    if (!next) return;
    startOver(Atom.Reset);
    readPreview({ payload: { item } });
  };

  return (
    <AlertDialog open={requested && !startedOver} onOpenChange={changeOpen}>
      <AlertDialogTrigger render={<Button size="sm" variant="outline" />}>
        <RiRestartLine data-icon="inline-start" />
        Start over
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Start over {workItemLabel(workItem)}?</AlertDialogTitle>
          <AlertDialogDescription>
            Cogwork stops an active Run. Then it deletes the item's records, its Runs, its worktree, and its
            branch, and it closes the pull request it opened. The item's Triggers can admit it again as new
            work.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <PreviewBody result={preview} />
        {refusal ? <Refusal message={refusal} /> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={result.waiting}>Keep it</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!previewReady || result.waiting}
            onClick={() => startOver({ payload: { item } })}
          >
            {result.waiting ? <Spinner data-icon="inline-start" /> : null}
            Start over
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
