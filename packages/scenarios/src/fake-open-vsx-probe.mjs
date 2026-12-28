import { execFile } from "node:child_process";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { duplexPair } from "node:stream";
import { promisify } from "node:util";

import { askFromWindow } from "./web-files-probe.mjs";

const run = promisify(execFile);

/**
 * Reads the JSON files of a package with `unzip` of the machine, which also checks the checksum of each file.
 *
 * @param {string} folder
 * @param {string} content The bytes of the package in Base64.
 * @returns {Promise<Record<string, unknown>>}
 */
export const readPackage = async (folder, content) => {
  const file = path.join(folder, "extension.vsix");
  await writeFile(file, Buffer.from(content, "base64"));
  const unzip = async (...args) => (await run("unzip", args)).stdout;
  const names = (await unzip("-Z1", file)).trim().split("\n");
  const texts = await Promise.all(names.map((name) => unzip("-p", file, name)));
  return Object.fromEntries(names.map((name, index) => [name, JSON.parse(texts[index])]));
};

/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {string} url
 */
export const readFromWindow = async (app, url) =>
  JSON.parse(Buffer.from((await askFromWindow(app, url)).body, "base64").toString("utf8"));

/**
 * Sends a request to a listener with no proxy and no port, and does not follow a redirect.
 *
 * @param {http.RequestListener} listener
 * @param {string} target
 * @param {string} [method]
 */
export const askListener = async (listener, target, method = "GET") => {
  const [client, socket] = duplexPair();
  http.createServer(listener).emit("connection", socket);
  const request = http.request({ createConnection: () => client, path: target, method }).end();
  const [response] = await once(request, "response");
  const { headers, statusCode: status } = response;
  const body = Buffer.concat(await Array.fromAsync(response)).toString("utf8");
  client.destroy();
  return {
    status,
    origin: headers["access-control-allow-origin"],
    location: headers.location,
    length: headers["content-length"],
    body,
  };
};

/**
 * @param {http.RequestListener} listener
 * @param {string} target
 */
export const readFromListener = async (listener, target) =>
  JSON.parse((await askListener(listener, target)).body);
