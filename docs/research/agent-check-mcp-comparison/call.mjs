// One agent step: node call.mjs <http-port> <tool> ['<json arguments>'] [note]
const [port, tool, json, note] = process.argv.slice(2);
const response = await fetch(`http://127.0.0.1:${port}/`, {
  method: "POST",
  body: JSON.stringify({ tool, arguments: json ? JSON.parse(json) : {}, note }),
});
process.stdout.write(await response.text());
