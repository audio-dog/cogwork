import { assert, describe, it } from "@effect/vitest";

import { appendDiffOutput, completeDiffOutput, pendingDiffOutput } from "./file-diff-git";

describe("streamed diff fingerprint", () => {
  const cases = [
    { name: "an empty diff", chunks: [], fingerprint: "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=" },
    {
      name: "a diff split across chunks",
      chunks: ["diff --git a/caf", "é.txt b/café.txt\n+h", "éllo\n"],
      fingerprint: "jp9qj3ABFkSfH3GZe2cq2bkI0tW9wusJ7kFgOxUxNm4=",
    },
  ];

  it.each(cases)("is the base64 sha256 of all bytes of $name", ({ chunks, fingerprint }) => {
    const output = completeDiffOutput(chunks.reduce(appendDiffOutput, pendingDiffOutput()));
    assert.strictEqual(output.fingerprint, fingerprint);
  });
});
