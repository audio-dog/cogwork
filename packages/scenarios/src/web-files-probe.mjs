import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { connect } from "node:tls";

import { runClient } from "./proxy-requests.mjs";

const client = `
const [url, method] = process.argv.slice(1);
const response = await fetch(url, { method });
const body = Buffer.from(await response.arrayBuffer()).toString("base64");
process.stdout.write(JSON.stringify({ status: response.status, headers: Object.fromEntries(response.headers), body }));
`;

/**
 * @typedef {object} WebAnswer
 * @property {number} status
 * @property {Record<string, string>} headers
 * @property {string} body The bytes in Base64.
 */

/**
 * @param {Record<string, string>} environment
 * @param {string} url
 * @param {string} [method]
 * @returns {Promise<WebAnswer>}
 */
export const askFromNode = (environment, url, method = "GET") =>
  runClient(environment, client, [url, method]);

/**
 * Sends a request with the session of the window. The Content-Security-Policy of the page does not apply to it.
 *
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {string} url
 * @returns {Promise<WebAnswer>}
 */
export const askFromWindow = (app, url) =>
  app.evaluate(async ({ BrowserWindow }, address) => {
    const response = await BrowserWindow.getAllWindows()[0].webContents.session.fetch(address);
    const body = Buffer.from(await response.arrayBuffer()).toString("base64");
    return { status: response.status, headers: Object.fromEntries(response.headers), body };
  }, url);

/**
 * The SHA-256 in Base64 of the public key that a host shows through the proxy. It rejects when the certificate is not
 * of the host, or not of the certificate authority.
 *
 * @param {Record<string, string>} environment
 * @param {string} hostname
 */
export const keyFingerprintOf = async ({ HTTPS_PROXY, NODE_EXTRA_CA_CERTS }, hostname) => {
  const request = http
    .request(HTTPS_PROXY, { method: "CONNECT", path: `${hostname}:443`, timeout: 30_000 })
    .end();
  const [, socket] = await once(request, "connect");
  const secureSocket = connect({ socket, servername: hostname, ca: await readFile(NODE_EXTRA_CA_CERTS) });
  await once(secureSocket, "secureConnect");
  const { pubkey } = secureSocket.getPeerCertificate();
  secureSocket.destroy();
  return createHash("sha256").update(pubkey).digest("base64");
};
