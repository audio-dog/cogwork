// PROTOTYPE — throwaway. The fenced code blocks of the Markdown of the chat home layout prototype
// (wayfinder ticket #1535), after `MarkdownCodeBlock.tsx` and `MarkdownCodeBlock.logic.ts` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockHeader,
  CodeBlockHighlight,
  CodeBlockTitle,
} from "@cogwork/ui/components/code-block";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useAtom } from "@effect/atom-react";
import {
  RiBracesLine,
  RiCheckLine,
  RiCodeSSlashLine,
  RiCss3Line,
  RiEyeLine,
  RiFileCodeLine,
  RiFileCopyLine,
  RiFileLine,
  RiHtml5Line,
  RiJavascriptLine,
  RiMarkdownLine,
  RiPlayLine,
  RiReactjsLine,
  RiTerminalBoxLine,
  RiTextWrap,
} from "@remixicon/react";
import { type ComponentProps, type ReactNode, useId } from "react";

import { markdownAtoms } from "../store/layout-prototype-markdown";
import { usePrototype } from "./layout-prototype-context";
import { useMarkdown } from "./layout-prototype-markdown-context";
import { useCopyFeedback } from "./layout-prototype-markdown-copy";

const iconsByExtension = new Map<string, ReactNode>([
  ["tsx", <RiReactjsLine key="tsx" aria-hidden />],
  ["jsx", <RiReactjsLine key="jsx" aria-hidden />],
  ["ts", <RiFileCodeLine key="ts" aria-hidden />],
  ["js", <RiJavascriptLine key="js" aria-hidden />],
  ["mjs", <RiJavascriptLine key="mjs" aria-hidden />],
  ["cjs", <RiJavascriptLine key="cjs" aria-hidden />],
  ["md", <RiMarkdownLine key="md" aria-hidden />],
  ["mdx", <RiMarkdownLine key="mdx" aria-hidden />],
  ["json", <RiBracesLine key="json" aria-hidden />],
  ["sh", <RiTerminalBoxLine key="sh" aria-hidden />],
  ["css", <RiCss3Line key="css" aria-hidden />],
  ["html", <RiHtml5Line key="html" aria-hidden />],
]);

const extensionsByLanguage = new Map<string, string>([
  ["typescript", "ts"],
  ["javascript", "js"],
  ["markdown", "md"],
  ["bash", "sh"],
  ["zsh", "sh"],
  ["shell", "sh"],
]);

const fileIconOf = (fileName: string) =>
  iconsByExtension.get(fileName.split(".").at(-1)?.toLowerCase() ?? "") ?? <RiFileLine aria-hidden />;

const languageIconOf = (language: string) =>
  iconsByExtension.get(extensionsByLanguage.get(language) ?? language);

const shellLanguagePattern = /^(?:sh|bash|zsh|fish|shell|console|powershell|pwsh)$/;

/** C7: the fence title with its file icon; else a language icon with a tooltip; else the language. */
export function CodeTitle({ language, title }: { language: string; title?: string | undefined }) {
  if (title) {
    return (
      <CodeBlockTitle className="flex items-center gap-1.5 font-mono">
        {fileIconOf(title)}
        <span className="truncate">{title}</span>
      </CodeBlockTitle>
    );
  }
  const icon = languageIconOf(language);
  if (!icon) return <CodeBlockTitle className="font-mono">{language}</CodeBlockTitle>;
  return (
    <CodeBlockTitle className="flex items-center">
      <Tooltip>
        <TooltipTrigger
          render={<span className="inline-flex shrink-0 rounded-sm" aria-label={`Language: ${language}`} />}
        >
          {icon}
        </TooltipTrigger>
        <TooltipContent>{language}</TooltipContent>
      </Tooltip>
    </CodeBlockTitle>
  );
}

