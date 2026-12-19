import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import fs from "node:fs";
import { sync } from "./sync.mjs";
fs.mkdirSync(".local", { recursive: true });
const children = [];
function launch(file, args, stdio = "inherit") {
  const p = spawn(file, args, { stdio });
  children.push(p);
  p.on("exit", (code) => stop(code || 1));
  return p;
}
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of children) p.kill();
  process.exitCode = code;
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
const tunnel = launch(
  fs.existsSync(".local/cloudflared") ? ".local/cloudflared" : "cloudflared",
  [
    "tunnel",
    "--no-autoupdate",
    "--protocol",
    "http2",
    "--url",
    "http://127.0.0.1:3002",
  ],
  ["ignore", "ignore", "pipe"],
);
let started = false,
  origin;
for await (const line of createInterface({ input: tunnel.stderr })) {
  const url = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (url) {
    origin = url;
    fs.writeFileSync(".local/tunnel", url);
  }
  if (!started && line.includes("Registered tunnel connection")) {
    started = true;
    try {
      await sync(origin);
      launch("node", ["--import", "tsx", "apps/server/main.ts"]);
    } catch (e) {
      console.error(e.message);
      stop(1);
    }
  }
  if (/ERR|failed/i.test(line)) console.error(line.slice(0, 180));
}
