// The Playwright reporter of `prove`. Playwright gives each step a category, and the category of an
// `expect` call is `expect`. A failed `expect` is thus a step of that category with an error.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";

const hasFailedExpectation = (steps) =>
  steps.some(
    (step) => (step.category === "expect" && step.error !== undefined) || hasFailedExpectation(step.steps),
  );

export const readReport = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
};

export default class ProveReporter {
  tests = new Map();

  onTestEnd(test, result) {
    const message = result.error?.message;
    this.tests.set(test.id, {
      title: test.title,
      tags: test.tags,
      status: result.status,
      failedExpectation: hasFailedExpectation(result.steps),
      message: message === undefined ? undefined : stripVTControlCharacters(message).trim(),
      captures: result.attachments.flatMap(({ name, contentType, path: file }) =>
        contentType === "image/png" && file !== undefined ? [{ label: name, path: file }] : [],
      ),
    });
  }

  onEnd() {
    const file = process.env.COGWORK_PROVE_REPORT;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ tests: [...this.tests.values()] }, null, 2)}\n`);
  }

  printsToStdio() {
    return false;
  }
}
