// PROTOTYPE — throwaway. The states of the section "Snooze" of the Threads page of the Settings pages
// prototype (wayfinder ticket #1739). The list reads the clock of the window, so `weekdays` reads the
// same clock. Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const page = "/settings-prototype?page=threads";

const showSnooze = (window) =>
  window.getByRole("heading", { name: "Usage limits", exact: true }).scrollIntoViewIfNeeded();
const line = (window, words) =>
  window.getByRole("group", { name: /^Snooze option \d$/ }).filter({ hasText: words });
const whenOf = (window, words) => line(window, words).getByRole("combobox", { name: "When" });
const amountOfLastDuration = (window) => window.getByRole("spinbutton", { name: "Amount" }).last();
const pick = async (window, select, option) => {
  const trigger = await select.elementHandle();
  await select.click();
  await window.getByRole("option", { name: option, exact: true }).click();
  await window.waitForFunction((element) => document.activeElement === element, trigger);
};
const inTurn = async (count, act) => {
  for (const turn of Array.from({ length: count }, () => act)) await turn();
};
const weekdays = (window) =>
  window.evaluate(() => {
    const name = (daysAhead) =>
      new Date(Date.now() + daysAhead * 86_400_000).toLocaleDateString("en-US", { weekday: "long" });
    return { today: name(0), tomorrow: name(1), later: [name(2), name(3)].find((day) => day !== "Monday") };
  });

prototypeStatesScenario({
  title: "Each state of the section Snooze of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Threads", level: 1 }),
  states: [
    {
      id: "settings-threads-snooze-when-select-open",
      rows: "SP-TH-41",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await window.getByRole("combobox", { name: "When" }).first().click();
        await window.getByRole("option", { name: "Sunday" }).waitFor();
      },
    },
    {
      id: "settings-threads-snooze-unit-select-open",
      rows: "SP-TH-45",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await window.getByRole("combobox", { name: "Unit" }).last().click();
        await window.getByRole("option", { name: "days" }).waitFor();
      },
    },
    {
      id: "settings-threads-snooze-amount-at-maximum",
      rows: "SP-TH-39, SP-TH-42, SP-TH-44, SP-TH-45, SP-TH-47",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await amountOfLastDuration(window).fill("9999");
        await window.keyboard.press("Enter");
        await window.getByText("In 30 days").first().waitFor();
      },
    },
    {
      id: "settings-threads-snooze-duplicate",
      rows: "SP-TH-49",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await amountOfLastDuration(window).fill("1");
        await window.keyboard.press("Enter");
        await window.getByText("Duplicate of an option above").waitFor();
      },
    },
    {
      id: "settings-threads-snooze-passed-for-today",
      rows: "SP-TH-46, SP-TH-48, SP-TH-52",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await line(window, /Today/).getByLabel("Time").fill("00:00");
        await window.getByText("Passed for today").waitFor();
      },
    },
    {
      id: "settings-threads-snooze-same-time",
      rows: "SP-TH-50, SP-TH-52",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        const { tomorrow } = await weekdays(window);
        await pick(window, whenOf(window, /Monday/), tomorrow);
        await window.getByText("Same time as an option above").waitFor();
      },
    },
    {
      id: "settings-threads-snooze-menu-same-labels",
      rows: "SP-TH-52",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await line(window, /Monday/)
          .getByLabel("Time")
          .fill("10:00");
        await pick(window, whenOf(window, /Monday/), "Tomorrow");
        await window.getByText(/Menu now: .*Tomorrow 10:00/).waitFor();
      },
    },
    {
      id: "settings-threads-snooze-weekday-labels",
      rows: "SP-TH-41, SP-TH-47",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        const { today, later } = await weekdays(window);
        await pick(window, whenOf(window, /Tomorrow/), today);
        await pick(window, whenOf(window, /Today/), later);
        await window.getByRole("combobox", { name: "When" }).filter({ hasText: later }).waitFor();
      },
    },
    {
      id: "settings-threads-snooze-limit",
      rows: "SP-TH-39, SP-TH-54, SP-TH-55",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await inTurn(3, () => window.getByRole("button", { name: "Add option" }).click());
        await window.getByText("Up to 8 options").waitFor();
      },
    },
    {
      id: "settings-threads-snooze-empty",
      rows: "SP-TH-39, SP-TH-51, SP-TH-53",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await inTurn(5, () => window.getByRole("button", { name: "Remove snooze option 1" }).click());
        await window.getByText("Menus offer only Custom…").waitFor();
      },
    },
    {
      id: "settings-threads-snooze-reset-tooltip",
      rows: "SP-TH-39",
      place: page,
      reach: async (window) => {
        await showSnooze(window);
        await window.getByRole("button", { name: "Remove snooze option 5" }).click();
        await window.getByRole("button", { name: "Reset snooze options to default" }).hover();
        await window.getByText("Reset to default", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-threads-snooze-narrow",
      rows: "SP-TH-40",
      place: page,
      viewport: { width: 520, height: 1000 },
      reach: (window) => window.getByRole("button", { name: "Add option" }).scrollIntoViewIfNeeded(),
    },
  ],
});
