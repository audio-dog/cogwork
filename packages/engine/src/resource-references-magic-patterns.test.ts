import { ResourceReference, RunPlanWorkContextProse } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import { resourceReferencesOf } from "./resource-references";

const magicPatterns = (id: string, url: string, anchor?: string) => {
  const reference = { system: "magic-patterns", id, url } as const;
  return ResourceReference.make(anchor === undefined ? reference : { ...reference, anchor });
};

describe("resourceReferencesOf for Magic Patterns", () => {
  const cases: ReadonlyArray<{ readonly name: string; readonly body: string; readonly expected: unknown }> = [
    {
      name: "an editor design",
      body: "Design: https://www.magicpatterns.com/c/ab12cd34ef.",
      expected: [magicPatterns("ab12cd34ef", "https://www.magicpatterns.com/c/ab12cd34ef")],
    },
    {
      name: "a legacy canvas without www",
      body: "https://magicpatterns.com/s/canvas42",
      expected: [magicPatterns("canvas42", "https://magicpatterns.com/s/canvas42")],
    },
    {
      name: "an inspiration",
      body: "[idea](https://www.magicpatterns.com/inspiration/xy99)",
      expected: [magicPatterns("xy99", "https://www.magicpatterns.com/inspiration/xy99")],
    },
    {
      name: "a published or preview design",
      body: "https://project-sleek-dashboard-123.magicpatterns.app/settings",
      expected: [
        magicPatterns(
          "sleek-dashboard-123",
          "https://project-sleek-dashboard-123.magicpatterns.app/settings",
        ),
      ],
    },
    {
      name: "an OS",
      body: "https://www.magicpatterns.com/os/os77",
      expected: [magicPatterns("os77", "https://www.magicpatterns.com/os/os77")],
    },
    {
      name: "one file in an OS",
      body: "https://magicpatterns.com/os/os77?file=file5",
      expected: [magicPatterns("os77", "https://magicpatterns.com/os/os77?file=file5", "file5")],
    },
    {
      name: "a file query outside an OS as no anchor",
      body: "https://magicpatterns.com/c/ab12?file=file5",
      expected: [magicPatterns("ab12", "https://magicpatterns.com/c/ab12?file=file5")],
    },
    {
      name: "design systems, profiles, the dashboard, custom domains, and empty ids",
      body: [
        "https://www.magicpatterns.com/design-systems/ds1",
        "https://www.magicpatterns.com/@person",
        "https://www.magicpatterns.com/dashboard",
        "https://designs.acme.com/c/ab12",
        "https://acme.magicpatterns.app/",
        "https://magicpatterns.com/c/",
        "https://magicpatterns.com.evil.test/c/ab12",
      ].join(" "),
      expected: [],
    },
    {
      name: "Magic Patterns hosts behind credentials, a port, or plain http",
      body: "https://evil.test@magicpatterns.com/c/ab12 https://magicpatterns.com:8443/c/ab12 http://magicpatterns.com/c/ab12",
      expected: [],
    },
  ];

  for (const { name, body, expected } of cases) {
    it(`reads ${name}`, () => {
      assert.deepStrictEqual(
        resourceReferencesOf(RunPlanWorkContextProse.make({ body, comments: [] })),
        expected,
      );
    });
  }
});
