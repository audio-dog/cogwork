// PROTOTYPE — throwaway. The states of the MCP server dialog of the Tools page of the Settings pages
// prototype (wayfinder ticket #1739): add, edit, import, each validation message, the list after a save.
// Delete this file with the settings-prototype files.

import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/settings-prototype?page=tools";

const dialog = (window) => window.getByRole("dialog");
const inDialog = (window, role, name) => dialog(window).getByRole(role, { name, exact: true });
const field = (window, name) => inDialog(window, "textbox", name);
const press = (window, name) => inDialog(window, "button", name).click();
const pageButton = (window, name) => window.getByRole("button", { name, exact: true });

const openAdd = async (window) => {
  await pageButton(window, "Add server").click();
  await window.getByRole("dialog", { name: "Add an MCP server" }).waitFor();
};

const openAddFor = async (window, kind) => {
  await openAdd(window);
  await field(window, "Name").fill("notes");
  await press(window, kind);
};

const openAddForUrl = async (window) => {
  await openAddFor(window, "URL");
  await field(window, "URL").fill("https://notes.example.com/mcp");
};

const openAddForManualClient = async (window) => {
  await openAddForUrl(window);
  await press(window, "Manual");
  await field(window, "Client ID").fill("cogwork-desktop");
};

const openAddForCommand = async (window) => {
  await openAddFor(window, "Command");
  await field(window, "Command").fill("npx");
};

const addVariable = async (window, name, value) => {
  await press(window, "Add variable");
  await dialog(window).getByRole("textbox", { name: "Variable name" }).last().fill(name);
  await dialog(window).getByLabel(`Value of ${name}`, { exact: true }).last().fill(value);
};

const openEdit = async (window, server) => {
  await pageButton(window, `More for ${server}`).click();
  await window.getByRole("menuitem", { name: "Edit" }).click();
  await window.getByRole("dialog", { name: `Edit ${server}` }).waitFor();
};

const openImport = async (window, found, name) => {
  await pageButton(window, `Add ${found} to Cogwork`).click();
  await window.getByRole("dialog", { name: `Add ${name} to Cogwork` }).waitFor();
};

// The dialog closes below the pointer. The row that is then below the pointer gets its hover look
// late, so the picture is not the same on each run.
const movePointerAway = (window) =>
  window.getByRole("navigation", { name: "Settings sections" }).getByText("Agents", { exact: true }).hover();

const submit = async (window, label) => {
  await press(window, label);
  await dialog(window).waitFor({ state: "hidden" });
  await movePointerAway(window);
};

const submitWithProblem = async (window, message) => {
  await press(window, "Add server");
  const alert = dialog(window).getByRole("alert").filter({ hasText: message });
  await alert.scrollIntoViewIfNeeded();
  await alert.waitFor();
};

const problem = (id, rows, message, fill) => ({
  id: `settings-tools-server-dialog-problem-${id}`,
  rows: `SP-TO-75, ${rows}`,
  place,
  reach: async (window) => {
    await fill(window);
    await submitWithProblem(window, message);
  },
});

const openAddWithManualClient = async (window) => {
  await openAdd(window);
  await press(window, "URL");
  await press(window, "Manual");
  await field(window, "Client ID").waitFor();
};

