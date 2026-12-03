import {
  ResourceReference,
  type ResourceSystem,
  RunPlanWorkContextComment,
  RunPlanWorkContextProse,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import { resourceReferencesOf } from "./resource-references";

const page = "418901189afa81488871fa3f216fdedf";
const row = "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d";
const view = "0f0e0d0c0b0a09080706050403020100";
const block = "abcdefabcdefabcdefabcdefabcdef12";

const proseOf = (body: string, comments: ReadonlyArray<string> = []) =>
  RunPlanWorkContextProse.make({
    body,
    comments: comments.map((comment) =>
      RunPlanWorkContextComment.make({
        author: "Taylor",
        authorAssociation: null,
        body: comment,
        createdAtMillis: 1,
      }),
    ),
  });

const referenceTo = (system: ResourceSystem) => (id: string, url: string, anchor?: string) => {
  const reference = { system, id, url };
  return ResourceReference.make(anchor === undefined ? reference : { ...reference, anchor });
};
const notion = referenceTo("notion");
const magicPatterns = referenceTo("magic-patterns");

describe("resourceReferencesOf", () => {
  const cases: ReadonlyArray<{ readonly name: string; readonly body: string; readonly expected: unknown }> = [
    {
      name: "a page link under a workspace and title",
      body: `Spec: https://app.notion.com/p/scribehow/Copy-Setup-Link-for-IT-SSO-SCIM-${page}?source=copy_link`,
      expected: [
        notion(
          page,
          `https://app.notion.com/p/scribehow/Copy-Setup-Link-for-IT-SSO-SCIM-${page}?source=copy_link`,
        ),
      ],
    },
    {
      name: "a dashed page id",
      body: "https://www.notion.so/acme/41890118-9afa-8148-8871-fa3f216fdedf",
      expected: [notion(page, "https://www.notion.so/acme/41890118-9afa-8148-8871-fa3f216fdedf")],
    },
    {
      name: "an open database row",
      body: `https://www.notion.so/acme/${page}?v=${view}&p=${row}&pm=s`,
      expected: [notion(row, `https://www.notion.so/acme/${page}?v=${view}&p=${row}&pm=s`)],
    },
    {
      name: "a database view",
      body: `https://notion.so/acme/${page}?v=${view}`,
      expected: [notion(page, `https://notion.so/acme/${page}?v=${view}`)],
    },
    {
      name: "a block anchor",
      body: `https://notion.com/Plan-${page}#${block}`,
      expected: [notion(page, `https://notion.com/Plan-${page}#${block}`, block)],
    },
    {
      name: "a published site link at the end of a markdown link",
      body: `See [the plan](https://acme.notion.site/Plan-${page}).`,
      expected: [notion(page, `https://acme.notion.site/Plan-${page}`)],
    },
    {
      name: "the last of two ids in the path",
      body: `https://www.notion.com/${row}/Plan-${page}`,
      expected: [notion(page, `https://www.notion.com/${row}/Plan-${page}`)],
    },
    {
      name: "a title that holds a hex run",
      body: `https://www.notion.so/deadbeef-cafe-babe-face-${page}`,
      expected: [notion(page, `https://www.notion.so/deadbeef-cafe-babe-face-${page}`)],
    },
    {
      name: "an open database row in Slack's escaped text",
      body: `<https://www.notion.so/acme/${page}?v=${view}&amp;p=${row}|Tasks>`,
      expected: [notion(row, `https://www.notion.so/acme/${page}?v=${view}&p=${row}`)],
    },
    {
      name: "a backslash in the authority as the parsed URL",
      body: `https://notion.so\\@evil.test/Plan-${page}`,
      expected: [notion(page, `https://notion.so/@evil.test/Plan-${page}`)],
    },
    {
      name: "non-Notion links, a custom domain, and a bare id",
      body: `https://example.com/Plan-${page} https://docs.acme.com/Plan-${page} https://notion.so.evil.test/${page} ${page}`,
      expected: [],
    },
    {
      name: "Notion hosts behind credentials, a port, or plain http",
      body: `https://evil.test@notion.so/${page} https://notion.so:8443/${page} http://notion.so/${page}`,
      expected: [],
    },
    {
      name: "a Magic Patterns editor design",
      body: "Design: https://www.magicpatterns.com/c/ab12cd34ef.",
      expected: [magicPatterns("ab12cd34ef", "https://www.magicpatterns.com/c/ab12cd34ef")],
    },
    {
      name: "a Magic Patterns legacy canvas without www",
      body: "https://magicpatterns.com/s/canvas42",
      expected: [magicPatterns("canvas42", "https://magicpatterns.com/s/canvas42")],
    },
    {
      name: "a Magic Patterns inspiration",
      body: "[idea](https://www.magicpatterns.com/inspiration/xy99)",
      expected: [magicPatterns("xy99", "https://www.magicpatterns.com/inspiration/xy99")],
    },
    {
      name: "a published or preview Magic Patterns design",
      body: "https://project-sleek-dashboard-123.magicpatterns.app/settings",
      expected: [
        magicPatterns(
          "sleek-dashboard-123",
          "https://project-sleek-dashboard-123.magicpatterns.app/settings",
        ),
      ],
    },
    {
      name: "a Magic Patterns OS",
      body: "https://www.magicpatterns.com/os/os77",
      expected: [magicPatterns("os77", "https://www.magicpatterns.com/os/os77")],
    },
    {
      name: "one file in a Magic Patterns OS",
      body: "https://magicpatterns.com/os/os77?file=file5",
      expected: [magicPatterns("os77", "https://magicpatterns.com/os/os77?file=file5", "file5")],
    },
    {
      name: "a blank OS file and a file query outside an OS as no anchor",
      body: "https://magicpatterns.com/os/os77?file=+ https://magicpatterns.com/c/ab12?file=file5",
      expected: [
        magicPatterns("os77", "https://magicpatterns.com/os/os77?file=+"),
        magicPatterns("ab12", "https://magicpatterns.com/c/ab12?file=file5"),
      ],
    },
    {
      name: "a Notion page and a Magic Patterns design that share an id",
      body: `https://www.notion.so/Plan-${page} https://magicpatterns.com/c/${page}`,
      expected: [
        notion(page, `https://www.notion.so/Plan-${page}`),
        magicPatterns(page, `https://magicpatterns.com/c/${page}`),
      ],
    },
    {
      name: "Magic Patterns design systems, profiles, the dashboard, custom domains, and empty ids",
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
  ];

  for (const { name, body, expected } of cases) {
    it(`reads ${name}`, () => {
      assert.deepStrictEqual(resourceReferencesOf(proseOf(body)), expected);
    });
  }

  it("reads links in comments and keeps the first link to each resource", () => {
    const pageUrl = `https://www.notion.so/Plan-${page}`;
    const rowUrl = `https://www.notion.so/Tasks-${row}`;

    assert.deepStrictEqual(
      resourceReferencesOf(
        proseOf(`Plan: ${pageUrl}`, [`Still https://www.notion.so/Renamed-${page}? See ${rowUrl}`]),
      ),
      [notion(page, pageUrl), notion(row, rowUrl)],
    );
  });
});
