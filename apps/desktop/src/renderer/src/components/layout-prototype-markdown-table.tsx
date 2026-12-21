// PROTOTYPE — throwaway. The tables of the Markdown of the chat home layout prototype (wayfinder
// ticket #1535), after `MarkdownTable.tsx` and `tablePng.ts` of t3code. The PNG is a plain canvas
// drawing of the cell text, not the styled table that t3code draws.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { ScrollAreaRoot, ScrollAreaViewport, ScrollBar } from "@cogwork/ui/components/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { useCopyFeedback } from "./layout-prototype-markdown-copy";
import {
  type TableText,
  tableForChat,
  tableToCsv,
  tableToHtml,
  tableToMarkdown,
} from "./layout-prototype-markdown-parse";

const blob = (text: string, type: string) => new Blob([text], { type });

const cellHeight = 32;
const cellPaddingX = 12;

const columnWidths = (
  context: OffscreenCanvasRenderingContext2D,
  cells: ReadonlyArray<ReadonlyArray<string>>,
) =>
  (cells[0] ?? []).map(
    (_, column) =>
      Math.ceil(Math.max(...cells.map((row) => context.measureText(row[column] ?? "").width))) +
      cellPaddingX * 2,
  );

const sum = (values: ReadonlyArray<number>) => values.reduce((total, value) => total + value, 0);

const scale = 2;

/** C14: "Copy as PNG": the cells on the colors of the app, at twice the pixel density. */
function renderTablePng({ header, rows }: TableText) {
  const style = getComputedStyle(document.body);
  const font = `14px ${style.fontFamily}`;
  const all = [header, ...rows];
  const measure = new OffscreenCanvas(1, 1).getContext("2d");
  if (!measure) return Promise.reject(new Error("The table could not be drawn."));
  measure.font = `600 ${font}`;
  const widths = columnWidths(measure, all);
  const offsets = widths.map((_, index) => sum(widths.slice(0, index)));
  const canvas = new OffscreenCanvas(sum(widths) * scale, all.length * cellHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("The table could not be drawn."));
  context.scale(scale, scale);
  context.fillStyle = style.backgroundColor;
  context.fillRect(0, 0, sum(widths), all.length * cellHeight);
  context.textBaseline = "middle";
  for (const [rowIndex, row] of all.entries()) {
    context.font = rowIndex === 0 ? `600 ${font}` : font;
    context.fillStyle = style.color;
    for (const [column, cell] of row.entries()) {
      context.fillText(cell, (offsets[column] ?? 0) + cellPaddingX, rowIndex * cellHeight + cellHeight / 2);
    }
    context.fillStyle = style.borderColor;
    context.fillRect(0, (rowIndex + 1) * cellHeight - 1, sum(widths), 1);
  }
  return canvas.convertToBlob({ type: "image/png" });
}

/** C14: a table that scrolls sideways, with its copy menu below. */
export function MarkdownTable({ text, children }: { text: TableText; children: ReactNode }) {
  const { copied, copyText, copyItems } = useCopyFeedback();
  const label = copied ? "Copied" : "Copy table";
  const copyHtml = () => {
    const html = tableToHtml(text);
    copyItems([
      new ClipboardItem({
        "text/plain": blob(html, "text/plain"),
        "text/html": blob(`<meta charset="utf-8">${html}`, "text/html"),
      }),
    ]);
  };
  const copyForChat = () => {
    const payload = tableForChat(text);
    copyItems([
      new ClipboardItem({
        "text/plain": blob(payload.text, "text/plain"),
        "text/html": blob(payload.html, "text/html"),
      }),
    ]);
  };
  const copyPng = () => copyItems([new ClipboardItem({ "image/png": renderTablePng(text) })]);

  return (
    <div className="my-[0.65rem]" data-markdown-table="">
      <ScrollAreaRoot className="w-full max-w-full">
        <ScrollAreaViewport>
          <table className="w-full border-collapse text-sm break-normal wrap-normal">{children}</table>
        </ScrollAreaViewport>
        <ScrollBar orientation="horizontal" />
      </ScrollAreaRoot>
      <div className="-mx-1 mt-0.5 flex items-center justify-end select-none">
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={<Button type="button" variant="ghost" size="icon-xs" aria-label={label} />}
                />
              }
            >
              {copied ? <RiCheckLine /> : <RiFileCopyLine />}
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-auto">
            <DropdownMenuItem onClick={() => copyText(tableToMarkdown(text))}>
              Copy as Markdown
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => copyText(tableToCsv(text))}>Copy as CSV</DropdownMenuItem>
            <DropdownMenuItem onClick={copyHtml}>Copy as HTML</DropdownMenuItem>
            <DropdownMenuItem onClick={copyForChat}>Copy for chat apps</DropdownMenuItem>
            <DropdownMenuItem onClick={copyPng}>Copy as PNG</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
