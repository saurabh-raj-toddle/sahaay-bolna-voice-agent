# TaxEase checks · 19 December 2026

The TypeScript build, standalone browser SDK build, ten unit tests and local browser suite passed with fictional data.

## Page context and speech

A live call with scripted speech started on Choose ITR Form. The agent identified Online and ITR-2, detected a manual change to ITR-1, clicked Proceed with ITR-1 on request and then identified Return Summary and Others after manual navigation. The SDK replies and Bolna transcript contained no spoken tool labels, call syntax or waiting phrases. The harness checked text transcripts, without recording or independently transcribing the synthesized waveform.

The local browser suite also checked approved choices on previous screens, defaults, stale actions, a changed filing condition, a saved employment selection, five confirmations, focus and viewport after scrolling, and isolation between two tabs. A unit test rejects unexpected values and private fields in the opening snapshot.

## Earlier navigation tests

Two Chrome calls used the Bolna web SDK and scripted speech as the visitor microphone. The harness operated the widget to grant consent, pause and end. The agent chose each page action through authenticated callbacks. A second tab stayed on Dashboard.

- The shortcut test highlighted File Now, clicked it, chose Online, continued and started a new filing. The provider transcript and the SDK replies both contained the five result messages without a waiting phrase.
- The menu test opened e-File, selected Income Tax Returns and clicked File Income Tax Return. The SDK received three direct confirmations and the filing preferences screen opened.

An earlier test with empty strings produced a default spoken wait message. Each tool now uses one space and the sync script checks the exact value. The live tests flag common waiting phrases. These checks cover scripted English speech. Recognition, agent replies and latency may vary in a conversation.

## Local browser tests

A separate simulator ran the longer route from Dashboard through a new Individual ITR-1, the filing questionnaire, a fictional city edit, draft resume with assessment-year isolation, all five confirmations, verification and manual completion. The simulator also covered mismatched and replayed callback proofs, missing authorisation, foreign origin, browser timeout, stale commands, guide mode, pause during a pending click, restricted fields, validation, access revocation and mobile page width. Only the simulated suite went through final confirmation. No return was sent to a tax service.

[Dashboard](dashboard.png) · [Live menu](menu.png) · [Simulated summary](summary.png) · [Simulated preview](review.png)

## Guided practice rehearsal

The final seven-turn Bolna call with scripted English speech took about two minutes. Starting from Filing preferences, Sahaay identified step one, asked for a year, accepted the spoken range, asked for filing mode and left both controls unchanged while the visitor worked. The test waited 18 seconds after the instruction. No idle reminder appeared. At the spoken checkpoint the reply was “Select Continue.”

After manual navigation and an intentional ITR-2 selection, Sahaay requested permission to switch to ITR-1. The form remained ITR-2 until the spoken yes. The browser then confirmed ITR-1 on the same page. After two more manual navigation steps, Sahaay identified Reason for filing and recalled 2025-26. The second tab stayed on Dashboard. No spoken tool names or filler appeared in the SDK replies. Run with `GUIDANCE=1 npm run test:live` against the live demo.

## Production-oriented prompt

After the prompt change, a scripted Bolna web call started on Choose ITR Form. Sahaay reported Online and ITR-2 without suggesting a different form. It recognized a manual change to ITR-1, opened the introduction only on request and identified the selected filing reason on Return Summary. The four replies contained no role-play terminology or spoken tool names. Twelve local tests and the TypeScript check passed. These checks used the local simulator and no real taxpayer data. They do not certify a production deployment.
