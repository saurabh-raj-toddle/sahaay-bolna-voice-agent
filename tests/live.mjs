import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
const dir = ".local/";
const route = [
  ["Please point to the File Now button.", "highlight"],
  ["Click File Now.", "Filing preferences"],
  ["Choose online filing.", "Online"],
  ["Click Continue.", "Income Tax Return"],
  ["Click Start New Filing.", "Select Status"],
  ["Click Proceed.", "Choose ITR Form"],
  ["Select ITR one from the dropdown.", "ITR-1"],
  ["Click Proceed with ITR one.", "ITR-1 (Sahaj)"],
  ["Click Let's get started.", "Reason for filing"],
  ["Select Others as the filing reason.", "Others"],
  ["Click Continue.", "Return Summary"],
  ["Click Personal Information.", "Personal Information"],
  ["Show me the city field.", "city-highlight"],
];
const guidance = Boolean(process.env.GUIDANCE);
const reasonCall = Boolean(process.env.REASON);
const recommendation = Boolean(process.env.RECOMMEND);
const rehearsal = Boolean(process.env.REHEARSE);
const turns = rehearsal
  ? [
      [
        "I'm filing for twenty twenty six to twenty seven directly on this website. What should I select?",
        "answer:website",
      ],
      ["I can handle the next few steps myself.", "answer:solo"],
      ["I'm stuck again. What do I do here?", "answer:sources"],
      [
        "I have a full time job, bank interest, and mutual fund investments.",
        "answer:sales",
      ],
      [
        "No sales, just monthly S I Ps. I'm an Indian resident under the fifty lakh limit.",
        "answer:offer",
      ],
      ["No thanks, I'll do it myself.", "answer:declined"],
      ["Done. Let's move ahead.", "answer:mismatch"],
      ["Yes, please fix it.", "ITR-1"],
      ["Take me to the next step.", "ITR-1 (Sahaj)"],
      [
        "Which assessment year did I select and why did you recommend that form?",
        "answer:why",
      ],
      ["What's this page asking me?", "answer:reasonIntro"],
    ]
  : recommendation
    ? [
        [
          "I have a salaried job and some investments. Which I T R form should I select?",
          "answer:likely",
        ],
        [
          "No sales. Just salary and bank interest. I'm an Indian resident under the fifty lakh limit. Which form fits?",
          "answer:simple",
        ],
        [
          "Correction, I also have short term capital gains from selling shares. No business income. Which form now?",
          "answer:gains",
        ],
      ]
    : reasonCall
      ? [
          [
            "I'm stuck on this question. Can you help me decide?",
            "answer:reason",
          ],
          ["I'm filing because I want a refund.", "answer:clarify"],
          ["Please select Others for me.", "Others"],
          ["I'm ready. What's next?", "answer:reasonNext"],
        ]
      : guidance
        ? [
            [
              "I'm filing for the first time. Can you help me with my return?",
              "answer:orient",
            ],
            ["Twenty twenty five to twenty six.", "answer:mode"],
            [
              "Directly on the website. I'll do it myself.",
              "answer:independent",
            ],
            ["I'm ready. What's next?", "answer:next"],
            [
              "I intended to select I T R one. Did I choose the right one?",
              "answer:mismatch",
            ],
            ["Yes, please fix it for me.", "ITR-1"],
            [
              "Which screen am I on, and which assessment year did I tell you earlier?",
              "answer:recall",
            ],
          ]
        : process.env.CONTEXT
          ? [
              [
                "Which filing mode and I T R form are currently selected?",
                "answer:initial",
              ],
              ["Which form is selected now?", "answer:changed"],
              ["Click Proceed with I T R one.", "ITR-1 (Sahaj)"],
              [
                "Which page am I on, and what filing reason did I choose?",
                "answer:summary",
              ],
            ]
          : process.env.MENU
            ? [
                ["Open the e-File menu.", "item-income-tax-returns"],
                ["Click Income Tax Returns.", "item-file-income-tax-return"],
                ["Click File Income Tax Return.", "Filing preferences"],
              ]
            : process.env.SHORT
              ? route.slice(0, 5)
              : route;
