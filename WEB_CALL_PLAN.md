# Voice co-browsing MVP

**Decision — Bolna web calls only.** The visitor selects **Start voice assistance** and grants microphone access in the browser. Audio plays on the same device. The product has no phone number field, dialler, outbound call endpoint, callback scheduler or telephone fallback.

## Visitor experience

1. Show what the assistant can see and do before starting. Begin in **Guide me** mode, which permits reading approved page context, pointing and scrolling.
2. Connect the microphone using Bolna's Web Call SDK. Show connecting, listening, muted, paused and ended states based on actual events. If access is denied, explain how to retry and leave the website usable.
3. Offer **Allow control** for clicks, selections and edits. Only perform changes the visitor requests. Show the AI cursor and the last verified result.
4. Keep **Mute**, **Pause assistance** and **End** available throughout. Mute affects the microphone. Pause blocks page sharing and browser commands immediately, including pending actions. End revokes access and stops the web call.
5. Keep the voice client mounted above the single-page app's router. Update the context on each screen change. A full reload ends the session. Require a new user start and fresh consent.

## Verified workflow

The simulator checks two simultaneous browser sessions, pause during cursor movement, stale page protection and manual-only confirmation. Live tests use a real Bolna web call with scripted microphone input. The backend matches each authenticated custom function request with a one-use pre-call notification containing Bolna's execution ID and the same tab reference and tool arguments. It refuses requests without that match.

## Implementation

- **Voice** — Use [Bolna Web Calls](https://www.bolna.ai/web-calls) and [@bolna/web-call](https://github.com/bolna-ai/web-call) for browser audio and call controls. Keep all speech processing and AI reasoning within Bolna.
- **Session** — The authenticated Node.js and Express backend creates a short-lived session for one tab and obtains single-use web call credentials. Keep the Bolna API key on the server. Use HTTPS, rate limits and one in-memory server instance for the demo.
- **Tools** — Configure [Bolna custom functions](https://www.bolna.ai/docs/tool-calling/custom-function-calls) for page context, browser actions and session status. Authenticate requests, validate them with Zod and route them through an authenticated Socket.IO connection. Revoke access on disconnect, expiry or call end.
- **Browser SDK** — Use framework-independent TypeScript. Share only approved page and progress information, labels, fixed-option choices, validation state, focus, visibility and stable element IDs. Exclude sensitive fields, arbitrary page text, raw HTML and URL query strings. Never run model-supplied code or selectors.
- **Actions** — Validate permission, action ID, target, page version and deadline immediately before execution. Move the cursor, highlight the target, execute once and verify the result. Return a compact acknowledgement with updated context. A timeout means the outcome is unknown. Refresh state before retrying.
- **Demo** — Use React, TypeScript, Vite and Tailwind. Keep final submissions under manual user control. Use fictional data and a compact event log. Defer a separate dashboard, extra sites and transcript storage.

## TaxEase demo scenario

Use the simulated income tax portal. Highlight File Now or use e-File → Income Tax Returns → File Income Tax Return. Choose Online, start a sample ITR-1, answer the practice questionnaire and review all five sections. Leave the declaration and final confirmation to the visitor. See [the walkthrough](README.md).

## Release checks

- Test microphone denial, two-tab isolation, stale targets, duplicate commands, slow responses, pause during cursor movement, disconnect and reload.
- Verify that a route change preserves the live call and that ending it releases the microphone and prevents further commands.
- Confirm the hackathon accepts web calls and rehearse using the actual Bolna agent. Keep any local tool simulator clearly separate from the live demo.