prototypeStatesScenario({
  title: "Each state of the MCP server dialog of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "MCP servers", level: 2 }),
  states: [
    {
      id: "settings-tools-add-server-dialog",
      rows: "SP-TO-46 to SP-TO-49, SP-TO-52, SP-TO-55 to SP-TO-58, SP-TO-64, SP-TO-73, SP-TO-74",
      place,
      reach: openAdd,
    },
    {
      id: "settings-tools-add-server-dialog-url",
      rows: "SP-TO-52, SP-TO-54, SP-TO-57, SP-TO-58, SP-TO-65, SP-TO-66",
      place,
      reach: async (window) => {
        await openAdd(window);
        await press(window, "URL");
        await field(window, "URL").waitFor();
      },
    },
    {
      id: "settings-tools-add-server-dialog-manual-client",
      rows: "SP-TO-65, SP-TO-67 to SP-TO-71",
      place,
      viewport: { width: 1440, height: 1400 },
      reach: openAddWithManualClient,
    },
    {
      id: "settings-tools-add-server-dialog-form-scrolls",
      rows: "SP-TO-46",
      place,
      reach: openAddWithManualClient,
    },
    {
      id: "settings-tools-add-server-dialog-variables",
      rows: "SP-TO-59 to SP-TO-63",
      place,
      reach: async (window) => {
        await openAdd(window);
        await addVariable(window, "API_KEY", "a secret value");
        await addVariable(window, "LOG_LEVEL", "debug");
        await dialog(window).getByRole("checkbox", { name: "Secret" }).last().click();
        await press(window, "Add variable");
        await dialog(window).getByPlaceholder("API_KEY").last().waitFor();
      },
    },
    {
      id: "settings-tools-add-server-dialog-headers",
      rows: "SP-TO-57 to SP-TO-61",
      place,
      reach: async (window) => {
        await openAdd(window);
        await press(window, "URL");
        await press(window, "Add header");
        await dialog(window).getByRole("textbox", { name: "Header name" }).waitFor();
      },
    },
    {
      id: "settings-tools-add-server-dialog-narrow",
      rows: "SP-TO-46, SP-TO-59",
      place,
      viewport: { width: 600, height: 1000 },
      reach: async (window) => {
        await openAdd(window);
        await addVariable(window, "API_KEY", "a secret value");
      },
    },
    {
      id: "settings-tools-edit-server-dialog-url",
      rows: "SP-TO-47, SP-TO-48, SP-TO-50, SP-TO-53, SP-TO-61, SP-TO-62, SP-TO-65, SP-TO-74",
      place,
      reach: (window) => openEdit(window, "github"),
    },
    {
      id: "settings-tools-edit-server-dialog-command",
      rows: "SP-TO-50, SP-TO-53, SP-TO-56, SP-TO-57, SP-TO-61",
      place,
      reach: (window) => openEdit(window, "postgres"),
    },
    {
      id: "settings-tools-edit-server-dialog-saved-client",
      rows: "SP-TO-65, SP-TO-69",
      place,
      reach: async (window) => {
        await openAddForManualClient(window);
        await dialog(window).getByLabel("Client secret").fill("a secret value");
        await submit(window, "Add server");
        await openEdit(window, "notes");
      },
    },
    {
      id: "settings-tools-import-server-dialog-url",
      rows: "SP-TO-47, SP-TO-48, SP-TO-51, SP-TO-53, SP-TO-101",
      place,
      reach: (window) => openImport(window, "Figma Dev Mode", "figma-dev-mode"),
    },
    {
      id: "settings-tools-import-server-dialog-command",
      rows: "SP-TO-56, SP-TO-72, SP-TO-101",
      place,
      reach: (window) => openImport(window, "filesystem", "filesystem"),
    },
    {
      id: "settings-tools-import-server-dialog-secret-header",
      rows: "SP-TO-62, SP-TO-101",
      place,
      reach: (window) => openImport(window, "stripe", "stripe"),
    },
    {
      id: "settings-tools-import-server-dialog-name-in-use",
      rows: "SP-TO-51",
      place,
      reach: async (window) => {
        await openAdd(window);
        await field(window, "Name").fill("stripe");
        await field(window, "Command").fill("npx");
        await submit(window, "Add server");
        await openImport(window, "stripe", "stripe-2");
      },
    },
    problem("name-not-valid", "SP-TO-76", "Use lowercase letters, digits, - and _", openAdd),
    problem("name-in-use", "SP-TO-77", "Cogwork already has a server with this name.", async (window) => {
      await openAdd(window);
      await field(window, "Name").fill("linear");
    }),
    problem("command-missing", "SP-TO-78", "Enter the command that starts the server.", (window) =>
      openAddFor(window, "Command"),
    ),
    problem("url-missing", "SP-TO-79", "Enter the server's URL.", (window) => openAddFor(window, "URL")),
    problem("url-not-valid", "SP-TO-80", "Enter an http:// or https:// URL.", async (window) => {
      await openAddFor(window, "URL");
      await field(window, "URL").fill("ftp://notes.example.com");
    }),
    problem("client-id-missing", "SP-TO-81", "Enter the client ID you registered.", async (window) => {
      await openAddForUrl(window);
      await press(window, "Manual");
    }),
    problem("issuer-not-valid", "SP-TO-82", "Enter an http:// or https:// URL.", async (window) => {
      await openAddForManualClient(window);
      await field(window, "Issuer, if not the server's own").fill("accounts.example.com");
    }),
    problem("token-endpoint-not-valid", "SP-TO-83", "Enter an http:// or https:// URL.", async (window) => {
      await openAddForManualClient(window);
      await field(window, "Token endpoint, if not on the issuer's address").fill(
        "accounts.example.com/token",
      );
    }),
    problem("variable-name-not-valid", "SP-TO-84", "Give it a name without spaces.", async (window) => {
      await openAddForCommand(window);
      await press(window, "Add variable");
    }),
    problem("variable-name-in-use", "SP-TO-85", "This name is already used above.", async (window) => {
      await openAddForCommand(window);
      await addVariable(window, "API_KEY", "a secret value");
      await addVariable(window, "API_KEY", "a second value");
    }),
    problem("variable-value-missing", "SP-TO-86", "Enter a value, or remove it.", async (window) => {
      await openAddForCommand(window);
      await addVariable(window, "API_KEY", "");
    }),
    {
      id: "settings-tools-server-added-with-manual-client",
      rows: "SP-TO-10, SP-TO-87",
      place,
      reach: async (window) => {
        await openAddForManualClient(window);
        await submit(window, "Add server");
        await pageButton(window, "More for notes").waitFor();
      },
    },
    {
      id: "settings-tools-server-imported",
      rows: "SP-TO-87, SP-TO-103, SP-TO-104",
      place,
      reach: async (window) => {
        await openImport(window, "filesystem", "filesystem");
        await submit(window, "Add server");
        await pageButton(window, "More for filesystem").waitFor();
      },
    },
    {
      id: "settings-tools-server-edited",
      rows: "SP-TO-88, SP-TO-104",
      place,
      reach: async (window) => {
        await openEdit(window, "playwright");
        await field(window, "Arguments, one per line").fill("@playwright/mcp@latest\n--headless");
        await submit(window, "Save");
        await pageButton(window, "Add playwright to Cogwork").waitFor();
      },
    },
  ],
});
