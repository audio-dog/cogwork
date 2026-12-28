import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { connect } from "node:net";
import path from "node:path";
import { promisify } from "node:util";

import { reachesHost } from "./live-run.ts";

const run = promisify(execFile);

const makeCertificates = async (folder, hostnames) => {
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
    `/CN=${hostnames[0]}`,
  );
  await writeFile(
    path.join(folder, "host.ext"),
    `subjectAltName=${hostnames.map((hostname) => `DNS:${hostname}`).join(",")}\n`,
  );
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
    "-CAcreateserial",
    "-out",
    "host.pem",
    "-extfile",
    "host.ext",
  );
  return {
    authority: path.join(folder, "ca.pem"),
    key: await readFile(path.join(folder, "host.key")),
    cert: await readFile(path.join(folder, "host.pem")),
  };
};

/**
 * @typedef {object} FakeNetwork
 * @property {Record<string, string>} environment
 * @property {ReadonlyArray<string>} refused
 * @property {() => Promise<void>} close
 */

/**
 * @param {string} folder
 * @param {Record<string, http.RequestListener>} hosts
 * @param {ReadonlyArray<string>} realHosts The hosts that the instance reaches on the real network.
 */
export const startFakeNetwork = async (folder, hosts, realHosts = []) => {
  const { authority, key, cert } = await makeCertificates(folder, Object.keys(hosts));
  const refused = [];
  const tunnels = new Set();
  const forbid = (response, entry) => {
    refused.push(entry);
    response.writeHead(403).end();
  };
  const fakeHosts = https.createServer({ key, cert }, (request, response) => {
    const handle = hosts[request.headers.host ?? ""];
    if (handle) return handle(request, response);
    forbid(response, `${request.method} https://${request.headers.host}${request.url}`);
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
    socket.on("error", () => upstream.destroy());
    socket.on("close", () => upstream.destroy());
    upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  };
  const routes = [
    { holds: (hostname) => hostname in hosts, open: (socket) => fakeHosts.emit("connection", socket) },
    { holds: (hostname) => realHosts.some((host) => reachesHost(host, hostname)), open: openRealHost },
  ];
  proxy.on("connect", (request, socket, head) => {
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
    refused,
    close: async () => {
      [...tunnels].forEach((socket) => socket.destroy());
      proxy.closeAllConnections();
      await new Promise((resolve) => proxy.close(resolve));
    },
  };
};