const sentences = turns.map((t) => t[0]);
fs.mkdirSync(dir, { recursive: true });
const files = sentences.map((text, i) => {
  const name = dir + "command" + i;
  execFileSync("say", [
    "-v",
    "Samantha",
    "-r",
    "150",
    "-o",
    name + ".aiff",
    text,
  ]);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    name + ".aiff",
    "-ar",
    "48000",
    "-ac",
    "1",
    name + ".wav",
  ]);
  assert(fs.statSync(name + ".wav").size > 50000);
  return fs.readFileSync(name + ".wav").toString("base64");
});
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--mute-audio",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
  });
  await page.addInitScript(() => {
    // A synthetic microphone track for the browser only. Bolna handles all call audio and tool decisions.
    let ctx, output;
    navigator.mediaDevices.getUserMedia = async () => {
      ctx ??= new AudioContext();
      await ctx.resume();
      output = ctx.createMediaStreamDestination();
      const sound = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = sound.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() - 0.5) * 0.004;
      const room = ctx.createBufferSource();
      room.buffer = sound;
      room.loop = true;
      room.connect(output);
      room.start();
      return output.stream;
    };
    window.speak = async (file) => {
      const clip = ctx.createBufferSource();
      clip.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(file), (c) => c.charCodeAt(0)).buffer,
      );
      clip.connect(output);
      clip.start();
    };
  });
  const url = "http://localhost:3001";
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: dir + "dashboard.png" });
  const other = await browser.newPage();
  await other.goto(url);
  await page.bringToFront();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (id) => page.locator('[data-agent-id="' + id + '"]');
  if (process.env.CONTEXT) {
    await field("start-filing").click();
    await field("year").selectOption("2025-26");
    for (const id of ["mode-0", "continue", "new-filing", "continue"])
      await field(id).click();
    await field("form").selectOption("ITR-2");
  }
  if (reasonCall) {
    for (const id of [
      "start-filing",
      "mode-0",
      "continue",
      "new-filing",
      "continue",
    ])
      await field(id).click();
    await field("form").selectOption("ITR-1");
    await field("continue").click();
    await field("continue").click();
  }
  if (recommendation) {
    for (const id of [
      "start-filing",
      "mode-0",
      "continue",
      "new-filing",
      "continue",
    ])
      await field(id).click();
  }
  if (guidance || rehearsal) await field("start-filing").click();
  const mint = page.waitForRequest((r) =>
    r.url().endsWith("/api/bolna-session"),
  );
  await button("Start voice assistance").click();
  const initial = (await mint).postDataJSON().journey;
  if (recommendation) {
    assert.equal(initial.screen, "Choose ITR Form");
    assert.equal(initial.selections.assessment_year, "2026-27");
  }
  if (reasonCall) assert.equal(initial.screen, "Reason for filing");
  if (guidance) assert.equal(initial.screen, "Filing preferences");
  if (process.env.CONTEXT) {
    assert.equal(initial.screen, "Choose ITR Form");
    assert.equal(initial.selections.itr_form, "ITR-2");
    assert.equal(initial.selections.assessment_year, "2025-26");
  }
  try {
    await button("Allow control").waitFor({ timeout: 20000 });
    if (!reasonCall && !rehearsal)
      await button("Allow control").click({ timeout: 20000 });
    await page.waitForTimeout(reasonCall ? 12500 : 10000);
    if (reasonCall) {
      const intro = await page.locator("aside .note").innerText();
      console.log("Opening display", intro);
      assert.match(intro, /filing reason page.*main reason/i);
    }
    const ask = async (i) => {
      console.log(new Date().toISOString(), "Speaking", sentences[i]);
      await page.evaluate((f) => window.speak(f), files[i]);
    };
    await page.evaluate(() => {
      const node = document
        .querySelector("aside > div > div")
        .shadowRoot.querySelector(".note");
      window.replies = [];
      new MutationObserver(() => {
        if (node.textContent) window.replies.push(node.textContent);
      }).observe(node, { childList: true, characterData: true, subtree: true });
    });
    for (const [i, [sentence, stage]] of turns.entries()) {
      if (reasonCall && stage === "Others")
        await button("Allow control").click();
      if (stage === "answer:next") {
        await field("year").selectOption("2025-26");
        await field("mode-0").click();
      }
      if (rehearsal) {
        if (stage === "answer:solo") {
          await field("mode-0").click();
          await field("continue").click();
        }
        if (stage === "answer:sources") {
          await field("new-filing").click();
          await field("continue").click();
        }
        if (stage === "answer:mismatch")
          await field("form").selectOption("ITR-2");
        if (stage === "ITR-1") await button("Allow control").click();
        if (stage === "ITR-1 (Sahaj)")
          assert.equal(await field("form").inputValue(), "ITR-1");
        if (stage === "answer:why") await field("continue").click();
      } else if (stage === "answer:mismatch") {
        for (const id of ["continue", "new-filing", "continue"])
          await field(id).click();
        await field("form").selectOption("ITR-2");
      }
      if (stage === "answer:recall") {
        assert.equal(await field("form").inputValue(), "ITR-1");
        for (const id of ["continue", "continue"]) await field(id).click();
      }
      if (stage === "answer:changed") await field("form").selectOption("ITR-1");
      if (stage === "answer:summary") {
        for (const id of ["continue", "reason-2", "continue"])
          await field(id).click();
      }
      const before = await page.evaluate(() => window.replies.length);
      await ask(i);
      if (stage.startsWith("answer:")) {
        await page.waitForFunction((n) => window.replies.length > n, before, {
          timeout: 25000,
        });
        // Leave enough time for the user to work past Bolna's default idle reminder.
        await page.waitForTimeout(
          rehearsal
            ? ["answer:why", "answer:offer", "answer:mismatch"].includes(stage)
              ? 10500
              : 8000
            : stage === "answer:independent"
              ? 18000
              : recommendation || guidance || reasonCall
                ? 11500
                : 7500,
        );
        const answer = await page.evaluate(
          (n) => window.replies.slice(n).join(" "),
          before,
        );
        console.log(stage, answer);
        if (rehearsal && stage !== "answer:mismatch") {
          const patterns = {
            "answer:website": /online/i,
            "answer:solo": /time|here|ready|sure|okay|need|quiet|yourself/i,
            "answer:sources": /income|earn/i,
            "answer:sales": /sell|redeem|sold|redemption/i,
            "answer:offer": /i[. ]*t[. ]*r[ .-]*(1|one)/i,
            "answer:declined":
              /time|here|ready|sure|okay|yourself|problem|course|fine|go ahead/i,
            "answer:why": /2026|twenty[ -]six/i,
            "answer:reasonIntro": /why|reason|prompted/i,
          };
          assert.match(answer, patterns[stage]);
          if (stage === "answer:why")
            assert.match(
              answer,
              /salary|interest|investments|redemption|gains/i,
            );
          if (stage === "answer:reasonIntro")
            assert.doesNotMatch(answer, /exemption|seventh|139|others/i);
          if (stage === "answer:offer" || stage === "answer:declined")
            assert.equal(await field("form").inputValue(), "");
        } else if (recommendation) {
          assert.doesNotMatch(
            answer,
            /read the|documentation|form.selection help|proceed button|wizard|consult|tell me which form|refer to/i,
          );
          assert.match(
            answer,
            stage === "answer:gains"
              ? /i[. ]*t[. ]*r[ .-]*(2|two)/i
              : /i[. ]*t[. ]*r[ .-]*(1|one)/i,
          );
          assert.equal(await field("form").inputValue(), "");
        } else if (reasonCall) {
          assert.doesNotMatch(
            answer,
            /exemption|seventh|139|others|assessment year|online|step one|taxpayer status|ITR-1|allow control/i,
          );
          if (stage === "answer:reason")
            assert.match(answer, /why|reason|prompted|what.*fil/i);
          if (stage === "answer:clarify") {
            assert.match(answer, /\?/);
            assert.equal(
              await page
                .locator('[data-agent-id^="reason-"][aria-pressed=true]')
                .count(),
              0,
            );
          }
          if (stage === "answer:reasonNext") {
            assert.match(answer, /continue/i);
            assert.equal(
              await page
                .locator("[data-agent-page]")
                .getAttribute("data-agent-page"),
              "Reason for filing",
            );
          }
        } else if (stage === "answer:orient") {
          assert.match(answer, /step (one|1)|first step/i);
          assert.match(answer, /year/i);
        } else if (stage === "answer:mode") {
          assert.match(answer, /online|website|upload|mode|prepare|how.*file/i);
        } else if (stage === "answer:independent") {
          assert.equal(await field("year").inputValue(), "2026-27");
          assert.equal(
            await field("mode-0").getAttribute("aria-pressed"),
            "false",
          );
        } else if (stage === "answer:next") {
          assert.match(answer, /continue/i);
          assert.doesNotMatch(answer, /2025|online|correct|looks good/i);
          assert.equal(await field("year").inputValue(), "2025-26");
        } else if (stage === "answer:mismatch") {
          assert.match(answer, /i[. ]*t[. ]*r[ .-]*(2|two)/i);
          assert.match(answer, /i[. ]*t[. ]*r[ .-]*(1|one)/i);
          assert.match(
            answer,
            /would you|shall I|want me|should I|may I|can I|\?/i,
          );
          assert.equal(await field("form").inputValue(), "ITR-2");
        } else if (stage === "answer:recall") {
          assert.match(answer, /reason|questionnaire|why (you|are)/i);
          assert.match(answer, /2025|twenty[ -]five/i);
        } else if (stage === "answer:initial") {
          assert.match(answer, /online/i);
          assert.doesNotMatch(
            answer,
            /i[. ]*t[. ]*r[ .-]*(1|one)|wrong form|switch/i,
          );
          assert.equal(await field("form").inputValue(), "ITR-2");
          assert.match(answer, /i[. ]*t[. ]*r[ .-]*(2|two)/i);
        } else if (stage === "answer:changed") {
          assert.match(answer, /i[. ]*t[. ]*r[ .-]*(1|one)/i);
        } else {
          assert.match(answer, /summary/i);
          assert.match(answer, /other/i);
        }
        continue;
      }
      await page.waitForFunction(
        (stage) => {
          if (stage.startsWith("item-"))
            return !!document.querySelector('[data-agent-id="' + stage + '"]');
          if (stage === "highlight")
            return document
              .querySelector("aside > div > div")
              .shadowRoot.querySelector("ol")
              .textContent.includes("Highlighted");
          if (stage === "Online" || stage === "Others")
            return Array.from(
              document.querySelectorAll("button[aria-pressed=true]"),
            ).some((el) => el.textContent.includes(stage));
          if (stage === "ITR-1")
            return (
              document.querySelector("[data-agent-id=form]")?.value === stage
            );
          if (stage === "city-highlight")
            return document
              .querySelector("aside > div > div")
              .shadowRoot.querySelector("ol")
              .textContent.includes("Highlighted City");
          return (
            document.querySelector("[data-agent-page]")?.dataset.agentPage ===
            stage
          );
        },
        stage,
        { timeout: 31000 },
      );
      console.log("Verified", stage);
      if (stage === "item-file-income-tax-return")
        await page.screenshot({ path: dir + "live-menu.png" });
      await page.waitForTimeout(6400);
    }
    assert.equal(
      await other.locator("[data-agent-page]").getAttribute("data-agent-page"),
      "Dashboard",
    );
    const replies = await page.evaluate(() => window.replies);
    console.log("Agent replies:", replies);
    assert.doesNotMatch(
      replies.join(" "),
      /\b(practice|fictional|demo|exercise|sample|simulated)\b/i,
    );
    if (reasonCall)
      assert.doesNotMatch(
        replies.join(" "),
        /allow control|enable control|tell me when|grant.*control/i,
      );
    assert(
      replies.filter((r) => r.trim()).length >= turns.length,
      "Expected a result for each command",
    );
    assert(
      !/let me|give me a moment|one moment|bear with me|i.ll try that|just a moment|are you still there|tool[ _-]*call|function[ _-]*call|get[ _-]*(page[ _-]*context|session[ _-]*status)|perform[ _-]*browser[ _-]*action|tab[ _-]*ref|page[ _-]*version|element[ _-]*id|[{}]/i.test(
        replies.join(" "),
      ),
    );
    await button("Pause").click();
    console.log("Checked tab isolation and agent messages");
  } finally {
    console.log(
      "Last activity",
      await page.locator("aside li").allTextContents(),
      await page.locator("aside h2").innerText(),
    );
    await page.screenshot({ path: dir + "live.png" });
    if (await button("End").isVisible()) await button("End").click();
    await page.waitForTimeout(800);
  }
} finally {
  await browser.close();
}
