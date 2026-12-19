# Sahaay · TaxEase

The actual application uses **Sahaay – TaxEase**, created through [Bolna MCP](https://mcp.bolna.ai/). The earlier **Sahaay – Web Copilot** is a separate voice-only agent. The project's private .env points to TaxEase.

## Provisioning

The project-scoped Codex configuration uses `mcp.mjs` to read the private key from .env and access the official hosted MCP. The configured command uses this Mac's absolute paths. The API key is never embedded in the SDK.

The [configuration](agent-config.json), [prompt](agent-prompt.txt) and [tools](tools) are the inputs to `sync.mjs`. It assembles api_tools.tools and api_tools.tools_params, adds the current HTTPS origin, an authenticated pre-call notification, a secret HTTP header and an internal tab reference. Public templates contain placeholders. Do not upload the local .env or the full rendered configuration.

The MCP partial update tool saved the prompt but ignored changes to tasks. Initial full provisioning therefore used MCP create_agent and read-back via get_agent. A refresh of the same dedicated demo agent uses the full agent configuration endpoint and MCP verification. When refreshing the existing TaxEase agent, sync keeps its current model, voice, transcription and multilingual settings. The prompt, welcome, call settings and tools come from the project. Sync verifies the saved model and voice, the welcome, and both URLs and authentication settings for each of the three tools.

## Call context

When the visitor starts a call, the SDK reads the optional `data-agent-journey` attribute from the active page. The [shared schema](../packages/shared/journey.ts) validates the allowlisted snapshot in the SDK and backend. The backend passes it as the execution variable `opening_context` along with a fresh internal `tab_ref`. The backend also generates a short `screen_intro` from the validated page and the presence of a filing reason or required condition. Bolna inserts this into the opening greeting. Never pass raw text or a form object to the prompt.

During a call, the agent is instructed to retrieve fresh context before answering page questions and acting. The SDK reads the live DOM when asked. Successful actions, validation errors and server-side stale version rejections return context, including the revised journey. Only the latest read describes current selections. No continuous DOM stream is sent. Page versions cover choices and open menus. Focus and viewport information are read afresh without invalidating commands during a scroll.

## Guidance and consent

The prompt keeps spoken preferences separate from the current on-screen choices. The guide matches the current title to a single step. A prefilled year is an open question only on Filing preferences. Earlier fields provide history elsewhere. On Reason for filing the guide asks for the visitor's purpose before discussing a choice. An ambiguous answer calls for a follow-up. The current mode returned by the browser session determines control permissions. The agent checks this on the next request without requiring a spoken permission update. When the visitor asks to move ahead, Sahaay checks for discrepancies. The local UI supports Online, Individual and ITR-1. The agent treats those as interface limitations. It flags only discrepancies with the visitor’s expressed intent or an actual validation message, and leaves form eligibility, tax decisions, sensitive entries and submission to the visitor. A verbal yes after a correction offer authorizes only that edit, and browser control must already be enabled.

The agent uses spoken checkpoints. The model does not receive unsolicited page changes while the visitor works silently. The provider's idle reminder is disabled with `check_if_user_online: false`. The existing 30-second silence timeout and five-minute session limit still apply.

## Form recommendations

For AY 2026–27, Sahaay answers a request for a recommendation directly and asks one clarifying question when a missing fact could change it. A statement about holding investments is distinct from a statement about realizing a capital gain. The visitor authorizes a selection separately. The local portal only implements the ITR-1 journey, which must never bias the recommendation.

The prompt contains a year-specific summary. Before supporting another assessment year, recheck the [Income Tax Department filing guide](https://www.incometax.gov.in/iec/foportal/newdownloads/itr/itr-UM), [ITR-1 FAQ](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ), [ITR-2 FAQ](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/itr-2/itr-2-faqs) and [form applicability overview](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1). These are maintenance references. Sahaay should answer the caller directly. The prompt does not perform a live tax-law lookup or guarantee eligibility.

## Recording cues

Use the [guided filing rehearsal](../README.md#rehearse-guided-filing) for a scripted visitor and live agent. When a visitor declines help, Sahaay remembers the recommendation but loses authority to perform that edit. A subsequent spoken checkpoint compares the live selection to the recommendation and asks about a difference. If the visitor confirms the change with control enabled, the agent can change just the dropdown. A second instruction moves forward. The current page and earlier reasoning can then be recalled together.

The script uses a spoken checkpoint. No unsolicited page events or background surveillance are required. The test adds pauses to avoid overlapping speech and does not measure an edited video's duration.

## Silent tool calls

Keep `pre_call_message` equal to one ASCII space on each tool. Testing showed that both a missing field and an empty string can trigger Bolna’s spoken waiting message. The agent prompt requires an empty speech channel for native function invocations, including chained calls. Only the final response may contain user-facing speech. Bolna handles speech synthesis remotely. This app does not intercept or rewrite its audio. The sync script checks the stored settings, and the live tests inspect the replies delivered during the call. The authenticated pre-call webhook is independent of speech and remains enabled.

## Routing and consent

The [official Web Call SDK](https://www.bolna.ai/docs/developer-resources/sdks/web-call) receives a short-lived session via the local backend. A random tab reference is passed as user data. A model argument alone is insufficient for authorisation. Each [pre-call webhook](https://www.bolna.ai/docs/tool-calling/pre-call-webhooks) supplies the independent execution record, a shared secret and the operation arguments. The backend compares agent ID, run ID, tab reference and operation, then consumes the matching record once. No execution transcripts are saved by this app. The provider may retain call details.

A missing notification fails closed. A proof is valid for five seconds and a request can wait up to 1.8 seconds for it. The callback handler never accepts an arbitrary selector or operation. Only the demo's local host and current socket can enable control. The final confirmation has no agent ID.

## Troubleshooting

- If Sahaay can speak but reports a portal connection error, check both URLs on each tool against the current HTTPS origin in `.local/tunnel`. The regular callback and the pre-call webhook must both point to it. A stale Bolna dashboard tab can save old URLs along with its edits. Reload the agent editor before making changes, especially after restarting the demo. If the endpoints have reverted, stop the current stack and run `npm run live` once to publish and verify fresh endpoints. Reload the dashboard editor again after sync.
- If the tool reports CONTROL_REQUIRED, select Allow control in the widget. If PAUSED, resume in guide mode. Reload after a lost connection.
- A browser microphone permission error requires allowing audio on localhost. Try a new call after a failed session. Long pauses and voice recognition can affect tool choice. Wait for the previous reply before giving the next instruction.
- [Examples](examples.json) show the current TaxEase JSON contract. The examples are illustrative, never live credentials.
