// @vitest-environment happy-dom

import { Button } from "@cogwork/ui/components/button";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ComposerCard } from "./composer-card";

const render = (places: ComponentProps<typeof ComposerCard>) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(<ComposerCard {...places} />);
  const surface = page.querySelector("[data-slot=composer-surface]");
  if (!surface) throw new Error("The composer card has no surface");
  return { page, surface };
};

const textsOf = (elements: Iterable<Element>) => Array.from(elements, (element) => element.textContent);

const filledPlaces = {
  above: <p>Above</p>,
  top: <p>Top</p>,
  textField: <p>Text field</p>,
  paperclip: <p>Paperclip</p>,
  modelButton: <p>Model</p>,
  permissionChip: <p>Permission chip</p>,
  primaryButton: <p>Primary</p>,
  workspaceControl: <p>Workspace</p>,
  branchControl: <p>Branch</p>,
  permissionControl: <p>Permission control</p>,
};

describe("ComposerCard", () => {
  it("keeps the fill of a card while a button in its footer is disabled", () => {
    const enabled = render({ primaryButton: <Button>Send</Button> }).surface;
    const disabled = render({ primaryButton: <Button disabled>Send</Button> }).surface;
    const classes = [...disabled.classList];

    expect(disabled.querySelector("button:disabled")).not.toBeNull();
    expect(classes).toEqual([...enabled.classList]);
    expect(classes).toContain("bg-card");
    expect(classes.filter((name) => name.startsWith("has-disabled:"))).toEqual([]);
  });

  it("shows the content of each place at its place", () => {
    const { page, surface } = render(filledPlaces);
    const [top, textField, footer] = surface.children;
    const below = page.firstElementChild?.lastElementChild;

    expect(surface.previousElementSibling?.textContent).toBe("Above");
    expect(textsOf([top, textField])).toEqual(["Top", "Text field"]);
    expect(textsOf(footer.children)).toEqual(["Paperclip", "ModelPermission chipPrimary"]);
    expect(textsOf(below?.children ?? [])).toEqual(["Workspace", "BranchPermission control"]);
  });

  it.each(Object.entries(filledPlaces))(
    "renders no element of a different place when only %s has content",
    (place, content) => {
      const { page, surface } = render({ [place]: content });
      const withoutText = [...page.querySelectorAll("*")].filter((element) => element.textContent === "");

      expect(textsOf(page.querySelectorAll("p"))).toHaveLength(1);
      expect(withoutText.filter((element) => !element.contains(surface))).toEqual([]);
    },
  );
});
