# magpie-middleware-bypassed-compat

[English](./README.md) | 简体中文

一个 [Magpie](https://github.com/yetone/magpie) 进程内网关中间件（`onProvider`），用于清洗发往 `api.bypassed.sh` 的 OpenAI Chat Completions 请求。

## 背景

`api.bypassed.sh` 对 `/v1/chat/completions` 请求体做了严格的字段白名单校验，且报错时不会返回具体字段名（导致 Magpie 内置的不支持字段自动剥离重试无法生效）：

- **PopAgent** 等客户端在连接自定义 OpenAI 兼容地址（如 `http://127.0.0.1:3425/...`）时默认附带 `"store": false`，会被 `api.bypassed.sh` 拒绝并报 `Request contains an unsupported field.`。
- **PopAgent** 在多轮工具调用历史中会给 `messages[].tool_calls[]` 的每项带上 `"index"` 字段，会被 `api.bypassed.sh` 拒绝并报 `Invalid tool call history.`。

本中间件仅拦截发往 `bypassed-sh`（`api.bypassed.sh`）的请求，不影响其他上游 Provider。

## 清洗规则

以下每一项均已直连 `https://api.bypassed.sh/v1/chat/completions` 实测确认会触发 HTTP 400：

| 位置 | 剔除 / 规范化项 | 规避的上游 400 报错 |
| --- | --- | --- |
| 顶层字段 | `store`、`prompt_cache_key`、`prompt_cache_retention`、`service_tier`、`chat_template_kwargs` | `Request contains an unsupported field.` |
| 消息级字段 | `refusal`、`annotations`、`audio`、`cache_control`、`reasoning_details` | `Unsupported message field.` |
| 文本分片字段 | `part.cache_control` | `Unsupported text content field.` |
| 空内容数组 | `content: []` 规范为 `null`（带 `tool_calls` 时）或 `""` | `Only text message content is supported.` |
| `messages[].tool_calls[]` | 仅保留 `id`、`type`、`function: { name, arguments }`（剔除 `index`、`extra_content` 等） | `Invalid tool call history.` |

`api.bypassed.sh` 已实测支持的字段（如 `stream`、`stream_options`、`max_completion_tokens`、`reasoning_effort`、`developer` 角色、`reasoning_content`、`tool` 消息的 `name`、`tools[].function.strict`、非空文本数组）均原样透传，不做修改。

## 安装

### 通过 GitHub 安装

```bash
magpie plugin add github:BlackHole1/magpie-middleware-bypassed-compat
```

### 通过本地目录安装

```bash
git clone https://github.com/BlackHole1/magpie-middleware-bypassed-compat.git
magpie plugin add ./magpie-middleware-bypassed-compat
```

确认已生效：

```bash
magpie plugin list
```

输出中显示 `gateway middleware  onProvider` 且状态为 `on` 即安装成功。

## 卸载

```bash
magpie plugin rm github:BlackHole1/magpie-middleware-bypassed-compat
```

## 开源协议

[MIT](./LICENSE)
