// Magpie gateway middleware: sanitize OpenAI Chat Completions requests for api.bypassed.sh
// - Strips unsupported top-level fields (e.g. PopAgent's "store": false)
// - Strips extra keys on messages[].tool_calls[] (e.g. PopAgent's "index", "extra_content")
//   which bypassed.sh rejects with "Invalid tool call history."
// - Cleans empty content arrays and unsupported message / text-part fields

const UNSUPPORTED_TOP_FIELDS = [
  "store",
  "prompt_cache_key",
  "prompt_cache_retention",
  "service_tier",
  "chat_template_kwargs",
];

const UNSUPPORTED_MSG_FIELDS = [
  "refusal",
  "annotations",
  "audio",
  "cache_control",
  "reasoning_details",
];

function isBypassedProvider(body, ctx) {
  const provider =
    typeof ctx?.provider === "string"
      ? ctx.provider
      : ctx?.provider?.id || ctx?.provider?.name || "";
  const host = ctx?.host || ctx?.provider?.host || "";
  const model = ctx?.model || body?.model || "";
  return (
    provider === "bypassed-sh" ||
    host === "api.bypassed.sh" ||
    String(model).startsWith("bypassed-sh/")
  );
}

function sanitizeToolCalls(toolCalls) {
  let changed = false;
  const out = toolCalls.map((tc) => {
    if (!tc || typeof tc !== "object") return tc;
    const keys = Object.keys(tc);
    const fn = tc.function && typeof tc.function === "object" ? tc.function : null;
    const fnKeys = fn ? Object.keys(fn) : [];
    const hasExtraTc = keys.some((k) => k !== "id" && k !== "type" && k !== "function");
    const hasExtraFn = fnKeys.some((k) => k !== "name" && k !== "arguments");
    if (!hasExtraTc && !hasExtraFn) return tc;

    changed = true;
    const clean = {};
    if (tc.id !== undefined) clean.id = tc.id;
    clean.type = tc.type || "function";
    if (fn) {
      clean.function = {
        name: fn.name,
        arguments: typeof fn.arguments === "string" ? fn.arguments : JSON.stringify(fn.arguments ?? {}),
      };
    }
    return clean;
  });
  return { out, changed };
}

export function onProvider(body, ctx) {
  if (!body || typeof body !== "object") return;
  if (!isBypassedProvider(body, ctx)) return;

  let changed = false;

  for (const field of UNSUPPORTED_TOP_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      delete body[field];
      changed = true;
    }
  }

  if (Array.isArray(body.messages)) {
    for (const msg of body.messages) {
      if (!msg || typeof msg !== "object") continue;

      for (const f of UNSUPPORTED_MSG_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(msg, f)) {
          delete msg[f];
          changed = true;
        }
      }

      if (Array.isArray(msg.tool_calls)) {
        const res = sanitizeToolCalls(msg.tool_calls);
        if (res.changed) {
          msg.tool_calls = res.out;
          changed = true;
        }
      }

      if (Array.isArray(msg.content)) {
        if (msg.content.length === 0) {
          msg.content = msg.tool_calls ? null : "";
          changed = true;
        } else {
          for (const part of msg.content) {
            if (part && typeof part === "object" && Object.prototype.hasOwnProperty.call(part, "cache_control")) {
              delete part.cache_control;
              changed = true;
            }
          }
        }
      }
    }
  }

  if (!changed) return;
  return body;
}
