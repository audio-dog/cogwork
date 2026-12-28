import { execFile } from "node:child_process";
import { createHash, createPublicKey, randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { connect } from "node:net";
import path from "node:path";
import { createSecureContext } from "node:tls";
import { promisify } from "node:util";

import { Predicate } from "effect";

import { reachesHost } from "./live-run.ts";

const run = promisify(execFile);

const fingerprintOf = (key) =>
  createHash("sha256")
    .update(createPublicKey(key).export({ type: "spki", format: "der" }))
    .digest("base64");

const makeCertificates = async (folder) => {
  await mkdir(folder);
  const openssl = (...args) => run("openssl", args, { cwd: folder });
  await openssl(
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-keyout",
    "ca.key",
    "-out",
    "ca.pem",
    "-subj",
    "/CN=Cogwork Scenario CA",
  );
  await openssl(
    "req",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    "host.key",
    "-out",
    "host.csr",
    "-subj",
    "/CN=Cogwork Scenario host",
  );
  const key = await readFile(path.join(folder, "host.key"));

  const makeSecureContext = async (hostname) => {
    // The prefix keeps a host with the name `ca` away from the files of the authority.
    const name = `host-${hostname}`;
    await writeFile(path.join(folder, `${name}.ext`), `subjectAltName=DNS:${hostname}\n`);
    await openssl(
      "x509",
      "-req",
      "-days",
      "1",
      "-in",
      "host.csr",
      "-CA",
      "ca.pem",
      "-CAkey",
      "ca.key",
      "-set_serial",
      `0x${randomBytes(8).toString("hex")}`,
      "-out",
      `${name}.pem`,
      "-extfile",
      `${name}.ext`,
    );
    return createSecureContext({ key, cert: await readFile(path.join(folder, `${name}.pem`)) });
  };
  const secureContexts = new Map();
  return {
    authority: path.join(folder, "ca.pem"),
    fingerprint: fingerprintOf(key),
    secureContextOf: (hostname) => {
      const secureContext = secureContexts.get(hostname) ?? makeSecureContext(hostname);
      secureContexts.set(hostname, secureContext);
      return secureContext;
    },
    certificatesMade: () => Promise.allSettled(secureContexts.values()),
  };
};

/**
 * @typedef {object} WebFile
 * @property {string} url The full `https:` address, with its path and its query. The part after `#` does not count.
 * @property {string} type The MIME type of the answer, for example `image/png`.
 * @property {string | Buffer} body
 */

/**
 * @typedef {object} ProxyHosts
 * @property {Record<string, http.RequestListener>} hosts
 * @property {ReadonlyArray<string>} [realHosts]
 */

const webFileRefusals = [
  {
    holds: ({ address }) => address?.protocol !== "https:",
    reason: "It is not a full `https:` address.",
  },
  {
    holds: ({ address }) => !address.href.startsWith(`https://${address.hostname}/`),
    reason: "It has a port or a sign-in.",
  },
  {
    // Node and Chromium send a loopback request past the proxy, and TLS names no IP address.
    holds: ({ address }) => /^(.*\.)?localhost$|^[\d.]+$|^\[/.test(address.hostname),
    reason: "The host is `localhost` or an IP address.",
  },
  {
    holds: ({ address }, { hosts }) => Object.hasOwn(hosts, address.hostname),
    reason: "The host has a fake of its own.",
  },
  {
    holds: ({ address }, { realHosts = [] }) => realHosts.some((host) => reachesHost(host, address.hostname)),
    reason: "The live run reaches the host on the real network.",
  },
  {
    holds: ({ type }) => !/^[\w.+-]+\/[\x20-\x7e]+$/.test(type),
    reason: "The `type` is not a MIME type.",
  },
  {
    holds: ({ body }) => !Predicate.isString(body) && !Buffer.isBuffer(body),
    reason: "The `body` is not a text or a `Buffer`.",
  },
];

/**
 * @param {WebFile} file
 * @param {ProxyHosts} proxyHosts
 */
export const webFileAddress = ({ url, type, body }, proxyHosts) => {
  const address = URL.parse(url);
  const refusal = webFileRefusals.find(({ holds }) => holds({ address, type, body }, proxyHosts));
  if (refusal !== undefined) throw new Error(`The proxy cannot give a file at ${url}. ${refusal.reason}`);
  address.hash = "";
  return address;
};

const sendFile = (response, { type, bytes }) => {
  response.sendDate = false;
  response.removeHeader("connection");
  response.writeHead(200, { "content-type": type, "content-length": bytes.length }).end(bytes);
};

/**
 * @typedef {object} FakeNetwork
 * @property {Record<string, string>} environment
 * @property {ReadonlyArray<string>} launchArguments The arguments that give Chromium the proxy and its certificates.
 * @property {(file: WebFile) => Promise<void>} webFile Answers the address with the file. A second call with the
 *   same address replaces the file.
 * @property {ReadonlyArray<string>} refused
 * @property {() => Promise<void>} close
 */

/**
 * @param {string} folder
 * @param {Record<string, http.RequestListener>} hosts
 * @param {ReadonlyArray<string>} realHosts The hosts that the instance reaches on the real network.
 */
export const startFakeNetwork = async (folder, hosts, realHosts = []) => {
  const { authority, fingerprint, secureContextOf, certificatesMade } = await makeCertificates(folder);
  const refused = [];
  const files = new Map();
  const fileHosts = new Set();
  const tunnels = new Set();
  const forbid = (response, entry) => {
    refused.push(entry);
    response.writeHead(403).end();
  };
  const isFakeHost = (hostname) => Object.hasOwn(hosts, hostname) || fileHosts.has(hostname);
  const chooseCertificate = (hostname, done) => {
    if (!isFakeHost(hostname)) return done(new Error(`The proxy has no fake for the host ${hostname}.`));
    secureContextOf(hostname).then((secureContext) => done(null, secureContext), done);
  };
  const fakeHosts = https.createServer({ SNICallback: chooseCertificate }, (request, response) => {
    const { host = "" } = request.headers;
    if (Object.hasOwn(hosts, host)) return hosts[host](request, response);
    const address = `https://${host}${request.url}`;
    const file = files.get(address);
    const isAnswered = file !== undefined && ["GET", "HEAD"].includes(request.method);
    if (!isAnswered) return forbid(response, `${request.method} ${address}`);
    sendFile(response, file);
  });
  const proxy = http.createServer((request, response) => {
    forbid(response, `${request.method} ${request.url}`);
  });
  const openRealHost = (socket, hostname, head) => {
    const upstream = connect(443, hostname);
    tunnels.add(upstream);
    upstream.on("close", () => {
      tunnels.delete(upstream);
      socket.destroy();
    });
    upstream.on("error", () => socket.destroy());
    socket.on("close", () => upstream.destroy());
    upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  };
  const routes = [
    { holds: isFakeHost, open: (socket) => fakeHosts.emit("connection", socket) },
    { holds: (hostname) => realHosts.some((host) => reachesHost(host, hostname)), open: openRealHost },
  ];
  proxy.on("connect", (request, socket, head) => {
    // Node takes its own listener away before this event, and a reset of the client then ends the process.
    socket.on("error", () => socket.destroy());
    const [hostname, port] = (request.url ?? "").split(":");
    const route = port === "443" ? routes.find(({ holds }) => holds(hostname)) : undefined;
    if (route === undefined) {
      refused.push(`CONNECT ${request.url}`);
      socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    tunnels.add(socket);
    socket.on("close", () => tunnels.delete(socket));
    socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    route.open(socket, hostname, head);
  });
  await once(proxy.listen(0, "127.0.0.1"), "listening");
  const { port } = /** @type {import("node:net").AddressInfo} */ (proxy.address());
  const proxyUrl = `http://127.0.0.1:${port}`;
  return {
    environment: {
      HTTP_PROXY: proxyUrl,
      HTTPS_PROXY: proxyUrl,
      NO_PROXY: "localhost,127.0.0.1,::1",
      NODE_USE_ENV_PROXY: "1",
      NODE_EXTRA_CA_CERTS: authority,
    },
    launchArguments: [`--proxy-server=${proxyUrl}`, `--ignore-certificate-errors-spki-list=${fingerprint}`],
    webFile: async (file) => {
      const address = webFileAddress(file, { hosts, realHosts });
      files.set(address.href, { type: file.type, bytes: Buffer.from(file.body) });
      fileHosts.add(address.hostname);
    },
    refused,
    close: async () => {
      [...tunnels].forEach((socket) => socket.destroy());
      proxy.closeAllConnections();
      // The caller removes the folder next, and `openssl` still writes into it.
      await certificatesMade();
      await new Promise((resolve) => proxy.close(resolve));
    },
  };
};
