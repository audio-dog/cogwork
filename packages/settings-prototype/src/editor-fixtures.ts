import { createRequire } from "node:module";

import * as Effect from "effect/Effect";
import type * as JsonLanguageService from "vscode-json-languageservice";

/**
 * The JSON language service of VS Code, as a library. VS Code, and each editor that starts
 * `vscode-json-languageserver`, gives its completions and its errors from this code. The package
 * has a UMD entry, which Node cannot import by name, so this file loads it with `require`.
 */
const languageService: typeof JsonLanguageService = createRequire(import.meta.url)(
  "vscode-json-languageservice",
);

export type EditorLanguage = "json" | "jsonc";

/**
 * The settings that VS Code gives the service for each language id
 * (`extensions/json-language-features/server/src/jsonServer.ts`, commit 0d17e861).
 */
const documentSettings = {
  json: { comments: "error", trailingCommas: "error" },
  jsonc: { comments: "ignore", trailingCommas: "warning" },
} as const;

export interface EditorFile {
  readonly name: string;
  readonly language: EditorLanguage;
  readonly text: string;
}

export interface EditorSchemaForFiles {
  readonly uri: string;
  readonly fileMatch: ReadonlyArray<string>;
}

/**
 * A `$schema` key with a relative path loads from the folder of the file, as in VS Code
 * (`resolveRelativePath` in the same `jsonServer.ts`). `schemas` are the addresses that the editor
 * can load. `forFiles` is the `json.schemas` setting of
 * the person, which gives a schema to each file that matches a name.
 */
export const makeEditor = (
  schemas: Readonly<Record<string, object>>,
  forFiles: ReadonlyArray<EditorSchemaForFiles> = [],
) => {
  const service = languageService.getLanguageService({
    workspaceContext: {
      resolveRelativePath: (relativePath, resource) => new URL(relativePath, resource).toString(),
    },
    schemaRequestService: (uri) => {
      const schema = schemas[uri];
      return schema === undefined
        ? Promise.reject(new Error(`The editor cannot load ${uri}`))
        : Promise.resolve(JSON.stringify(schema));
    },
  });
  service.configure({ schemas: forFiles.map(({ uri, fileMatch }) => ({ uri, fileMatch: [...fileMatch] })) });
  const open = (file: EditorFile) => {
    const document = languageService.TextDocument.create(`file:///${file.name}`, file.language, 1, file.text);
    return { document, json: service.parseJSONDocument(document) };
  };
  const positionAfter = (file: EditorFile, marker: string) =>
    open(file).document.positionAt(file.text.indexOf(marker) + marker.length);
  return {
    /** Each error and warning that the editor shows, as `line: message`. */
    problems: (file: EditorFile) => {
      const { document, json } = open(file);
      return Effect.promise(() => service.doValidation(document, json, documentSettings[file.language])).pipe(
        Effect.map((diagnostics) =>
          diagnostics
            .map((diagnostic) => `${diagnostic.range.start.line + 1}: ${String(diagnostic.message)}`)
            .toSorted(),
        ),
      );
    },
    /** The completions that the editor offers when the cursor is after the marker. */
    completions: (file: EditorFile, marker: string) => {
      const { document, json } = open(file);
      return Effect.promise(() => service.doComplete(document, positionAfter(file, marker), json)).pipe(
        Effect.map((list) => (list?.items ?? []).map((item) => item.label)),
      );
    },
    /** The text that the editor shows when the pointer is on the marker. */
    hover: (file: EditorFile, marker: string) => {
      const { document, json } = open(file);
      const position = document.positionAt(file.text.indexOf(marker) + 1);
      return Effect.promise(() => service.doHover(document, position, json)).pipe(
        Effect.map((hover) => JSON.stringify(hover?.contents ?? null)),
      );
    },
  };
};
