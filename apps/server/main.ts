import { screenIntro } from "./welcome.ts";
import { Journey } from "../../packages/shared/journey.ts";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { Server, type Socket } from "socket.io";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import {
  Context,
  Mode,
  Request,
  Result,
  validate,
  fail,
} from "../../packages/shared/index.ts";

const {
  BOLNA_API_KEY: key,
  BOLNA_AGENT_ID: agent,
  BOLNA_TOOL_SECRET: secret,
} = parseEnv(readFileSync(".env", "utf8"));
if (!secret || secret.length < 32 || !key || !agent)
  throw Error("Missing Bolna settings");
const port = Number(process.env.PORT || 3001),
  hookPort = Number(process.env.HOOK_PORT || 3002);
const testing = process.env.SAHAAY_TEST === "1";
const app = express(),
  hooks = express(),
  server = createServer(app);
const allowed = (origin?: string) =>
  ["http://localhost:" + port, "http://127.0.0.1:" + port].includes(
    origin || "",
  );
const io = new Server(server, {
  transports: ["websocket"],
  allowRequest: (req, cb) => cb(null, allowed(req.headers.origin)),
  maxHttpBufferSize: 48000,
});
for (const a of [app, hooks]) {
  a.disable("x-powered-by");
  a.use(express.json({ limit: a === hooks ? "512kb" : "4kb" }));
  a.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
}
type Session = {
  token: string;
  ref: string;
  run: string;
  mode: Mode;
  epoch: number;
  socket?: Socket;
  busy: boolean;
  active: boolean;
  started: number;
};
const byToken = new Map<string, Session>(),
  byRun = new Map<string, Session>();
function close(s: Session) {
  byRun.delete(s.run);
  byToken.delete(s.token);
  s.active = false;
  s.epoch++;
  s.socket?.disconnect(true);
}
setInterval(() => {
  for (const s of byToken.values())
    if (Date.now() - s.started > (s.active ? 360000 : 50000)) close(s);
}, 5000).unref();
app.use((_req, res, next) => {
  res.set("Content-Security-Policy", "frame-ancestors 'none'");
  next();
});
app.post(
  "/api/bolna-session",
  rateLimit({ windowMs: 60000, limit: 10 }),
  async (req, res) => {
    if (!allowed(req.headers.origin) || !req.is("application/json"))
      return res.sendStatus(403);
    const parsed = Journey.optional().safeParse(req.body?.journey);
    if (!parsed.success) return res.status(400).json(fail("INVALID_CONTEXT"));
    const opening = parsed.data
      ? JSON.stringify(parsed.data)
      : "Read current page on request";
    const ref = randomBytes(6).toString("hex");
    try {
      const data = testing
        ? { run_id: randomUUID(), agent_id: agent }
        : await (async () => {
            const up = await fetch("https://api.bolna.ai/web-call/session", {
              method: "POST",
              redirect: "error",
              headers: {
                Authorization: "Bearer " + key,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                agent_id: agent,
                user_data: {
                  tab_ref: ref,
                  opening_context: opening,
                  screen_intro: screenIntro(parsed.data),
                },
              }),
              signal: AbortSignal.timeout(12000),
            });
            if (!up.ok) throw Error("mint " + up.status);
            return up.json();
          })();
      if (!data.run_id || data.agent_id !== agent)
        throw Error("unexpected session");
      const s: Session = {
        token: randomBytes(32).toString("hex"),
        ref,
        run: data.run_id,
        mode: "guide",
        epoch: 0,
        busy: false,
        active: false,
        started: Date.now(),
      };
      byToken.set(s.token, s);
      byRun.set(s.run, s);
      res.set("X-Tab-Token", s.token);
      if (testing) res.set("X-Test-Ref", s.ref);
      res.json(data);
    } catch {
      res.status(502).json(fail("SESSION_CREATION_FAILED"));
    }
  },
);
io.use((socket, next) => {
  const s = byToken.get(socket.handshake.auth.token);
  if (!s || s.socket) return next(Error("Session unavailable"));
  socket.data.s = s;
  s.socket = socket;
  next();
});
io.on("connection", (socket) => {
  const s: Session = socket.data.s;
  socket.on("active", () => {
    s.active = true;
  });
  socket.on("mode", (input) => {
    const mode = Mode.safeParse(input);
    if (mode.success) {
      s.mode = mode.data;
      s.epoch++;
    }
  });
  socket.on("disconnect", () => {
    if (byToken.has(s.token)) close(s);
  });
});
app.use(express.static(testing ? ".local/sim" : "dist"));
const same = (value: unknown) =>
  typeof value === "string" &&
  Buffer.byteLength(value) === Buffer.byteLength(secret) &&
  timingSafeEqual(Buffer.from(value), Buffer.from(secret));
