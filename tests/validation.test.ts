import { screenIntro } from "../apps/server/welcome.ts";
import { Journey } from "../packages/shared/journey.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { Request, validate, type Context } from "../packages/shared/index.ts";
const page: Context = {
  title: "Filing preferences",
  page_version: "5",
  elements: [
    {
      id: "mode",
      label: "Filing mode",
      role: "select",
      actions: ["highlight", "select"],
      options: ["Online", "Offline"],
    },
  ],
};
const a = Request.parse({
  action: "select",
  element_id: "mode",
  value: "Online",
  page_version: 5,
});
test("valid dropdown", () =>
  assert.equal(validate(page, "control", a), undefined));
test("stale actions fail", () =>
  assert.equal(
    validate(page, "control", { ...a, page_version: "4" }),
    "STALE_PAGE",
  ));
test("guide cannot change fields", () =>
  assert.equal(validate(page, "guide", a), "CONTROL_REQUIRED"));
test("guide can point", () =>
  assert.equal(
    validate(page, "guide", { ...a, action: "highlight" }),
    undefined,
  ));
test("paused guide cannot point", () =>
  assert.equal(
    validate(page, "paused", { ...a, action: "highlight" }),
    "PAUSED",
  ));
test("final action cannot be requested", () =>
  assert.equal(
    validate(page, "control", { ...a, element_id: "confirm", action: "click" }),
    "RESTRICTED",
  ));
test("unknown option rejected", () =>
  assert.equal(
    validate(page, "control", { ...a, value: "Other" }),
    "INVALID_OPTION",
  ));
test("selectors, script actions blocked", () => {
  for (const invalid of [
    { element_id: "body > button" },
    { action: "execute_script" },
  ])
    assert.equal(Request.safeParse({ ...a, ...invalid }).success, false);
});

test("tool calls have no spoken lead-in or automatic fillers", () => {
  const read = (path: string) =>
    JSON.parse(readFileSync("bolna/" + path, "utf8"));
  assert.equal(
    read("agent-config.json").tasks[0].task_config.use_fillers,
    false,
  );
  assert.equal(
    read("agent-config.json").tasks[0].task_config.check_if_user_online,
    false,
  );
  for (const name of [
    "get_session_status",
    "get_page_context",
    "perform_browser_action",
  ]) {
    // Empty text triggers the provider's default speech. A space keeps the call silent.
    assert.equal(read("tools/" + name + ".json").pre_call_message, " ");
  }
});

test("call-start context permits only named portal options", () => {
  const snapshot = {
    screen: "Choose ITR Form",
    selections: { filing_mode: "Online", itr_form: "ITR-2" },
    preselected: [],
    confirmed_sections: [],
    completed: false,
  };
  assert(Journey.safeParse(snapshot).success);
  for (const change of [
    { screen: "untrusted data" },
    { city: "Private city" },
    { selections: { salary: 12000 } },
    { selections: { itr_form: "unknown" } },
    { confirmed_sections: ["unrecognised"] },
    { declaration: true },
  ])
    assert.equal(Journey.safeParse({ ...snapshot, ...change }).success, false);
});

test("the welcome uses the current screen and asks only for an unresolved reason", () => {
  const j = Journey.parse({
    screen: "Reason for filing",
    selections: { assessment_year: "2026-27", itr_form: "ITR-1" },
    draft: { assessment_year: "2026-27", last_step: "Filing preferences" },
    preselected: ["assessment_year"],
    confirmed_sections: [],
    completed: false,
  });
  assert.match(screenIntro(j), /main reason/i);
  assert.doesNotMatch(
    screenIntro(j),
    /step one|year|ITR|2026|exemption|others/i,
  );
  j.selections.filing_reason = "Others";
  assert.doesNotMatch(screenIntro(j), /main reason/i);
  j.selections.filing_reason =
    "Conditions under the seventh proviso to section 139(1)";
  assert.match(screenIntro(j), /event/i);
  j.selections.condition = "Electricity expenditure";
  assert.doesNotMatch(screenIntro(j), /event/i);
  assert.match(
    screenIntro({ ...j, screen: "Return Summary" }),
    /Return Summary/,
  );
});

test("Sahaay recommends the appropriate form and leaves edits to the visitor", () => {
  const prompt = readFileSync("bolna/agent-prompt.txt", "utf8");
  assert.doesNotMatch(
    prompt,
    /\b(fictional|practice|sample|demo|simulated|exercise)\b/i,
  );
  assert.match(prompt, /I recommend ITR-1/);
  assert.match(prompt, /short-term capital gains.*ITR-2/i);
  assert.match(prompt, /Never send them to read documentation/);
  assert.doesNotMatch(
    prompt,
    /Never decide eligibility|guide them to the portal's form selection help|refer them to official guidance/i,
  );
  assert.match(prompt, /Never click Proceed automatically/);
  assert.match(prompt, /final submission and e-verification to the visitor/);
  const j = Journey.parse({
    screen: "Choose ITR Form",
    selections: { itr_form: "ITR-2" },
    preselected: [],
    confirmed_sections: [],
    completed: false,
  });
  for (const intro of [
    screenIntro(),
    screenIntro(j),
    screenIntro({ ...j, screen: "Review return" }),
    screenIntro({ ...j, screen: "Practice complete" }),
  ]) {
    assert.doesNotMatch(intro, /fictional|practice|example|sample|demo|ITR-1/i);
  }
});

test("the rehearsal distinguishes a preference check, a correction and navigation", () => {
  const prompt = readFileSync("bolna/agent-prompt.txt", "utf8");
  assert.match(
    prompt,
    /Declining an offer to click does not erase the recommendation/,
  );
  assert.match(prompt, /read-only checkpoint/);
  assert.match(prompt, /exactly one dropdown change/);
  assert.match(prompt, /ONE forward navigation/);
  assert.match(
    prompt,
    /answer BOTH from current selections and remembered facts/,
  );
  assert.match(prompt, /Never invent a previous conversation/);
});
