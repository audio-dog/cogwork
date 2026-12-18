// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@cogwork/ui/components/combobox";
import { cn } from "@cogwork/ui/lib/utils";
import { RiBox3Line } from "@remixicon/react";
import type { CSSProperties, ReactNode } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import {
  defaultCodeFamily,
  defaultSansFamily,
  installedFonts,
} from "./settings-prototype-page-appearance-data";
import { FileTypeIcon } from "./settings-prototype-page-appearance-file-icon";
import { RowProblemMark } from "./settings-prototype-problems";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { SettingRow, SettingsLayoutSection, SettingValueControl } from "./settings-prototype-row";

const isMac = navigator.platform.startsWith("Mac");

const sansFallback = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const monoFallback = `"${defaultCodeFamily}", "SFMono-Regular", Menlo, Consolas, monospace`;

const fontStack = (families: ReadonlyArray<string>, fallback: string) =>
  [...families.flatMap((family) => (family.length > 0 ? [`"${family}"`] : [])), fallback].join(", ");

function useFamily(familyKey: string) {
  return String(useSetting(familyKey).value ?? "").trim();
}

function useFontStyle(familyKey: string, sizeKey: string, fallbackFamily: string): CSSProperties {
  const family = useFamily(familyKey);
  const size = Number(useSetting(sizeKey).value);
  return { fontFamily: fontStack([family], fallbackFamily), fontSize: size };
}

const promptChipClassName =
  "inline-flex max-w-full items-center gap-[0.2em] rounded-sm leading-[normal] font-medium text-primary [&_svg]:block [&_svg]:size-[1em] [&_svg]:shrink-0 [&_svg]:self-center";

function PromptChipLabel({ children }: { children: ReactNode }) {
  return (
    <span className="block min-w-0 self-baseline overflow-x-clip text-ellipsis whitespace-nowrap">
      {children}
    </span>
  );
}

function PromptSkillChip({ name }: { name: string }) {
  return (
    <span data-context-chip="skill" className={promptChipClassName}>
      <RiBox3Line aria-hidden />
      <PromptChipLabel>{name}</PromptChipLabel>
    </span>
  );
}

function PromptFileChip({ fileName }: { fileName: string }) {
  return (
    <span data-context-chip="file" className={promptChipClassName}>
      <FileTypeIcon fileName={fileName} />
      <PromptChipLabel>{fileName}</PromptChipLabel>
    </span>
  );
}

function PromptFontPreview() {
  const promptFamily = useFamily("typography.promptFamily");
  const interfaceFamily = useFamily("typography.interfaceFamily");
  const size = Number(useSetting("typography.promptSize").value);
  return (
    <div
      aria-label="Prompt font preview"
      className="mt-1 mb-2 rounded-lg border border-border bg-background px-3 py-2"
      style={{ fontFamily: fontStack([promptFamily, interfaceFamily], sansFallback), fontSize: size }}
    >
      Use <PromptSkillChip name="frontend-design" /> to fix the flaky test in{" "}
      <PromptFileChip fileName="settings-store.test.ts" /> and align the header with{" "}
      <PromptFileChip fileName="settings-row.tsx" /> before shipping.
    </div>
  );
}

const diffPreviewLines = [
  { mark: " ", text: "export function formatUser(user: User) {", className: "" },
  { mark: "-", text: "  return user.name.toUpperCase();", className: "bg-red-500/15" },
  { mark: "+", text: "  return `${user.name} <${user.email}>`; // 0O 1lI", className: "bg-green-500/15" },
  { mark: " ", text: "}", className: "" },
] as const;

function CodeFontPreview() {
  const style = useFontStyle("typography.codeFamily", "typography.codeSize", monoFallback);
  return (
    <div className="mt-1 mb-2 overflow-hidden rounded-lg border border-border bg-background" style={style}>
      <div className="border-b border-border/60 px-3 py-1.5 text-muted-foreground">src/formatUser.ts</div>
      {diffPreviewLines.map((line) => (
        <div key={line.text} className={cn("flex gap-2 px-3 whitespace-pre", line.className)}>
          <span className="text-muted-foreground select-none">{line.mark}</span>
          <span>{line.text}</span>
        </div>
      ))}
    </div>
  );
}

const terminalPreviewLines = [
  "→ cogwork git:(main) ✗ pnpm build",
  "",
  "  VITE v7.1.1  ready in 1.24s",
  "",
  "  ✓ 85 passed   △ 2 warnings   ✗ 0 failed",
  "",
  "→ cogwork git:(main) ✗ ",
] as const;

function TerminalFontPreview({ familyKey, sizeKey }: { familyKey: string; sizeKey: string }) {
  const style = useFontStyle(familyKey, sizeKey, monoFallback);
  return (
    <pre
      aria-label="Terminal font preview"
      className="mt-1 mb-2 overflow-hidden rounded-lg border border-border bg-background px-3 py-2"
      style={style}
    >
      {terminalPreviewLines.join("\n")}
    </pre>
  );
}

const defaultFontValue = "__default__";