const operations = [
  "get_session_status",
  "get_page_context",
  "perform_browser_action",
];
const proofs = new Map<
  string,
  { session: Session; time: number; epoch: number }
>();
const signature = (op: string, b: Record<string, unknown>) =>
  JSON.stringify(
    [op, b.tab_ref, b.action, b.element_id, b.page_version, b.value].map((x) =>
      x == null ? "" : String(x),
    ),
  );
setInterval(() => {
  for (const [k, p] of proofs) if (Date.now() - p.time > 5000) proofs.delete(k);
}, 5000).unref();
hooks.set("trust proxy", "loopback");
hooks.use(rateLimit({ windowMs: 60000, limit: 200 }));
// A pre-call notification includes Bolna's independent execution record. Consume it once.
hooks.post("/api/proof", (req, res) => {
  const b = req.body || {},
    s = byRun.get(b.id);
  const valid =
    same(b.proof_secret) &&
    s &&
    b.agent_id === agent &&
    b.tab_ref === s.ref &&
    operations.includes(b.operation);
  console.log(
    "proof",
    !!valid,
    "run match",
    !!s,
    "ref match",
    s?.ref === b.tab_ref,
    "auth",
    same(b.proof_secret),
  );
  if (!valid) return res.sendStatus(403);
  proofs.set(signature(b.operation, b), {
    session: s,
    time: Date.now(),
    epoch: s.epoch,
  });
  res.sendStatus(204);
});
async function execute(s: Session, op: string, body: unknown) {
  if (!s.active || !s.socket?.connected) return fail("DISCONNECTED");
  const socket = s.socket,
    epoch = s.epoch;
  if (op === "get_session_status")
    return {
      ok: true,
      mode: s.mode,
      state: s.mode === "paused" ? "paused" : "connected",
    };
  if (s.mode === "paused") return fail("PAUSED");
  if (s.busy) return fail("BUSY");
  s.busy = true;
  try {
    const context = Context.parse(
      await socket.timeout(1500).emitWithAck("context:read"),
    );
    if (epoch !== s.epoch || !s.active) return fail("CONTROL_CHANGED");
    if (op === "get_page_context")
      return { ok: true, mode: s.mode, ...context };
    const a = Request.safeParse(body);
    if (!a.success) return fail("INVALID_ARGUMENT");
    const reason = validate(context, s.mode, a.data);
    if (reason)
      return reason === "STALE_PAGE"
        ? { ...fail(reason), context }
        : fail(reason);
    const command = {
      ...a.data,
      epoch,
      action_id: randomUUID(),
      expires_at_ms: Date.now() + 3000,
    };
    const result = Result.parse(
      await socket.timeout(3200).emitWithAck("action:execute", command),
    );
    if (
      result.action_id !== command.action_id ||
      epoch !== s.epoch ||
      !s.active
    )
      return fail("UNCONFIRMED");
    return result;
  } catch {
    return fail("TIMEOUT");
  } finally {
    s.busy = false;
  }
}
hooks.post("/api/tools/:name", async (req, res) => {
  if (!same(req.get("X-Api-Secret"))) return res.sendStatus(401);
  const op = req.params.name.replaceAll("-", "_");
  if (!operations.includes(op)) return res.sendStatus(404);
  const start = Date.now(),
    sig = signature(op, req.body || {});
  // Notification delivery may arrive just after the tool request.
  while (!proofs.has(sig) && Date.now() - start < 1800) await wait(30);
  const p = proofs.get(sig);
  proofs.delete(sig);
  const result =
    p && Date.now() - p.time < 5000 && p.epoch === p.session.epoch
      ? await execute(p.session, op, req.body)
      : fail("SESSION_UNVERIFIED");
  console.log(
    op,
    "code" in result ? result.code : "ok",
    Date.now() - start + "ms",
  );
  res.json(result);
});
if (testing)
  app.post("/api/test/:op", async (req, res) => {
    const s = byToken.get(req.get("X-Tab-Token") || "");
    if (
      !s ||
      !allowed(req.headers.origin) ||
      !operations.includes(req.params.op)
    )
      return res.sendStatus(403);
    res.json(await execute(s, req.params.op, req.body));
  });
server.listen(port, "127.0.0.1", () =>
  console.log("TaxEase http://localhost:" + port, testing ? "TEST ONLY" : ""),
);
hooks.listen(hookPort, "127.0.0.1", () => console.log("Callbacks ready"));
