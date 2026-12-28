import { once } from "node:events";
import http from "node:http";

const startServer = async (listener) => {
  const server = http.createServer(listener).listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
};

/**
 * @typedef {object} HostAnswer
 * @property {number} status
 * @property {string} [location]
 * @property {string} [length]
 * @property {Buffer<ArrayBuffer>} body
 */

/** @param {HostAnswer} answer */
export const jsonOf = ({ body }) => JSON.parse(body.toString("utf8"));

/**
 * Starts one server on 127.0.0.1 for each host, with no proxy.
 *
 * @param {Record<string, http.RequestListener>} hosts
 */
export const startHosts = async (hosts) => {
  const servers = Object.fromEntries(
    await Promise.all(
      Object.entries(hosts).map(async ([host, listener]) => [host, await startServer(listener)]),
    ),
  );
  return {
    /**
     * Sends a request to the server of the host of the address. It does not follow a redirect.
     *
     * @param {string} url
     * @param {string} [method]
     * @returns {Promise<HostAnswer>}
     */
    ask: async (url, method = "GET") => {
      const { host, pathname, search } = new URL(url);
      const { address, port } = servers[host].address();
      const path = `${pathname}${search}`;
      const request = http.request({ host: address, port, method, path, headers: { host } }).end();
      const [response] = await once(request, "response");
      return {
        status: response.statusCode,
        location: response.headers.location,
        length: response.headers["content-length"],
        body: Buffer.concat(await Array.fromAsync(response)),
      };
    },
    close: async () => {
      await Promise.all(
        Object.values(servers).map((server) => {
          const closed = once(server, "close");
          server.close();
          server.closeAllConnections();
          return closed;
        }),
      );
    },
  };
};