export function ToolbarButton({
  label,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "aria-label"> & { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button type="button" variant="ghost" size="icon-xs" aria-label={label} {...props} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** C7: "Copy code", then "Copied" for 1200ms. */
export function CopyCodeButton({ code }: { code: string }) {
  const { copied, copyText } = useCopyFeedback();
  return (
    <ToolbarButton label={copied ? "Copied" : "Copy code"} onClick={() => copyText(code.replace(/\n$/, ""))}>
      {copied ? <RiCheckLine /> : <RiFileCopyLine />}
    </ToolbarButton>
  );
}

export function WrapLinesButton({ wrapped, onToggle }: { wrapped: boolean; onToggle: () => void }) {
  return (
    <ToolbarButton
      label={wrapped ? "Disable line wrap" : "Wrap lines"}
      variant={wrapped ? "secondary" : "ghost"}
      aria-pressed={wrapped}
      onClick={onToggle}
    >
      <RiTextWrap />
    </ToolbarButton>
  );
}

/** C7: shown for a shell fence once the reply has ended, when the command is whole. */
function RunInTerminalButton() {
  const { actions } = usePrototype();
  return (
    <ToolbarButton label="Run in terminal" onClick={() => actions.showPanelTab("terminal")}>
      <RiPlayLine />
    </ToolbarButton>
  );
}

const canRun = (code: string, language: string, streaming: boolean) =>
  !streaming &&
  shellLanguagePattern.test(language) &&
  code.trim().length > 0 &&
  !code.trim().endsWith("\\") &&
  !/[\p{Cc}\p{Cf}]/u.test(code.replace(/\n/g, ""));

export function CodeToolbar({ children }: { children: ReactNode }) {
  return (
    <CodeBlockActions role="toolbar" aria-label="Code block actions" className="gap-0.5">
      {children}
    </CodeBlockActions>
  );
}

export function CodeFrame({ language, children }: { language: string; children: ReactNode }) {
  return (
    <CodeBlock
      size="sm"
      dir="ltr"
      data-language={language}
      className="my-[0.65rem] bg-secondary leading-snug"
    >
      {children}
    </CodeBlock>
  );
}

export function CodeHeader({ children }: { children: ReactNode }) {
  return <CodeBlockHeader className="pe-1.5 pt-1.5 select-none">{children}</CodeBlockHeader>;
}

/** C7: a fenced code block: its title, its toolbar, and its highlighted lines. */
export function MarkdownCodeBlock({
  code,
  language,
  title,
}: {
  code: string;
  language: string;
  title?: string | undefined;
}) {
  const { state } = useMarkdown();
  const key = useId();
  const [wrapped, setWrapped] = useAtom(markdownAtoms.wrapped(key));
  return (
    <CodeFrame language={language}>
      <CodeHeader>
        <CodeTitle language={language} title={title} />
        <CodeToolbar>
          <WrapLinesButton wrapped={wrapped} onToggle={() => setWrapped(!wrapped)} />
          {canRun(code, language, state.streaming) && <RunInTerminalButton />}
          <CopyCodeButton code={code} />
        </CodeToolbar>
      </CodeHeader>
      <CodeBlockHighlight code={code} lang={language} wrap={wrapped} />
    </CodeFrame>
  );
}

/**
 * A markdown fence, after `PreviewableMarkdownFence` of t3code: once the reply ends, its toolbar
 * toggles between the source and `children`, the rendered view.
 */
export function MarkdownFenceBlock({
  code,
  language,
  title,
  children,
}: {
  code: string;
  language: string;
  title?: string | undefined;
  children: ReactNode;
}) {
  const { state } = useMarkdown();
  const key = useId();
  const [wrapped, setWrapped] = useAtom(markdownAtoms.wrapped(key));
  const [showPreview, setShowPreview] = useAtom(markdownAtoms.showCode(key));
  const rendered = showPreview && !state.streaming;
  const label = rendered ? "Show markdown source" : "Show rendered markdown";
  return (
    <CodeFrame language={language}>
      <CodeHeader>
        <CodeTitle language={language} title={title} />
        <CodeToolbar>
          {!rendered && <WrapLinesButton wrapped={wrapped} onToggle={() => setWrapped(!wrapped)} />}
          {!state.streaming && (
            <ToolbarButton label={label} aria-pressed={rendered} onClick={() => setShowPreview(!showPreview)}>
              {rendered ? <RiCodeSSlashLine /> : <RiEyeLine />}
            </ToolbarButton>
          )}
          <CopyCodeButton code={code} />
        </CodeToolbar>
      </CodeHeader>
      {rendered ? children : <CodeBlockHighlight code={code} lang={language} wrap={wrapped} />}
    </CodeFrame>
  );
}
