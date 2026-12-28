import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";

import { json } from "./fake-http.mjs";

const registryHost = "open-vsx.org";
const fileHost = "openvsx.eclipsecontent.org";
const version = "1.0.0";
const license = "MIT";
const uiThemes = { light: "vs", dark: "vs-dark" };

const orders = {
  downloadCount: (first, second) => second.downloads - first.downloads,
  rating: (first, second) => second.rating - first.rating,
  timestamp: (first, second) => Date.parse(second.date) - Date.parse(first.date),
  relevance: () => 0,
};

const isRead = (method) => ["GET", "HEAD"].includes(method);

const littleEndian = (fields) =>
  Buffer.concat(
    Object.values(fields).map(([size, value]) => {
      const bytes = Buffer.alloc(size);
      bytes.writeUIntLE(value, 0, size);
      return bytes;
    }),
  );

const zipEntryOf = ({ path, text }) => {
  const name = Buffer.from(path);
  const content = Buffer.from(text);
  const description = littleEndian({
    versionNeeded: [2, 20],
    flags: [2, 0],
    noCompression: [2, 0],
    time: [2, 0],
    firstDateOfTheFormat: [2, 0x21],
    checksum: [4, crc32(content)],
    compressedSize: [4, content.length],
    size: [4, content.length],
    nameLength: [2, name.length],
    extraFieldLength: [2, 0],
  });
  const signature = littleEndian({ localHeader: [4, 0x04034b50] });
  return { name, description, local: Buffer.concat([signature, description, name, content]) };
};

const directoryRecordOf = ({ name, description }, offset) =>
  Buffer.concat([
    littleEndian({ directoryHeader: [4, 0x02014b50], versionMadeBy: [2, 20] }),
    description,
    littleEndian({
      commentLength: [2, 0],
      disk: [2, 0],
      internalAttributes: [2, 0],
      externalAttributes: [4, 0],
      offset: [4, offset],
    }),
    name,
  ]);

const zipOf = (files) => {
  const entries = files.map(zipEntryOf);
  const locals = entries.map(({ local }) => local);
  const directory = Buffer.concat(
    entries.map((entry, index) => directoryRecordOf(entry, Buffer.concat(locals.slice(0, index)).length)),
  );
  const content = Buffer.concat(locals);
  const end = littleEndian({
    endOfDirectory: [4, 0x06054b50],
    disk: [2, 0],
    directoryDisk: [2, 0],
    entriesOfTheDisk: [2, entries.length],
    entries: [2, entries.length],
    directorySize: [4, directory.length],
    directoryOffset: [4, content.length],
    commentLength: [2, 0],
  });
  return Buffer.concat([content, directory, end]);
};

const identityOf = (name) => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, "-");

const manifestOf = ({ identity, name, publisher, themes }) =>
  JSON.stringify({
    publisher,
    name: identity,
    displayName: name,
    version,
    license,
    contributes: {
      themes: themes.map((theme, index) => ({
        label: theme.name,
        uiTheme: uiThemes[theme.mode],
        path: `./themes/${index + 1}.json`,
      })),
    },
  });

const filesOf = (extension) => {
  const { identity, publisher, themes } = extension;
  const manifest = manifestOf(extension);
  const themeFiles = themes.map(({ name, mode, colors }, index) => ({
    path: `extension/themes/${index + 1}.json`,
    text: JSON.stringify({ name, type: mode, colors }),
  }));
  const vsix = zipOf([{ path: "extension/package.json", text: manifest }, ...themeFiles]);
  const checksum = createHash("sha256").update(vsix).digest("hex");
  const packageName = `${publisher}.${identity}-${version}`;
  return [
    { key: "manifest", name: "package.json", bytes: Buffer.from(manifest) },
    { key: "sha256", name: `${packageName}.sha256`, bytes: Buffer.from(checksum) },
    { key: "download", name: `${packageName}.vsix`, bytes: vsix },
  ].map(({ key, name, bytes }) => ({ key, name: encodeURIComponent(name), bytes }));
};

const makeExtension = ({
  downloads = 0,
  rating = 0,
  date = "2026-01-01T00:00:00Z",
  description = "",
  ...given
}) => {
  const extension = { ...given, downloads, rating, date, description, identity: identityOf(given.name) };
  const { publisher, identity } = extension;
  return {
    ...extension,
    folder: `/${encodeURIComponent(publisher)}/${encodeURIComponent(identity)}`,
    files: filesOf(extension),
  };
};

const summaryOf = ({ publisher, identity, name, downloads, rating, date, description }) => ({
  namespace: publisher,
  name: identity,
  displayName: name,
  version,
  downloadCount: downloads,
  averageRating: rating,
  timestamp: date,
  description,
});

const registryPathOf = ({ folder }, file) => `/api${folder}/${version}/file/${file.name}`;

const filePathOf = ({ folder }, file) => `${folder}/${version}/${file.name}`;

const detailsOf = (extension) => ({
  ...summaryOf(extension),
  license,
  repository: extension.source,
  files: Object.fromEntries(
    extension.files.map((file) => [file.key, `https://${registryHost}${registryPathOf(extension, file)}`]),
  ),
});

const hasText = ({ name, publisher, description }, text) =>
  [name, publisher, description].some((value) => value.toLowerCase().includes(text.toLowerCase()));

