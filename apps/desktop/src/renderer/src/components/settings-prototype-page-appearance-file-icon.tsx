// PROTOTYPE — throwaway (#1739).
import { cn } from "@cogwork/ui/lib/utils";
import { RiBracesLine, RiCss3Line, RiFileLine, RiMarkdownLine, RiReactjsLine } from "@remixicon/react";
import type { ReactNode } from "react";

function TypeScriptIcon({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className}>
      <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="currentColor" />
      <text
        x="13"
        y="12.5"
        textAnchor="end"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
        fontSize="7.5"
        fontWeight="700"
        fill="var(--background)"
      >
        TS
      </text>
    </svg>
  );
}

interface FileType {
  readonly extensions: ReadonlyArray<string>;
  readonly colorClassName: string;
  readonly icon: (className: string) => ReactNode;
}

const fileTypes: ReadonlyArray<FileType> = [
  {
    extensions: ["tsx", "jsx"],
    colorClassName: "text-[#1ca1c7] dark:text-[#68cdf2]",
    icon: (className) => <RiReactjsLine aria-hidden className={className} />,
  },
  {
    extensions: ["ts", "mts", "cts"],
    colorClassName: "text-[#1a85d4] dark:text-[#69b1ff]",
    icon: (className) => <TypeScriptIcon className={className} />,
  },
  {
    extensions: ["json", "jsonc"],
    colorClassName: "text-[#d47628] dark:text-[#ffa359]",
    icon: (className) => <RiBracesLine aria-hidden className={className} />,
  },
  {
    extensions: ["md", "mdx"],
    colorClassName: "text-[#199f43] dark:text-[#5ecc71]",
    icon: (className) => <RiMarkdownLine aria-hidden className={className} />,
  },
  {
    extensions: ["css"],
    colorClassName: "text-[#693acf] dark:text-[#9d6afb]",
    icon: (className) => <RiCss3Line aria-hidden className={className} />,
  },
];

const genericFileType: FileType = {
  extensions: [],
  colorClassName: "text-[#84848a] dark:text-[#adadb1]",
  icon: (className) => <RiFileLine aria-hidden className={className} />,
};

export function FileTypeIcon({ fileName, className }: { fileName: string; className?: string }) {
  const extension = fileName.split(".").at(-1)?.toLowerCase() ?? "";
  const fileType = fileTypes.find((candidate) => candidate.extensions.includes(extension)) ?? genericFileType;
  return fileType.icon(cn(fileType.colorClassName, className));
}
