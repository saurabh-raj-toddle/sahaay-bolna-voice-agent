import { BolnaWebCall } from "@bolna/web-call";
import { io, type Socket } from "socket.io-client";
import { pageDriver } from "./dom.ts";
import type { Mode } from "../shared/index.ts";
import css from "./widget.css?inline";

const mic =
  '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg>';
const wave = Array.from({ length: 38 }, (_, i) => {
  const path = Array.from({ length: 121 }, (_, j) => {
    const x = j * 3,
      y =
        65 +
        Math.sin(x / 54 + i * 0.047) * 29 +
        Math.sin(x / 32 - i * 0.036) * 12 +
        (i - 19) * (0.64 + 0.32 * Math.cos(x / 29));
    return (j ? "L" : "M") + x + " " + y.toFixed(1);
  }).join(" ");
  return (
    '<path d="' + path + '" fill="none" stroke="url(#g)" stroke-width=".95"/>'
  );
}).join("");
export function init({
  mount = document.body,
  backendUrl = location.origin,
  test = false,
} = {}) {
  const host = document.createElement("div");
  mount.append(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${css}</style>
 <section class="card"><div class="top"><b><span class="dot"></span> Sahaay</b><span class="badge">VOICE AI</span></div>
 <svg class="wave" viewBox="0 0 360 130" preserveAspectRatio="none"><defs><linearGradient id="g"><stop stop-color="#9897fa"/><stop offset=".34" stop-color="#6333eb"/><stop offset=".7" stop-color="#8761fa"/><stop offset="1" stop-color="#329eff"/></linearGradient></defs>${wave}</svg>
 <div class="body"><h2 aria-live="polite"></h2><p class="info"></p>
 <button class="main" title="Sahaay starts in guide mode and shares approved page labels, filing choices and progress with Bolna">${mic} ${test ? "Start simulator" : "Start voice assistance"}</button>
 <div class="controls" hidden><button class="control"></button><div class="row"><button class="mute">Mute</button><button class="pause">Pause</button><button class="end">End</button></div></div>
 <p class="note"></p></div></section>
 <section class="activity" hidden><b>Recent activity</b><ol></ol></section>
 <div class="pointer" hidden><svg width="23" height="25" viewBox="0 0 23 25"><path d="M2 2L21 15L12 16L7 23Z" stroke="white" stroke-width="2" fill="#683bea"/></svg><span>Sahaay</span></div><div class="ring" hidden></div>`;
  const el = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const btn = (name: string) => el("." + name) as HTMLButtonElement;
  const driver = pageDriver(el(".pointer"), el(".ring"));
  let mode: Mode = "guide",
    epoch = 0,
    socket: Socket | undefined,
    call: BolnaWebCall | undefined,
    live = false,
    seq = 0;
  const history: string[] = [];
  function log(message: string) {
    history.unshift(message);
    history.length = Math.min(history.length, 4);
    el(".activity").hidden = false;
    el("ol").replaceChildren(
      ...history.map((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        return li;
      }),
    );
  }
  function render(status: string, info: string, note: string) {
    host.toggleAttribute("data-connected", !!call);
    host.toggleAttribute(
      "data-result",
      !call && info !== "Start in guide mode",
    );
    el("h2").textContent = status;
    el(".info").textContent = info;
    el(".note").textContent = note;
    el(".main").hidden = !!call;
    el(".controls").hidden = !call;
    btn("control").textContent =
      mode === "control" ? "Switch to guide only" : "Allow control";
    btn("control").disabled = !live || mode === "paused";
    btn("mute").disabled = !live || test;
    btn("pause").disabled = !live;
    btn("pause").textContent = mode === "paused" ? "Resume" : "Pause";
    btn("mute").textContent = call?.isMuted() ? "Unmute" : "Mute";
    el(".card").classList.toggle("live", live && mode !== "paused");
  }
  function update() {
    render(
      mode === "paused"
        ? "Assistance paused"
        : test
          ? "Simulator active"
          : call?.isMuted()
            ? "Microphone muted"
            : "Voice connected",
      mode === "paused"
        ? "Page access is off. Resume in guide mode."
        : mode === "control"
          ? "Sahaay can click and edit approved fields."
          : "Guide only · Sahaay can read and highlight approved items.",
      test ? "Local test · No audio" : "Powered by Bolna",
    );
  }
  function change(next: Mode) {
    if (!live) return;
    mode = next;
    epoch++;
    driver.clear();
    socket?.emit("mode", mode);
    update();
    log(
      mode === "control"
        ? "Control allowed"
        : mode === "paused"
          ? "Page sharing paused"
          : "Guide only",
    );
  }
  function finish(message = "") {
    seq++;
    live = false;
    epoch++;
    mode = "guide";
    driver.clear();
    el(".wave").style.transform = "";
    const old = call;
    call = undefined;
    socket?.disconnect();
    socket = undefined;
    void old?.stop().catch(() => {});
    render(
      "Need a hand?",
      message || "Start in guide mode",
      test
        ? "Local test · No audio"
        : "Shares approved labels and choices · Powered by Bolna",
    );
  }
  async function start() {
    if (call) return;
    const id = ++seq;
    epoch = 0;
    history.length = 0;
    el(".activity").hidden = true;
    async function session() {
      const response = await fetch(backendUrl + "/api/bolna-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ journey: driver.read().context.journey }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || id !== seq) throw Error("Session unavailable");
      const data = await response.json();
      if (id !== seq || test !== response.headers.has("X-Test-Ref"))
        throw Error("Wrong mode");
      const channel = (socket = io(backendUrl, {
        auth: { token: response.headers.get("X-Tab-Token") },
        forceNew: true,
        transports: ["websocket"],
        reconnection: false,
        timeout: 5000,
      }));
      channel.on("disconnect", () => {
        if (id === seq) finish("Connection lost. Start a new session.");
      });
      channel.on("context:read", (reply) => {
        if (!live || mode === "paused" || seq !== id) return reply(null);
        try {
          reply(driver.read().context);
          log("Checked the current page");
        } catch {
          reply(null);
        }
      });
      channel.on("action:execute", async (cmd, reply) => {
        try {
          const r = await driver.execute(cmd, () =>
            id === seq && live
              ? { epoch, mode }
              : { epoch: -1, mode: "paused" },
          );
          if (id === seq)
            log(("message" in r && r.message) || "Action stopped");
          reply(r);
        } catch {
          reply({ ok: false, action_id: cmd.action_id, code: "UNCONFIRMED" });
        }
      });
      await new Promise<void>((ok, no) => {
        channel.once("connect", ok);
        channel.once("connect_error", no);
      });
      return data;
    }
    call = new BolnaWebCall({ getSession: session, transcript: "final" });
    call.on("transcript", (line) => {
      if (seq === id && line.role === "assistant" && line.text)
        el(".note").textContent = line.text.replaceAll("**", "");
    });
    render(
      "Connecting…",
      "Allow microphone access to talk to Sahaay.",
      "Powered by Bolna",
    );
    call.on("error", (e) => {
      if (id === seq)
        finish(
          e.code === "microphone_denied"
            ? "Allow microphone access in your browser and try again."
            : "Voice connection failed. Try again. (" + e.code + ")",
        );
    });
    call.on("call-end", () => {
      if (id === seq) finish("Voice session ended. Start again anytime.");
    });
    call.on("volume-level", (v) => {
      if (seq === id)
        el(".wave").style.transform =
          "scaleY(" + (1 + Math.min(0.4, v * 2)) + ")";
    });
    try {
      if (test) await session();
      else await call.start();
      if (seq !== id) return;
      live = true;
      socket?.emit("active");
      update();
      log(test ? "Test session started" : "Web call connected");
    } catch {
      if (seq === id)
        finish("Could not connect. Check your network and try again.");
    }
  }
  btn("main").onclick = start;
  btn("end").onclick = () =>
    finish("Voice session ended. Start again anytime.");
  btn("mute").onclick = () => {
    call?.setMuted(!call.isMuted());
    update();
  };
  btn("control").onclick = () =>
    change(mode === "control" ? "guide" : "control");
  btn("pause").onclick = () => change(mode === "paused" ? "guide" : "paused");
  const leave = () => finish();
  window.addEventListener("pagehide", leave);
  finish();
  return {
    start,
    stop: leave,
    destroy() {
      finish();
      driver.destroy();
      host.remove();
      window.removeEventListener("pagehide", leave);
    },
  };
}