function FontFamilyPicker({
  familyKey,
  title,
  defaultFamily,
  requireMonospace,
}: {
  familyKey: string;
  title: string;
  defaultFamily: string;
  requireMonospace: boolean;
}) {
  const family = useSetting(familyKey);
  const selectedFamily = String(family.value ?? "").trim();
  const selectedValue = selectedFamily.length === 0 ? defaultFontValue : selectedFamily;
  const families = installedFonts.flatMap((font) =>
    font.monospace || !requireMonospace ? [font.family] : [],
  );
  const familyOf = (item: string) => (item === defaultFontValue ? defaultFamily : item);
  return (
    <Combobox
      items={[defaultFontValue, ...families]}
      itemToStringLabel={familyOf}
      autoHighlight
      value={selectedValue}
      onValueChange={(next) => {
        if (next !== null) family.set(next === defaultFontValue ? "" : next);
      }}
    >
      <ComboboxTrigger
        aria-label={`${title} family`}
        render={<Button variant="outline" size="sm" className="w-full min-w-0 justify-between font-normal" />}
      >
        <span className="min-w-0 truncate">{familyOf(selectedValue)}</span>
      </ComboboxTrigger>
      <ComboboxContent aria-label={`${title} family`} align="end" className="w-72">
        <ComboboxInput showTrigger={false} placeholder="Search fonts…" aria-label="Search fonts" />
        <ComboboxEmpty>No fonts found.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              <span
                className="min-w-0 flex-1 truncate"
                style={{ fontFamily: fontStack([familyOf(item)], "inherit") }}
              >
                {familyOf(item)}
              </span>
              {item === defaultFontValue ? (
                <span className="shrink-0 text-[0.625rem] text-muted-foreground/60">System default</span>
              ) : null}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function FontRow({
  familyKey,
  sizeKey,
  title,
  description,
  defaultFamily,
  requireMonospace = false,
  children,
}: {
  familyKey: string;
  sizeKey: string;
  defaultFamily: string;
  requireMonospace?: boolean;
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  const { meta, state } = useSettingsPrototype();
  const family = useSetting(familyKey);
  const size = useSetting(sizeKey);
  const shownTitle = title ?? family.definition.title;
  const canReset = [familyKey, sizeKey].some((key) =>
    isSetInWritableFile(meta.files, state.levelProjectId, key),
  );
  return (
    <SettingsRow
      id={settingRowId(familyKey)}
      title={shownTitle}
      description={description ?? family.definition.description}
      reset={
        canReset ? (
          <SettingResetButton
            ariaLabel={meta.words.reset.ariaLabel(shownTitle)}
            tooltip={meta.words.reset.machine}
            onClick={() => {
              family.reset();
              size.reset();
            }}
          />
        ) : null
      }
      problemMark={<RowProblemMark problems={[...family.problems, ...size.problems]} />}
      control={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto @min-[32rem]/settings-row:flex-nowrap">
          <div className="flex min-w-36 flex-1 sm:w-44 sm:flex-none">
            <FontFamilyPicker
              familyKey={familyKey}
              title={shownTitle}
              defaultFamily={defaultFamily}
              requireMonospace={requireMonospace}
            />
          </div>
          <SettingValueControl settingKey={sizeKey} />
        </div>
      }
    >
      {children}
    </SettingsRow>
  );
}

function InterfaceAndPromptFontRows() {
  const interfaceFamily = useFamily("typography.interfaceFamily");
  return (
    <>
      <FontRow
        familyKey="typography.interfaceFamily"
        sizeKey="typography.interfaceSize"
        defaultFamily={defaultSansFamily}
      />
      <FontRow
        familyKey="typography.promptFamily"
        sizeKey="typography.promptSize"
        defaultFamily={interfaceFamily || defaultSansFamily}
      >
        <PromptFontPreview />
      </FontRow>
    </>
  );
}

function MonospaceFontRow() {
  return (
    <FontRow
      familyKey="typography.codeFamily"
      sizeKey="typography.codeSize"
      title="Monospace font"
      description="Code blocks, diffs, file previews, and the terminal."
      defaultFamily={defaultCodeFamily}
      requireMonospace
    >
      <CodeFontPreview />
      <TerminalFontPreview familyKey="typography.codeFamily" sizeKey="typography.codeSize" />
    </FontRow>
  );
}

function CodeAndTerminalFontRows() {
  return (
    <>
      <FontRow
        familyKey="typography.codeFamily"
        sizeKey="typography.codeSize"
        defaultFamily={defaultCodeFamily}
        requireMonospace
      >
        <CodeFontPreview />
      </FontRow>
      <FontRow
        familyKey="typography.terminalFamily"
        sizeKey="typography.terminalSize"
        defaultFamily={defaultCodeFamily}
        requireMonospace
      >
        <TerminalFontPreview familyKey="typography.terminalFamily" sizeKey="typography.terminalSize" />
      </FontRow>
    </>
  );
}

const terminalFontRowId = settingRowId("typography.terminalFamily");

export function TypographySection() {
  const { state } = useSettingsPrototype();
  const separate = useSetting("typography.separateFonts");
  const showsSeparate = separate.value === true || state.jumpTargetId === terminalFontRowId;
  return (
    <SettingsLayoutSection id="typography">
      <InterfaceAndPromptFontRows />
      {showsSeparate ? <CodeAndTerminalFontRows /> : <MonospaceFontRow />}
      <SettingRow settingKey="typography.wordWrap" />
      <AdvancedSettings
        targetIds={[settingRowId("typography.separateFonts"), settingRowId("typography.fontSmoothing")]}
      >
        <SettingRow settingKey="typography.separateFonts" />
        {isMac ? <SettingRow settingKey="typography.fontSmoothing" /> : null}
      </AdvancedSettings>
    </SettingsLayoutSection>
  );
}
