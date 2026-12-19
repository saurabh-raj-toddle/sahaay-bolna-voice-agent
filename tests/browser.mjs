import { io } from "socket.io-client";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const { BOLNA_TOOL_SECRET: secret, BOLNA_AGENT_ID: agent } = parseEnv(
  readFileSync(".env", "utf8"),
);
const server = spawn(
  process.execPath,
  ["--import", "tsx", "apps/server/main.ts"],
  {
    env: { ...process.env, PORT: "3201", HOOK_PORT: "3202", SAHAAY_TEST: "1" },
    stdio: "inherit",
  },
);
const browser = await chromium.launch({ channel: "chrome" });
const url = "http://127.0.0.1:3201";
try {
  for (let n = 0; n < 50; n++) {
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 100));
  }
  // Exercise timeout behaviour with a connected but unresponsive browser.
  const localPost = (path, headers = {}) =>
    fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: url, ...headers },
      body: "{}",
    });
  assert.equal(
    (
      await localPost("/api/bolna-session", {
        Origin: "https://untrusted.invalid",
      })
    ).status,
    403,
  );
  const dormant = await localPost("/api/bolna-session");
  const dormantToken = dormant.headers.get("x-tab-token");
  const idle = io(url, {
    auth: { token: dormantToken },
    extraHeaders: { Origin: url },
    transports: ["websocket"],
    reconnection: false,
  });
  try {
    await once(idle, "connect");
    idle.emit("active");
    await new Promise((resolve) => setTimeout(resolve, 100));
    const timed = await localPost("/api/test/get_page_context", {
      "X-Tab-Token": dormantToken,
    });
    assert.equal((await timed.json()).code, "TIMEOUT");
  } finally {
    idle.disconnect();
  }
  console.log("Cross-origin mint denied and unresponsive browser timed out");
  async function session() {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 850 },
    });
    await page.goto(url);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/bolna-session"),
    );
    await button("Start simulator").click();
    const r = await response;
    assert.equal(r.request().postDataJSON().journey.screen, "Dashboard");
    const token = r.headers()["x-tab-token"],
      ref = r.headers()["x-test-ref"],
      id = (await r.json()).run_id;
    await page.locator("aside li").first().waitFor();
    const tool = (op, body = {}) =>
      page.evaluate(
        async ({ op, body, token }) => {
          const r = await fetch("/api/test/" + op, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Tab-Token": token,
            },
            body: JSON.stringify(body),
          });
          return r.ok ? r.json() : { code: r.status };
        },
        { op, body, token },
      );
    const context = () => tool("get_page_context");
    const action = async (action, element_id, value, page_version) =>
      tool("perform_browser_action", {
        action,
        element_id,
        value,
        page_version: page_version || (await context()).page_version,
      });
    return { page, button, ref, id, tool, context, action };
  }
  const a = await session(),
    b = await session();
  const { page, button, context, action } = a;
  assert.notEqual(a.id, b.id);
  const post = (path, data, auth = true) =>
    fetch("http://127.0.0.1:3202/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { "X-Api-Secret": secret } : {}),
      },
      body: JSON.stringify(data),
    });
  const proof = {
    proof_secret: secret,
    agent_id: agent,
    id: a.id,
    operation: "get_page_context",
    tab_ref: a.ref,
  };
  assert.equal((await post("proof", { ...proof, tab_ref: b.ref })).status, 403);
  assert.equal(
    (await post("tools/get-page-context", { tab_ref: a.ref }, false)).status,
    401,
  );
  assert.equal((await post("proof", proof)).status, 204);
  assert.equal(
    (await (await post("tools/get-page-context", { tab_ref: a.ref })).json())
      .title,
    "Dashboard",
  );
  assert.equal(
    (await (await post("tools/get-page-context", { tab_ref: a.ref })).json())
      .code,
    "SESSION_UNVERIFIED",
  );
  console.log("Cross-tab proof, missing auth and replay rejected");
  await page.evaluate(() => {
    const root = document.querySelector("[data-agent-page]");
    root.insertAdjacentHTML(
      "beforeend",
      '<input type="password" value="fake-pass" data-agent-id="pwd" data-agent-label="NeverShared"><div data-agent-restricted><button data-agent-id="deny" data-agent-label="NeverShared">Secret</button></div>',
    );
  });
  assert(!JSON.stringify(await context()).includes("NeverShared"));
  await page.evaluate(() => {
    document.querySelector('[data-agent-id="pwd"]').remove();
    document.querySelector('[data-agent-id="deny"]').parentElement.remove();
  });
  const atTop = await context();
  assert.equal(
    atTop.elements.find((e) => e.id === "start-filing").in_view,
    true,
  );
  await page.locator("[data-agent-id=start-filing]").focus();
  const focused = await context();
  assert.equal(focused.elements.find((e) => e.focused)?.id, "start-filing");
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const scrolled = await context();
  assert.equal(scrolled.page_version, atTop.page_version);
  assert.equal(
    scrolled.elements.find((e) => e.id === "nav-e-file").in_view,
    false,
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  const v = (await context()).page_version;
  assert.equal(
    (await action("click", "start-filing")).code,
    "CONTROL_REQUIRED",
  );
  assert((await action("highlight", "start-filing")).ok);
  assert.equal((await context()).mode, "guide");
  await button("Allow control").click();
  assert.equal((await context()).mode, "control");
  assert.equal((await a.tool("get_session_status")).mode, "control");
  assert.equal((await b.context()).mode, "guide");
  const pending = action("click", "start-filing");
  await page.waitForTimeout(200);
  await button("Pause").click();
  assert.equal((await pending).ok, false);
  assert.equal((await context()).code, "PAUSED");
  await button("Resume").click();
  assert.equal((await context()).mode, "guide");
  assert.equal((await context()).title, "Dashboard");
  await button("Allow control").click();
  async function tap(id) {
    const result = await action("click", id);
    assert(result.ok, id + " " + JSON.stringify(result));
  }
  await tap("nav-e-file");
  await tap("item-income-tax-returns");
  assert.deepEqual(
    (await context()).elements.filter((e) => e.expanded).map((e) => e.label),
    ["e-File", "Income Tax Returns"],
  );
  await page.screenshot({ path: ".local/menu.png" });
  await tap("item-file-income-tax-return");
  assert.equal((await b.context()).title, "Dashboard");
  assert.equal(
    (await action("click", "continue", undefined, v)).code,
    "STALE_PAGE",
  );
  const invalid = await action("click", "continue");
  assert.equal(invalid.code, "VALIDATION_FAILED");
  assert.equal(invalid.context.journey.screen, "Filing preferences");
  assert.match(JSON.stringify(await context()), /Select a filing mode/);
  await tap("mode-0");
  const beforeManual = await context();
  assert.equal(beforeManual.journey.selections.filing_mode, "Online");
  await page.locator("[data-agent-id=mode-1]").click();
  const stale = await action(
    "click",
    "continue",
    undefined,
    beforeManual.page_version,
  );
  assert.equal(stale.code, "STALE_PAGE");
  assert.equal(stale.context.journey.selections.filing_mode, "Offline");
  assert.equal(
    stale.context.elements.find((e) => e.id === "mode-1").selected,
    true,
  );
  assert.match(JSON.stringify(await context()), /Offline .selected./);
  await tap("mode-0");
  await tap("continue");
  await tap("new-filing");
  await tap("continue");
  assert((await action("select", "form", "ITR-1")).ok);
  await tap("continue");
  await tap("continue");
  await tap("reason-1");
  await page
    .locator("[data-agent-id=condition]")
    .selectOption("Other prescribed condition");
  assert.equal(
    (await context()).journey.selections.condition,
    "Other prescribed condition",
  );
  await tap("reason-2");
  await tap("continue");
  assert.equal((await context()).title, "Return Summary");
  const summary = (await context()).journey;
  assert.deepEqual(summary.selections, {
    assessment_year: "2026-27",
    filing_mode: "Online",
    taxpayer_status: "Individual",
    itr_form: "ITR-1",
    filing_reason: "Others",
  });
  assert.deepEqual(summary.preselected, ["assessment_year", "taxpayer_status"]);
  assert.deepEqual((await b.context()).journey.selections, {});
  await tap("section-0");
  await page.locator("[data-agent-id=job]").selectOption("Pensioner");
  assert((await action("fill", "city", "Fictional city")).ok);
  assert.equal(
    await page.locator("[data-agent-id=city]").inputValue(),
    "Fictional city",
  );
  assert(!JSON.stringify(await context()).includes("Fictional city"));
  await tap("continue");
  assert.deepEqual((await context()).journey.confirmed_sections, [
    "Personal Information",
  ]);
  await tap("nav-dashboard");
  assert.equal((await context()).journey.selections.employment, "Pensioner");
  await tap("start-filing");
  await tap("continue");
  await button("Back").click();
  assert((await action("select", "year", "2025-26")).ok);
  assert.equal((await context()).journey.selections.itr_form, undefined);
  await tap("continue");
  assert.equal(await page.locator('[data-agent-id="resume"]').count(), 0);
  await tap("nav-dashboard");
  await tap("start-filing");
  await tap("continue");
  await tap("resume");
  assert.equal((await context()).title, "Return Summary");
  assert.equal((await context()).journey.selections.employment, "Pensioner");
  await page.setViewportSize({ width: 1360, height: 1240 });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: ".local/summary.png" });
  for (const i of [1, 2, 3, 4]) {
    await tap("section-" + i);
    assert(!JSON.stringify(await context()).includes("600000"));
    await tap("continue");
  }
  await tap("continue");
  assert.equal((await context()).title, "Review return");
  assert.equal((await context()).journey.confirmed_sections.length, 5);
  console.log(
    "Live selections, hidden values, cross-step context, manual edits, isolation and confirmation progress verified",
  );
  await page.screenshot({ path: ".local/review.png" });
  assert.equal((await action("click", "confirm")).code, "RESTRICTED");
  assert(!JSON.stringify(await context()).includes("Fictional city"));
  assert(await button("Confirm demo return").isDisabled());
  await page.locator(".declaration input").check();
  await button("Confirm demo return").click();
  assert.equal((await context()).title, "Practice complete");
  console.log(
    "Nested menu, filing preferences, form, questionnaire, draft, five confirmations and review verified",
  );
  await button("End").click();
  await page.waitForTimeout(150);
  assert.equal((await context()).code, 403);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector(".dashboard");
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Manual confirmation, revocation and mobile width passed");
} finally {
  await browser.close();
  server.kill();
}
