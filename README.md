# TaxEase · Sahaay web co-browsing demo

TaxEase is a local React practice portal. It uses **fictional data only**. It neither calculates tax nor submits a return. Bolna handles the web conversation. The browser SDK points to authorised elements, moves through the form and reports the result.

## Scope of the live prompt

The [live prompt](bolna/agent-prompt.txt) supports general filing navigation. It uses the visitor’s stated preference and current portal validation to identify mismatches. For AY 2026–27, it recommends the likely form from the visitor’s stated facts, asks about material uncertainties and updates the recommendation as new facts arrive. A recommendation alone does not change the form. The local portal still supports only the Online, Individual and ITR-1 route. A limitation of this environment says nothing about a visitor’s tax eligibility.

The prompt alone does not make the local implementation suitable for live tax data. Review production authentication, field restrictions, hosting, voice data handling and provider retention before connecting a real portal. Sensitive and final actions need enforcement in the application and backend.

## Run it

- Open [the local portal](http://localhost:3001) when the application is running. Use desktop Chrome for the demo. Grant microphone permission when you start voice assistance.
- The project uses Node 24, npm, Chrome and cloudflared. On a fresh checkout install dependencies with `npm ci`, install cloudflared, then create a private `.env` using `.env.example`. The current workspace already has the key and agent ID. Never copy credentials into client code.
- `npm run live` builds the app, starts a temporary HTTPS tunnel, updates the dedicated demo agent's callback URLs and starts both local listeners. This command modifies the demo agent. Run one instance at a time. Stop with Ctrl+C. See [Bolna configuration](bolna/README.md).
- `npm run dev` builds and starts the local listeners only, without changing the remote agent. Live co-browsing requires that the registered tunnel is still connected to port 3002. Without it, the voice call may connect but cannot control the page.
- `npm run build` type-checks and builds both the demo and standalone SDK. No telephone number or widget key is required.

## Walkthrough

The dashboard and filing screens follow the Income Tax Department’s [dashboard guide](https://www.incometax.gov.in/iec/foportal/help/how-to-use-e-filing-dashboard-worklist) and [ITR-1 instructions](https://www.incometax.gov.in/iec/foportal/newdownloads/itr/itr-UM). TaxEase has independent branding and fictional data. Other services provide practice navigation and sample views.

1. Choose **Start voice assistance**. Ask “Show me the File Now button.” Guide mode can read, highlight and scroll. Select **Allow control** for clicks and edits. Wait for each result.
2. For the longer path, say “Open the e-File menu”, “Click Income Tax Returns”, then “Click File Income Tax Return”. The shortcut is “Click File Now”.
3. Use the sample assessment year, choose Online and continue. Start New Filing, proceed with Individual and select ITR-1. Click Proceed with ITR-1, then Let's Get Started. Select Others for this example and continue.
4. Open Personal Information and say “Show me the city field.” Enter a fictional city manually. Confirm that section and review the four remaining sections separately. Use only fictional amounts. Returning to the dashboard keeps one draft in the current tab until reload.
5. Choose **Pause** to suspend sharing. Resume restores guide mode. Mute silences the microphone. **End** revokes access and ends audio.
6. After the five confirmations, proceed to verification. Only the visitor can tick the declaration and choose **Confirm demo return**. **Reset demo** discards the draft and ends assistance.

[Dashboard](docs/dashboard.png) · [Nested menu](docs/menu.png) · [Return summary](docs/summary.png) · [Preview](docs/review.png) · [Test report](docs/verification.md)

## Rehearse guided filing

Use only the fictional details below. Start on **File Now** with **Start voice assistance** in guide mode. Wait for Sahaay to finish each reply.

1. Say “I'm filing for 2026–27 directly on this website. What should I select?” Choose Online and Continue.
2. Say “I can handle the next few steps myself.” Choose Start New Filing, Individual and Proceed. Say “I'm stuck again. What do I do here?”
3. Describe salary, bank interest and mutual fund investments. When asked about sales, say “I didn't sell or redeem anything. I only buy through monthly SIPs. I'm an Indian resident under the fifty lakh limit.”
4. After Sahaay suggests ITR-1, decline the offer to click. Select ITR-2 yourself, then say “Done. Let's move ahead.” This spoken checkpoint triggers a comparison with the earlier recommendation.
5. When Sahaay offers to switch the form, click **Allow control** before saying “Yes, please fix it.” The agent should change only the form. Say “Take me to the next step” separately.
6. Choose Let's Get Started manually. Ask “Which year did I select and why did you recommend that form?” Then ask “What's this page asking me?”

The assistant checks when you speak. A silent click alone does not start a conversation. Speak within 30 seconds to avoid the silence timeout. If a user intentionally chooses a different form, Sahaay respects that decision. The prompt does not manufacture a mistake or a prior recommendation.

## What Sahaay can see

Start a call on any practice screen. The session includes the current page, fixed-option choices, defaults, saved draft step and confirmed sections. Try “Which form did I select?” Change it manually, then ask “Which form is selected now?” A fresh page read also shows expanded menus, selected options, keyboard focus and which approved controls are in view. See the [example payloads](bolna/examples.json).

Only the current tab participates. Text entered into fields, tax amounts, account numbers and the declaration are excluded from the page snapshot. Speech still goes to Bolna, so use fictional examples. Pause stops further page reads and actions. Previously shared information may remain in the call. End the call to close the session.

## Architecture

- `apps/demo-web` is the TaxEase SPA. One mounted Sahaay widget survives route changes.
- `packages/browser-sdk` builds to `dist/sahaay.js`. The framework-independent SDK uses a Shadow DOM widget, the official Bolna Web Call SDK and Socket.IO. A website can mount it with `Sahaay.init({mount: document.getElementById('assistant')})`. Mark the active container with `data-agent-page`. Only element IDs with explicit labels are read. Buttons require type button and data-agent-click=true. Text fields require autocomplete off and data-agent-fill=true. Mark an entire restricted subtree with data-agent-restricted. Never annotate genuine sensitive data.
- `apps/server` binds the temporary Bolna run ID and a random reference to one browser token and socket. The browser connects directly to Bolna over WebRTC. API keys stay on the backend. Express only listens on loopback. The demo trusts local users of this machine and allows only the two loopback origins on the app port.
- Only the callback listener on 3002 is tunnelled. A matching Bolna pre-call record is required for each tool. The SDK and server both validate mode, target, version and permission. The browser rechecks after cursor motion. The server reports a timeout as an unknown result. Socket loss and tab closure revoke the session.
- In-memory state, a single backend, a short-lived tunnel and local access are demo choices. Production needs authenticated website users, tenant-specific secrets and allowlists, a stable HTTPS origin, retention review for Bolna call records, monitoring and a shared session store if scaled. The browser SDK does not control other sites or tabs.

## Tests

- `npm test` runs validation checks without voice calls.
- `npm run test:browser` builds a separate simulator and runs local Chrome on ports 3201/3202. The simulator is opt-in and inaccessible from the live app.
- `npm run test:live` requires a running live app, macOS Samantha speech and ffmpeg. It uses real Bolna credits, local test speech, a temporary Chrome profile and no physical microphone. The default script ends after pointing to the city field in Personal Information. Use `SHORT=1 npm run test:live` for the five-command shortcut or `MENU=1 npm run test:live` to exercise the three menu levels. Use `CONTEXT=1 npm run test:live` to start midway through a filing and simulate manual edits while talking. Use `GUIDANCE=1 npm run test:live` to rehearse the mismatch and consent scenario. Use `REASON=1 npm run test:live` to start on the filing questionnaire, ask for help and enable control without announcing it. Use `RECOMMEND=1 npm run test:live` to test form recommendations, changed facts and a read-only dropdown. Use `REHEARSE=1 npm run test:live` for the full recorded-speech rehearsal. Each run checks returned assistant messages for spoken delays and tool syntax. Test speech is only a visitor input fixture. No SDK actions are injected in this test.
- Screenshots and test audio are local under ignored `.local/`. The simulator and live test never send a return to any external tax service.
