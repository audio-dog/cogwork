import { createWriteStream, mkdirSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";

const captureDir = process.env.CAPTURE_DIR;
const counter = { next: 0 };

const teeWrites = (stream, label) => {
  const file = createWriteStream(join(captureDir, `${String(counter.next++).padStart(3, "0")}-${label}.bin`));
  const tee = (original) =>
    function teed(chunk, ...rest) {
      if (chunk instanceof Uint8Array) file.write(chunk);
      return original.call(this, chunk, ...rest);
    };
  stream.write = tee(stream.write);
  stream.end = tee(stream.end);
  return stream;
};

const safeLabel = (text) =>
  String(text)
    .replace(/[^a-zA-Z0-9.]+/g, "_")
    .slice(0, 90);

const patchHttp2 = () => {
  const connect = http2.connect;
  http2.connect = function patchedConnect(authority, ...rest) {
    const session = connect.call(this, authority, ...rest);
    const request = session.request;
    session.request = function patchedRequest(headers, ...requestRest) {
      return teeWrites(request.call(this, headers, ...requestRest), safeLabel(`h2_${headers?.[":path"]}`));
    };
    return session;
  };
};

const patchHttp1 = (module, scheme) => {
  const request = module.request;
  module.request = function patchedRequest(...args) {
    const target = args.find((arg) => arg?.path !== undefined && !(arg instanceof URL));
    const label = target ? `${target.host ?? target.hostname ?? ""}${target.path}` : String(args[0]);
    return teeWrites(request.apply(this, args), safeLabel(`${scheme}_${label}`));
  };
};

if (captureDir) {
  mkdirSync(captureDir, { recursive: true });
  patchHttp2();
  patchHttp1(http, "http");
  patchHttp1(https, "https");
  syncBuiltinESMExports();
}