/**
 * @typedef {object} OpenVsxTheme
 * @property {string} name
 * @property {"light" | "dark"} mode
 * @property {Record<string, string>} colors From a colour key of a VS Code theme to a colour. It needs
 *   `editor.background`, because the app makes no theme without it.
 */

/**
 * @typedef {object} OpenVsxExtension
 * @property {string} name The name that the person sees. The identity is this name in small letters, with "-" for each
 *   other character than a letter or a number: "Night Pack" gives `night-pack`.
 * @property {string} publisher
 * @property {ReadonlyArray<OpenVsxTheme>} themes The variants, in the order of the package.
 * @property {number} [downloads] The count of the downloads, 0 when absent.
 * @property {number} [rating] From 0 to 5, 0 when absent.
 * @property {string} [date] An ISO time, `2026-01-01T00:00:00Z` when absent.
 * @property {string} [description] Empty when absent.
 * @property {string} [source] The `https:` address of the source. When absent, the extension has no source.
 */

/**
 * @typedef {object} OpenVsxRequest
 * @property {string} method
 * @property {string} host
 * @property {string} path The path with the query.
 */

/**
 * The version of each extension is "1.0.0", and its licence is "MIT".
 *
 * @typedef {object} FakeOpenVsx
 * @property {(extension: OpenVsxExtension) => void} extension Adds an extension. A second call with the same name
 *   replaces the extension, which keeps its place in the order `relevance`. It throws when the `colors` of a theme have
 *   no `editor.background`.
 * @property {() => void} hold Holds each later request until `release`.
 * @property {() => void} release Answers each request on hold, and ends the hold. An answer is as the fake is at this
 *   moment. The end of a Scenario calls it too.
 * @property {(status: number) => void} answer Gives each answer of the two hosts this HTTP status and no data, until
 *   `answer(200)`.
 * @property {() => ReadonlyArray<OpenVsxRequest>} requests Each request in the order of the requests, also one on hold
 *   and one with the status 404. One search of a person makes one request with the path `/api/-/search`, and then the
 *   requests for the details of each result. A request for a file is there two times: for `open-vsx.org`, and for
 *   `openvsx.eclipsecontent.org`, to which the first host sends it.
 */

/**
 * @returns {{ hosts: Record<string, import("node:http").RequestListener>, openVsx: FakeOpenVsx }} `hosts` has one
 *   listener for each of the two host names.
 */
export const makeFakeOpenVsx = () => {
  const extensions = new Map();
  const requests = [];
  const state = { status: 200, held: undefined };

  const listed = () => [...extensions.values()];

  const findFile = (pathOf, pathname) =>
    listed()
      .flatMap((extension) => extension.files.map((file) => ({ extension, file })))
      .find(({ extension, file }) => pathOf(extension, file) === pathname);

  const search = (response, query) => {
    const parameters = new URLSearchParams(query);
    const sortBy = parameters.get("sortBy");
    if (!Object.hasOwn(orders, sortBy)) return json(response, 404, {});
    const found = listed().filter((extension) => hasText(extension, parameters.get("query") ?? ""));
    json(response, 200, { extensions: found.toSorted(orders[sortBy]).map(summaryOf) });
  };

  const answerRegistry = (response, { method, pathname, query }) => {
    const target = `${method} ${pathname}`;
    if (target === "GET /api/-/search") return search(response, query);
    const extension = listed().find(({ folder }) => target === `GET /api${folder}`);
    if (extension !== undefined) return json(response, 200, detailsOf(extension));
    const found = findFile(registryPathOf, pathname);
    if (found === undefined || !isRead(method)) return json(response, 404, {});
    const location = `https://${fileHost}${filePathOf(found.extension, found.file)}`;
    response.writeHead(302, { location }).end();
  };

  const answerFile = (response, { method, pathname }) => {
    const found = findFile(filePathOf, pathname);
    if (found === undefined || !isRead(method)) return json(response, 404, {});
    const { bytes } = found.file;
    response.writeHead(200, { "content-length": bytes.length }).end(bytes);
  };

  const listenerOf = (host, answer) => (request, response) => {
    const { method, url: path } = request;
    requests.push({ method, host, path });
    const send = () => {
      response.setHeader("access-control-allow-origin", "*");
      if (state.status !== 200) return json(response, state.status, {});
      const [pathname, query] = path.split("?");
      answer(response, { method, pathname, query });
    };
    if (state.held === undefined) return send();
    state.held.push(send);
  };

  return {
    hosts: {
      [registryHost]: listenerOf(registryHost, answerRegistry),
      [fileHost]: listenerOf(fileHost, answerFile),
    },
    openVsx: {
      extension: (given) => {
        const colorless = given.themes.find(({ colors }) => !Object.hasOwn(colors, "editor.background"));
        if (colorless !== undefined)
          throw new Error(`The theme \`${colorless.name}\` has no colour \`editor.background\`.`);
        const extension = makeExtension(given);
        extensions.set(extension.identity, extension);
      },
      hold: () => {
        state.held ??= [];
      },
      release: () => {
        const held = state.held ?? [];
        state.held = undefined;
        held.forEach((send) => send());
      },
      answer: (status) => {
        state.status = status;
      },
      requests: () => [...requests],
    },
  };
};
