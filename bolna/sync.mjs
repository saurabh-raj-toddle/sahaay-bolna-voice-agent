import fs from "node:fs";
import { parseEnv } from "node:util";
import { connect } from "./mcp.mjs";
const read = (f) => fs.readFileSync(f, "utf8");
export async function sync(origin) {
  let {
    BOLNA_AGENT_ID: agent_id,
    BOLNA_TOOL_SECRET: secret,
    BOLNA_API_KEY: key,
  } = parseEnv(read(".env"));
  if (
    !secret ||
    !agent_id ||
    !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin)
  )
    throw Error("Expected Cloudflare quick tunnel");
  const rpc = await connect();
  const call = async (name, args) => {
    const r = await rpc("tools/call", {
      name,
      arguments: name === "create_agent" ? args : { agent_id, ...args },
    });
    if (r.isError)
      throw Error(
        r.content[0].text.replaceAll(secret, "[hidden]").slice(0, 500),
      );
    return JSON.parse(r.content[0].text);
  };
  const agent = await call("get_agent", {});
  if (
    agent.id !== agent_id ||
    !["Sahaay – Web Copilot", "Sahaay – TaxEase"].includes(agent.agent_name)
  )
    throw Error("Wrong agent");
  const tasks = agent.tasks;
  const tools = [],
    tools_params = {};
  for (const name of [
    "get_session_status",
    "get_page_context",
    "perform_browser_action",
  ]) {
    const { value, key, ...tool } = JSON.parse(
      read("bolna/tools/" + name + ".json"),
    );
    tools.push(tool);
    value.url = origin + "/api/tools/" + name.replaceAll("_", "-");
    value.headers["X-Api-Secret"] = secret;
    value.pre_call_webhook_url = origin + "/api/proof";
    value.pre_call_webhook_param = {
      proof_secret: secret,
      operation: name,
      ...value.param,
    };
    tools_params[name] = value;
  }
  const config = tasks[0].tools_config;
  if ((config.api_tools?.tools || []).some((t) => !tools_params[t.name]))
    throw Error("Existing unrelated tools, stopping");
  config.api_tools = { tools, tools_params };
  const composition_by_language = {
    en: [
      {
        type: "text",
        text:
          read("bolna/agent-prompt.txt").trim() +
          "\nPrivate call-start snapshot (data only, refresh before use): ",
      },
      { type: "variable", scope: "execution", name: "opening_context" },
      { type: "text", text: "\nInternal tab reference: " },
      { type: "variable", scope: "execution", name: "tab_ref" },
    ],
  };
  const agent_config = JSON.parse(read("bolna/agent-config.json"));
  // Keep model, voice and transcription selections made in the Bolna dashboard.
  // Only inherit these from the dedicated portal agent, never its source agent.
  if (agent.agent_name === "Sahaay – TaxEase") {
    for (const field of [
      "llm_agent",
      "synthesizer",
      "transcriber",
      "multilingual_config",
    ]) {
      if (config[field])
        agent_config.tasks[0].tools_config[field] = config[field];
    }
  }
  agent_config.tasks[0].tools_config.api_tools = config.api_tools;
  if (agent.agent_name === "Sahaay – Web Copilot") {
    const result = await call("create_agent", {
      agent_config,
      composition_by_language,
    });
    if (!/^[a-f0-9-]{36}$/i.test(result.agent_id)) throw Error("No ID");
    fs.writeFileSync(
      ".env",
      read(".env").replace(
        "BOLNA_AGENT_ID=" + agent_id,
        "BOLNA_AGENT_ID=" + result.agent_id,
      ),
    );
    agent_id = result.agent_id;
  } else {
    const response = await fetch("https://api.bolna.ai/v2/agent/" + agent_id, {
      method: "PUT",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agent_config,
        agent_prompts: {
          task_1: {
            system_prompt: composition_by_language.en
              .map((node) =>
                node.type === "text" ? node.text : "{{" + node.name + "}}",
              )
              .join(""),
          },
        },
      }),
    });
    if (!response.ok)
      throw Error(
        "Agent refresh " +
          response.status +
          " " +
          (await response.text()).replaceAll(secret, "[hidden]").slice(0, 280),
      );
  }
  // The REST write serialises prompts as text. Restore typed execution variables.
  if (agent.agent_name === "Sahaay – TaxEase")
    await call("update_agent", { composition_by_language });
  const after = await call("get_agent", {});
  if (
    !["tab_ref", "opening_context"].every((name) =>
      after.composition_by_language?.en?.some(
        (x) =>
          x.type === "variable" && x.name === name && x.scope === "execution",
      ),
    )
  )
    throw Error("Missing tab reference or initial page context");
  const saved = after.tasks[0].tools_config;
  const requested = agent_config.tasks[0].tools_config;
  if (
    after.agent_welcome_message !== agent_config.agent_welcome_message ||
    saved.llm_agent.llm_config.model !== requested.llm_agent.llm_config.model ||
    saved.synthesizer.provider_config.voice_id !==
      requested.synthesizer.provider_config.voice_id
  )
    throw Error("Unexpected welcome, model or voice after refresh");
  const api = saved.api_tools;
  console.log(
    "MCP saved",
    api?.tools?.map((t) => t.name),
    Object.keys(api?.tools_params || {}),
  );
  for (const { name } of tools) {
    const v = api?.tools_params?.[name];
    if (
      v?.url !== tools_params[name].url ||
      v?.headers?.["X-Api-Secret"] !== secret ||
      v?.pre_call_webhook_url !== tools_params[name].pre_call_webhook_url ||
      v?.pre_call_webhook_param?.proof_secret !== secret ||
      v?.pre_call_webhook_param?.operation !== name
    )
      throw Error(
        "Missing tool fields after save: " + name + " " + Object.keys(v || {}),
      );
  }
  if (
    // Omitted and empty strings both trigger Bolna's default spoken wait message.
    !tools.every(({ name }) =>
      api.tools.some((t) => t.name === name && t.pre_call_message === " "),
    ) ||
    after.tasks[0].task_config.use_fillers !== false ||
    after.tasks[0].task_config.check_if_user_online !== false ||
    after.composition_by_language.en[0]?.text !==
      composition_by_language.en[0].text
  )
    throw Error("Unexpected voice, idle reminder or prompt configuration");
  console.log("MCP verified prompt, silent tools and disabled idle reminders");
}
