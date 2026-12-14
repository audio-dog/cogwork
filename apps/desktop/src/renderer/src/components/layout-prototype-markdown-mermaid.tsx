// PROTOTYPE — throwaway. The Mermaid fences of the Markdown of the chat home layout prototype
// (wayfinder ticket #1535), after `MarkdownMermaidCodeBlock.tsx` and `MermaidDiagram.tsx` of t3code.
// Pele renders the diagram, as in t3code. Only the common diagram types are registered; another
// type shows the render error.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { CodeBlockHighlight } from "@cogwork/ui/components/code-block";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiCloseLine, RiCodeLine, RiFlowChart } from "@remixicon/react";
import { mount, type MountOptions, register } from "pele/core";
import classDiagram from "pele/diagrams/class";
import er from "pele/diagrams/er";
import flowchart from "pele/diagrams/flowchart";
import gantt from "pele/diagrams/gantt";
import mindmap from "pele/diagrams/mindmap";
import pie from "pele/diagrams/pie";
import sequence from "pele/diagrams/sequence";
import state from "pele/diagrams/state";
import timeline from "pele/diagrams/timeline";
import { useId } from "react";

import { markdownAtoms } from "../store/layout-prototype-markdown";
import {
  CodeFrame,
  CodeHeader,
  CodeTitle,
  CodeToolbar,
  CopyCodeButton,
  ToolbarButton,
  WrapLinesButton,
} from "./layout-prototype-markdown-code";
import { useMarkdown } from "./layout-prototype-markdown-context";

register(flowchart, sequence, classDiagram, state, er, gantt, pie, mindmap, timeline);

const peleColors =
  "[--pele-bg:var(--background)] [--pele-fg:var(--foreground)] [--pele-muted:var(--muted-foreground)] [--pele-line:var(--muted-foreground)] [--pele-surface:var(--secondary)] [--pele-surface-alt:var(--accent)] [--pele-border:var(--border)]";

const errorMessage = (cause: unknown) =>
  cause instanceof Error ? cause.message : "The diagram could not be rendered.";

function DiagramError({
  message,
  source,
  onRetry,
}: {
  message: string;
  source: string;
  onRetry: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-xs text-destructive">Unable to render diagram: {message}</p>
        <Button type="button" variant="ghost" size="xs" onClick={onRetry}>
          Retry
        </Button>
      </div>
      <pre className="mt-2 mb-0 overflow-auto font-mono text-xs whitespace-pre-wrap">{source}</pre>
    </div>
  );
}

/** C15: the diagram, in a horizontal scroll; the full-width button opens it in a dialog. */
function MermaidDiagram({ source }: { source: string }) {
  const key = useId();
  const [renderError, setRenderError] = useAtom(markdownAtoms.diagramError(key));
  const [attempt, setAttempt] = useAtom(markdownAtoms.diagramAttempt(key));
  const options: MountOptions = {
    links: false,
    images: false,
    zoom: false,
    // Keep the author's direction; a wide diagram scales down to fit instead of turning vertical.
    autoDirection: false,
    onRender: () => setRenderError(undefined),
    onError: (cause) => setRenderError(errorMessage(cause)),
  };
  const mountDiagram = (container: HTMLSpanElement) => {
    const mounted = mount(container, source, options);
    return () => mounted.destroy();
  };
  const retry = () => {
    setRenderError(undefined);
    setAttempt(attempt + 1);
  };

  return (
    <div className={cn("overflow-x-auto", peleColors)} data-markdown-mermaid="">
      {renderError !== undefined && <DiagramError message={renderError} source={source} onRetry={retry} />}
      <Dialog>
        <DialogTrigger
          render={
            <button
              type="button"
              aria-label="Expand diagram"
              hidden={renderError !== undefined}
              className="block w-full cursor-zoom-in rounded-md focus-visible:outline-2 focus-visible:outline-ring"
            />
          }
        >
          <span key={attempt} ref={mountDiagram} className="flex w-full justify-center" />
        </DialogTrigger>
        <DialogContent
          showCloseButton={false}
          className={cn("max-h-[92vh] w-[92vw] max-w-[92vw] overflow-auto p-6 sm:max-w-[92vw]", peleColors)}
        >
          <DialogTitle className="sr-only">Expanded image preview</DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close image preview"
                className="absolute end-2 top-2"
              />
            }
          >
            <RiCloseLine aria-hidden />
          </DialogClose>
          <span ref={mountDiagram} className="flex w-full justify-center" />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ViewToggle({ showCode, onToggle }: { showCode: boolean; onToggle: () => void }) {
  return (
    <ToolbarButton label={showCode ? "Show diagram" : "Show code"} onClick={onToggle}>
      {showCode ? <RiFlowChart /> : <RiCodeLine />}
    </ToolbarButton>
  );
}

/** C15: a Mermaid fence: its code while the reply streams, then the diagram with "Show code". */
export function MermaidCodeBlock({ code }: { code: string }) {
  const { state: markdown } = useMarkdown();
  const key = useId();
  const [showCode, setShowCode] = useAtom(markdownAtoms.showCode(key));
  const [wrapped, setWrapped] = useAtom(markdownAtoms.wrapped(key));
  const canShowDiagram = !markdown.streaming && code.trim().length > 0;
  const toggle = canShowDiagram && <ViewToggle showCode={showCode} onToggle={() => setShowCode(!showCode)} />;

  if (canShowDiagram && !showCode) {
    return (
      <div className="my-[0.65rem] border border-transparent" data-language="mermaid">
        <div className="flex items-center justify-end gap-0.5 pe-1.5 pt-1.5 select-none">
          {toggle}
          <CopyCodeButton code={code} />
        </div>
        <MermaidDiagram source={code.trim()} />
      </div>
    );
  }

  return (
    <CodeFrame language="mermaid">
      <CodeHeader>
        <CodeTitle language="mermaid" />
        <CodeToolbar>
          <WrapLinesButton wrapped={wrapped} onToggle={() => setWrapped(!wrapped)} />
          {toggle}
          <CopyCodeButton code={code} />
        </CodeToolbar>
      </CodeHeader>
      <CodeBlockHighlight code={code} lang="mermaid" wrap={wrapped} />
    </CodeFrame>
  );
}
