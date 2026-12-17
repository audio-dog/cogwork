// PROTOTYPE — throwaway (#1739).
import { Input } from "@cogwork/ui/components/input";
import { cn } from "@cogwork/ui/lib/utils";
import type { CSSProperties, ReactNode } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import { defaultCodeFamily } from "./settings-prototype-page-appearance-data";
import { RowProblemMark } from "./settings-prototype-problems";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { SettingRow, SettingsLayoutSection, SettingValueControl } from "./settings-prototype-row";
import { SettingSourceMark } from "./settings-prototype-source";

const isMac = navigator.platform.startsWith("Mac");

function useFontStyle(familyKey: string, sizeKey: string, fallbackFamily: string): CSSProperties {
  const family = String(useSetting(familyKey).value ?? "").trim();
  const size = Number(useSetting(sizeKey).value);
  return {
    fontFamily: family.length > 0 ? `"${family}", ${fallbackFamily}` : fallbackFamily,
    fontSize: size,
  };
}

const monoFallback = `"${defaultCodeFamily}", "SFMono-Regular", Menlo, Consolas, monospace`;

function PromptFontPreview({ familyKey }: { familyKey: string }) {
  const style = useFontStyle(familyKey, "typography.promptSize", "inherit");
  return (
    <div
      aria-label="Prompt font preview"
      className="mt-1 mb-2 rounded-lg border border-border bg-background px-3 py-2"
      style={style}
    >
      Use <span className="text-primary">$frontend-design</span> to fix the flaky test in{" "}
      <span className="rounded-sm bg-muted px-1">surface.test.ts</span> and align the header with{" "}
      <span className="rounded-sm bg-muted px-1">SettingsPanels.tsx</span> before shipping.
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

function FontFamilyInput({ familyKey, title }: { familyKey: string; title: string }) {
  const family = useSetting(familyKey);
  const control = family.definition.control;
  const text = String(family.value ?? "");
  return (
    <Input
      key={text}
      aria-label={`${title} family`}
      autoCapitalize="off"
      autoComplete="off"
      className="h-7 min-w-0 flex-1"
      maxLength={200}
      placeholder={control.kind === "text" ? control.placeholder : undefined}
      spellCheck={false}
      defaultValue={text}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (next !== text) family.set(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

function FontRow({
  familyKey,
  sizeKey,
  title,
  description,
  children,
}: {
  familyKey: string;
  sizeKey: string;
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
      sourceMark={
        <>
          <SettingSourceMark settingKey={familyKey} />
          <RowProblemMark problems={[...family.problems, ...size.problems]} />
        </>
      }
      control={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto @min-[32rem]/settings-row:flex-nowrap">
          <div className="flex min-w-36 flex-1 sm:w-44 sm:flex-none">
            <FontFamilyInput familyKey={familyKey} title={shownTitle} />
          </div>
          <SettingValueControl settingKey={sizeKey} />
        </div>
      }
    >
      {children}
    </SettingsRow>
  );
}

function SimpleFontRows() {
  return (
    <>
      <FontRow familyKey="typography.interfaceFamily" sizeKey="typography.interfaceSize">
        <PromptFontPreview familyKey="typography.interfaceFamily" />
      </FontRow>
      <FontRow
        familyKey="typography.codeFamily"
        sizeKey="typography.codeSize"
        title="Monospace font"
        description="Code blocks, diffs, file previews, and the terminal."
      >
        <CodeFontPreview />
        <TerminalFontPreview familyKey="typography.codeFamily" sizeKey="typography.codeSize" />
      </FontRow>
    </>
  );
}

function SeparateFontRows() {
  return (
    <>
      <FontRow familyKey="typography.interfaceFamily" sizeKey="typography.interfaceSize" />
      <FontRow familyKey="typography.promptFamily" sizeKey="typography.promptSize">
        <PromptFontPreview familyKey="typography.promptFamily" />
      </FontRow>
      <FontRow familyKey="typography.codeFamily" sizeKey="typography.codeSize">
        <CodeFontPreview />
      </FontRow>
      <FontRow familyKey="typography.terminalFamily" sizeKey="typography.terminalSize">
        <TerminalFontPreview familyKey="typography.terminalFamily" sizeKey="typography.terminalSize" />
      </FontRow>
    </>
  );
}

const separateFontRowIds = ["typography.promptFamily", "typography.terminalFamily"].map(settingRowId);

export function TypographySection() {
  const { state } = useSettingsPrototype();
  const separate = useSetting("typography.separateFonts");
  const jumpsToSeparateRow = state.jumpTargetId !== null && separateFontRowIds.includes(state.jumpTargetId);
  const showsSeparate = separate.value === true || jumpsToSeparateRow;
  return (
    <SettingsLayoutSection id="typography">
      {showsSeparate ? <SeparateFontRows /> : <SimpleFontRows />}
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
