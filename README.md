# magpie-middleware-bypassed-compat

English | [简体中文](./README.zh-CN.md)

A [Magpie](https://github.com/yetone/magpie) in-process gateway middleware (`onProvider`) that sanitizes OpenAI Chat Completions requests targeting `api.bypassed.sh`.

## Why

`api.bypassed.sh` enforces strict schema validation on `/v1/chat/completions` and returns generic HTTP 400 errors without naming the offending field (preventing Magpie's automatic unsupported-field retry from kicking in):

- Clients such as **PopAgent** send `"store": false` on custom OpenAI-compatible endpoints (`http://127.0.0.1:3425/...`), which `api.bypassed.sh` rejects with `Request contains an unsupported field.`
- Multi-turn tool calls from **PopAgent** include `"index"` on `messages[].tool_calls[]` items, which `api.bypassed.sh` rejects with `Invalid tool call history.`

This middleware only touches requests routed to `bypassed-sh` (`api.bypassed.sh`) and leaves all other providers untouched.

## What It Sanitizes

Every rule below has been verified directly against `https://api.bypassed.sh/v1/chat/completions`:

| Scope | Stripped / Normalized | Upstream 400 Error Avoided |
| --- | --- | --- |
| Top-level fields | `store`, `prompt_cache_key`, `prompt_cache_retention`, `service_tier`, `chat_template_kwargs` | `Request contains an unsupported field.` |
| Message fields | `refusal`, `annotations`, `audio`, `cache_control`, `reasoning_details` | `Unsupported message field.` |
| Text content parts | `part.cache_control` | `Unsupported text content field.` |
| Empty content array | `content: []` -> `null` (with `tool_calls`) or `""` | `Only text message content is supported.` |
| `messages[].tool_calls[]` | Keeps only `id`, `type`, `function: { name, arguments }` (strips `index`, `extra_content`, etc.) | `Invalid tool call history.` |

Supported fields (`stream`, `stream_options`, `max_completion_tokens`, `reasoning_effort`, `developer` role, `reasoning_content`, `tool` message `name`, `tools[].function.strict`, non-empty text part arrays) are passed through unchanged.

## Installation

### From GitHub

```bash
magpie plugin add github:BlackHole1/magpie-middleware-bypassed-compat
```

### From a Local Clone

```bash
git clone https://github.com/BlackHole1/magpie-middleware-bypassed-compat.git
magpie plugin add ./magpie-middleware-bypassed-compat
```

Verify it is loaded:

```bash
magpie plugin list
```

You should see `gateway middleware  onProvider` with status `on`.

## Uninstall

```bash
magpie plugin rm github:BlackHole1/magpie-middleware-bypassed-compat
```

## License

[MIT](./LICENSE)
