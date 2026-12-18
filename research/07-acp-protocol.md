# 07 - ACP, the Agent Client Protocol: technical primer

Lane: 07-acp-protocol. Research date: 2026-12-12. All version numbers, commands and
capability lists below come from live fetches on that date. The registry snapshot used
for the command table is `registry.json` version 1.0.0 from
`https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json`.
Nothing in this lane was installed or executed. Commands marked **UNVERIFIED** were not
run, and no source confirmed them beyond a single listing.

---

## 0. The five things that matter for freecode

1. **ACP is the only structured agent interface that exists across vendors.** It is
   JSON-RPC 2.0 over stdio, newline delimited. Around 56 agents and around 220 client
   projects are listed today. Roughly 47 agents are in the curated registry. This is the
   correct primary integration surface for a load balancer, and it removes all TUI
   scraping for those agents.

2. **Quota reporting is arriving, but it is not stable yet.** The `Quotas and Limits`
   RFD moved to Draft on 2026-12-07. It defines `quota/status`, `quota/status_update`,
   and error code `-32003` with `poolId`, `meterId` and `resetsAt`. `codex-acp` already
   implements it (`docs/account-quota.md`). For every other agent, freecode must use
   vendor fallbacks: `_meta["opencode/retry"]` with HTTP `status: 429`, prompt error
   `data.status` plus `retryAfterMs`, and plain error text.

3. **The protocol has two live versions.** v1 is stable and universal. v2 is Preview
   since 2026-11-20 and changes the prompt lifecycle (the `session/prompt` response no
   longer ends the turn), removes `fs/*` and `terminal/*`, removes `session/set_mode`
   and removes `session/load`. Zed tries v2 first and falls back to v1 on error
   `-32022`. A supervisor must implement v1 now, and negotiate down if an agent answers
   with a lower version.

4. **Version churn is severe and constant.** The main repo published 139 releases. 30 of
   them landed in the last 90 days. `schema-v1.38.0` and `schema-v2.0.0-beta.7` both
   shipped on 2026-12-11. The `session/set_model` method was removed on 2026-06-01 after
   never stabilizing. Model selection now happens only through
   `session/set_config_option`. A supervisor must read capabilities at runtime, and must
   never assume a fixed method set.

5. **Failure signal quality is uneven, and that is the main engineering risk.** Some
   agents report provider errors as a normal `end_turn`. `codex-acp` turns
   "model at capacity" into an assistant text chunk and `stopReason: "end_turn"` for
   every client that is not JetBrains AIR (acpx issue 850). Cancellation can be dropped
   (codex-acp issue 641). A load balancer that trusts `stopReason` alone will mark
   exhausted quota as success. Correct classification needs stop reason, JSON-RPC code,
   error `data`, vendor `_meta`, stderr and output text.

---

## 1. What ACP is, and what it is not

ACP standardizes the link between a **Client** (editor, terminal UI, orchestrator) and
an **Agent** (a coding agent process). The Client owns the workspace, the user, the
permissions and the UI. The Agent owns the model, the tools, the prompt and the loop.

It is modeled on LSP. The comparison the project uses: one agent implementation reaches
every client, and one client implementation reaches every agent.

What ACP is not:

- It is not a model API. You cannot send tokens to a model through ACP.
- It is not a standard provider switch. A client cannot point an agent at a different
  base URL through stable ACP. Only the Draft `providers/*` RFD and vendor env vars do
  that.
- It is not a process supervisor. There is no health check, no heartbeat and no exit
  code convention. You get EOF and stderr.
- It is not a sandbox. The protocol says the workspace root set confines shell commands
  only when a sandbox enforces it.

Official pages:

- Introduction: https://agentclientprotocol.com/get-started/introduction
- Architecture: https://agentclientprotocol.com/get-started/architecture
- Related protocols (MCP, A2A, LSP): https://agentclientprotocol.com/get-started/related-protocols
- v1 overview: https://agentclientprotocol.com/protocol/v1/overview
- v2 overview: https://agentclientprotocol.com/protocol/v2/overview
- Schema: https://agentclientprotocol.com/protocol/v1/schema
- Machine index: https://agentclientprotocol.com/llms.txt

Repo: https://github.com/agentclientprotocol/agent-client-protocol (4867 stars,
moved from `zed-industries/agent-client-protocol`, last push 2026-12-11). The old URL
redirects. Use the new org in any dependency or doc link.

---

## 2. Transport and framing

Spec: https://agentclientprotocol.com/protocol/v1/transports

The only stable transport is **stdio**:

- The Client launches the Agent as a subprocess.
- The Agent reads JSON-RPC from stdin, and writes JSON-RPC to stdout.
- Messages are delimited by a single newline `\n`, and **must not** contain embedded
  newlines.
- The Agent **may** write UTF-8 logs to stderr. The Client may capture, forward or
  ignore them.
- The Agent **must not** write anything else to stdout.
- The Client **must not** write anything else to stdin.

Consequences that bite in practice:

- `JSON.stringify` in JavaScript never emits a raw newline inside a string, so
  `JSON.stringify(msg) + "\n"` is correct framing. Do not use `console.log` for
  anything else in the same process.
- Split incoming data on `\n` only, keep the remainder in a buffer, and decode UTF-8
  with a streaming decoder. A multi-byte character can split across chunks.
- A single line can be large. A tool result or a replayed session can exceed 1 MB.
  `acpx` defaults its cap to 64 MiB (`DEFAULT_MAX_ACP_MESSAGE_BYTES` in
  `src/acp/ndjson-stream.ts`). The Rust SDK had an open bug for unbounded line
  buffering (issue 340 and 342).
- Agents do print junk on stdout. `acpx` keeps a per-agent allowlist of benign stdout
  lines. Qoder prints `Received interrupt signal. Cleaning up resources...` and
  `Cleanup completed. Exiting...`. A supervisor must skip unparsable lines, not crash.
- stdin close is the shutdown signal. `opencode acp` exits when the client closes
  stdin. `acpx` keeps two grace values after stdin end before it escalates: 100 ms by
  default, and 750 ms for Qoder (`resolveAgentCloseAfterStdinEndMs`).

A remote transport is specified in a Draft RFD: Streamable HTTP with long-lived SSE
streams plus a WebSocket upgrade on the same `/acp` endpoint, HTTP/2 required, cookies
supported, `Acp-Connection-Id` and `Acp-Session-Id` headers. Not shipped. Ignore it for
a local CLI.

Minimal raw client, no SDK, about 40 lines. This is the shape freecode needs for a
probe and for a zero-dependency fallback:

```ts
import { spawn } from "node:child_process";

const proc = spawn("gemini", ["--acp"], { stdio: ["pipe", "pipe", "pipe"] });

let buf = "";
let nextId = 1;
const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void; timer: NodeJS.Timeout }>();

const onNotification = (msg: any) => {
  if (msg.method === "session/update") {
    const u = msg.params.update;
    if (u.sessionUpdate === "agent_message_chunk" && u.content?.type === "text") {
      process.stdout.write(u.content.text);
    }
  }
};

proc.stdout.setEncoding("utf8");
proc.stdout.on("data", (chunk: string) => {
  buf += chunk;
  for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg: any;
    try { msg = JSON.parse(line); } catch { continue; }   // skip agent noise
    if (msg.id !== undefined && pending.has(msg.id)) {
      const p = pending.get(msg.id)!;
      pending.delete(msg.id);
      clearTimeout(p.timer);
      msg.error ? p.reject(msg.error) : p.resolve(msg.result ?? {});
    } else if (msg.method) {
      onNotification(msg);
    }
  }
});

proc.stderr.setEncoding("utf8");
proc.stderr.on("data", (s: string) => process.stderr.write(s));

function request(method: string, params: unknown, timeoutMs = 30_000): Promise<any> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
```

Note: the protocol allows the Agent to send requests to the Client too (permissions,
fs, terminal). A real client must accept inbound messages with an `id` and answer them.
The snippet above drops them, which is fine for a probe only.

---

## 3. Lifecycle, v1, in order

### 3.1 initialize

Spec: https://agentclientprotocol.com/protocol/v1/initialization

The Client must call `initialize` before anything else. Agents should reject other
requests with `-32600` before initialization.

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "method": "initialize",
  "params": {
    "protocolVersion": 1,
    "clientCapabilities": {
      "auth": { "terminal": true },
      "fs": { "readTextFile": true, "writeTextFile": true },
      "terminal": true
    },
    "clientInfo": { "name": "freecode", "title": "freecode", "version": "0.1.0" }
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": 1,
    "agentCapabilities": {
      "loadSession": true,
      "promptCapabilities": { "image": true, "embeddedContext": true },
      "mcpCapabilities": { "http": true, "sse": false },
      "sessionCapabilities": { "resume": {}, "close": {}, "list": {}, "delete": {} }
    },
    "agentInfo": { "name": "gemini-cli", "title": "Gemini CLI", "version": "0.73.0" },
    "authMethods": []
  }
}
```

Rules that matter:

- `protocolVersion` is one integer, a major version. It changes only for breaking
  changes. The Client sends the highest version it supports. If the Agent supports that
  version it must echo it. If not, it must return the highest version it supports. If
  the Client cannot speak that version, it should close the connection and tell the
  user. v2 adds error `-32022` with `requested` and `supported` data.
- Any capability that is absent means **unsupported**. Feature detection is always
  `if (capabilities.x)`, never a version check.
- New capabilities are not breaking changes. That is why the protocol can add
  `compaction`, `notices`, `subagents`, `plan`, `elicitation` without a major bump.

Client capabilities (v1):

| Key | Meaning |
| - | - |
| `fs.readTextFile`, `fs.writeTextFile` | `fs/*` methods are available |
| `terminal` | All `terminal/*` methods are available |
| `auth.terminal` | Client can run an interactive login terminal |
| `elicitation.form`, `elicitation.url` | Supported elicitation modes |
| `plan` | Client handles `plan_update` and `plan_removed` |
| `session.configOptions.boolean` | Client handles `boolean` config options |
| `session.compaction` | Client handles compaction updates and replay |
| `session.notices` | Client renders live `notice` updates |
| `subagents` | Client handles child sessions and inter-session messages |

Agent capabilities (v1):

| Key | Meaning |
| - | - |
| `loadSession` | `session/load` is available (top level, not under `sessionCapabilities`) |
| `promptCapabilities.image` / `.audio` / `.embeddedContext` | Prompt content types |
| `mcpCapabilities.http` / `.sse` | MCP transports the Agent can dial |
| `sessionCapabilities.list` / `.delete` / `.title` / `.resume` / `.close` | Optional session methods |
| `sessionCapabilities.additionalDirectories` | Extra workspace roots |
| `sessionCapabilities.systemPrompt` | Client can send system instructions |
| `auth.logout`, `auth.status` | `logout` and `auth/status` exist |
| `quota` (Draft) | `quota/status` exists |

Note the asymmetry: `session/load` is still governed by a top-level boolean, while every
newer session method lives under `sessionCapabilities`. The spec calls this out and says
it will be unified later. Write a helper that reads both, because agents differ.

`agentInfo` and `clientInfo` are optional in v1 and required in v2. Many agents omit
`agentInfo`. Do not key routing on it.

### 3.2 authenticate

Spec: https://agentclientprotocol.com/protocol/v1/authentication

`authMethods` is a list. Each entry has `id`, `name`, optional `description`, and an
optional `type`.

- `type` absent or `"agent"`: the Client sends `authenticate` with `{ methodId }`. The
  Agent runs its own flow (browser, device code, keychain read).
- `type: "terminal"`: the Client must not send `authenticate`. It must launch the agent
  binary again with the method's `args` and `env` in an interactive terminal, wait for
  exit 0, then reconnect and `initialize` again. This requires
  `clientCapabilities.auth.terminal: true`.

`session/new` can fail with error `-32000` (Authentication required) before login.
`auth/status` and `auth/status_update` are optional and stabilized 2026-12-07.

Two real examples of the mess:

- OpenCode offers exactly one method, `opencode-login`. The `authenticate` call does not
  collect credentials. It only signals intent. If a prompt fails for auth, OpenCode
  returns ACP error `auth_required`. If the client advertises `auth.terminal`, the same
  method becomes `type: "terminal"` with `args: ["--login"]`, so the client runs
  `opencode acp --login`. OpenCode also supports a `_meta["terminal-auth"]` key with the
  exact command. Source: https://opencode.ai/docs/cli/acp/
- Grok Build checks `authMethods` ids `xai.api_key` and `cached_token`, and calls
  `authenticate` with `_meta: { headless: true }`. Source:
  https://docs.grok.com/build/cli/headless-scripting

For a headless load balancer the practical rule is: **set the credential in the child
environment before spawn, and treat `authenticate` as optional**. API-key env vars
(`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`,
`KIRO_API_KEY`) skip interactive flows entirely. That is also how you keep several
accounts isolated: one child process per account, one env each.

### 3.3 session/new

Spec: https://agentclientprotocol.com/protocol/v1/session-setup

```json
{
  "jsonrpc": "2.0", "id": 1, "method": "session/new",
  "params": {
    "cwd": "/home/user/project",
    "mcpServers": [],
    "additionalDirectories": []
  }
}
```

Response includes at least `sessionId`. It may also include `modes`, `configOptions`,
and (in Preview) initial state.

Rules:

- `cwd` must be absolute, and it is the primary root regardless of where the process was
  spawned. Always pass `cwd` per session. Never rely on the process cwd.
- `additionalDirectories` is a v1 stable capability, gated by
  `sessionCapabilities.additionalDirectories`.
- `systemPrompt` is stable (2026-11-06), gated by `sessionCapabilities.systemPrompt`.
  Modes are `append` and `override`. Only `text` blocks are allowed.
- One process can serve many sessions. OpenCode states this explicitly and keeps a
  private server per `opencode acp` process.
- v2 makes `mcpServers` optional and removes `modes` from the response.

### 3.4 session/load, session/resume, session/close, session/list, session/delete

- `session/load` requires `loadSession: true`. It must replay the full conversation as
  `session/update` notifications, then answer the request. Replay of compaction updates
  requires the client capability. Live-only notices must not be replayed.
- `session/resume` requires `sessionCapabilities.resume`. It must **not** replay
  history. v2 merges both: `session/resume` plus `replayFrom: { type: "start" }`, and
  `replay_complete` marks the end. `session/load` is gone in v2.
- `session/close` requires `sessionCapabilities.close`. It cancels ongoing work and frees
  the resources of the active session. Whether stored history survives is up to the
  Agent (OpenCode keeps it). It is idempotent, and `-32002` counts as success.
- `session/list` requires `sessionCapabilities.list`. It pages with a `cursor`.
- `session/delete` requires `sessionCapabilities.delete`. It is destructive.

For a CLI that runs one task and exits, `session/new` then `session/close` is enough.
Use `session/resume` only when the Agent proves it works, because replay and resume
semantics differ a lot between agents.

### 3.5 session/prompt and the turn

Spec: https://agentclientprotocol.com/protocol/v1/prompt-turn

```json
{
  "jsonrpc": "2.0", "id": 2, "method": "session/prompt",
  "params": {
    "sessionId": "sess_abc",
    "prompt": [{ "type": "text", "text": "Fix the failing test" }]
  }
}
```

The Agent streams `session/update` notifications. The `session/prompt` response arrives
only when the turn ends, with a `stopReason`.

`SessionUpdate` variants in v1 (complete list from the schema):

| `sessionUpdate` | Purpose |
| - | - |
| `user_message_chunk` | Streamed user message, mostly during replay |
| `agent_message_chunk` | Assistant text, with optional `messageId` |
| `agent_thought_chunk` | Reasoning text |
| `tool_call` | New tool call: `toolCallId`, `title`, optional `name`, `kind`, `status` |
| `tool_call_update` | Status, content, locations, raw I/O |
| `plan` | Legacy plan array |
| `plan_update`, `plan_removed` | Identified plans, client `plan` capability |
| `available_commands_update` | Slash commands the agent supports |
| `current_mode_update` | Mode changed |
| `config_option_update` | Full new config option list |
| `session_info_update` | Title and metadata changes |
| `usage_update` | `used`, `size`, optional `cost` |
| `notice` | Live user-facing notice, client capability |
| `compaction_update`, `compaction_summary_chunk` | Context compaction, client capability |
| `subagent_update`, `session_message`, `session_message_chunk` | Child sessions |

Tool call `kind` values: `read`, `edit`, `delete`, `move`, `search`, `execute`, `think`,
`fetch`, `switch_mode`, `other`. `status`: `pending`, `in_progress`, `completed`,
`failed`. v2 adds `cancelled` and `paused`.

Tool call content can be `content` (a content block), `diff` (path, oldText, newText),
or `terminal`. Diffs are the reason ACP is better than a text stream: a client can show
a review UI and apply or revert hunks.

`usage_update` is the only standard streaming context and cost signal in v1. `used` and
`size` are required. `cost.amount` and `cost.currency` are optional. Currency can be
`"USD"` or `"credits"`. Some agents also return a draft `usage` object on the prompt
response, but its meaning is inconsistent (see section 10.4).

### 3.6 session/request_permission

Spec: https://agentclientprotocol.com/protocol/v1/tool-calls#requesting-permission

The Agent asks the Client, and the Client answers with an outcome.

```json
{
  "jsonrpc": "2.0", "id": 5, "method": "session/request_permission",
  "params": {
    "sessionId": "sess_abc",
    "toolCall": { "toolCallId": "call_001", "title": "Run tests", "kind": "execute" },
    "options": [
      { "optionId": "allow-once", "name": "Allow once", "kind": "allow_once" },
      { "optionId": "reject-once", "name": "Reject", "kind": "reject_once" }
    ]
  }
}
```

Response:

```json
{ "jsonrpc": "2.0", "id": 5, "result": { "outcome": { "outcome": "selected", "optionId": "allow-once" } } }
```

Or `{ "outcome": { "outcome": "cancelled" } }`.

Rules:

- `optionId` is agent-chosen and opaque. `kind` is the only portable meaning:
  `allow_once`, `allow_always`, `reject_once`, `reject_always`.
- On `session/cancel`, the Client **must** answer every pending permission request with
  `cancelled`.
- The Agent owns remembered decisions. `allow_always` is a hint, and the Agent decides
  the scope.
- Clients should not auto-approve based on `title` or `name` alone, because those are
  agent-authored strings.

This is the one place where a headless supervisor has real design freedom. A policy
engine that approves by `kind` plus tool `name` plus path prefix is safe enough. A
policy that approves everything is how people get surprised file writes.

### 3.7 fs/read_text_file and fs/write_text_file

Spec: https://agentclientprotocol.com/protocol/v1/file-system

- `fs/read_text_file` takes `sessionId`, absolute `path`, optional `line` (1-based) and
  `limit`. Returns `{ content }`.
- `fs/write_text_file` takes `sessionId`, absolute `path`, `content`. The Client must
  create the file if it does not exist.
- The Agent **must** check `clientCapabilities.fs.*` before calling.
- The Client should answer `-32002` for a missing file.
- Both methods carry `sessionId` specifically so the client can confine the path to the
  session root set.

Purpose: the Agent can read unsaved editor buffers, and the Client can track edits. If
you do not implement them, the Agent writes files itself, which is fine for a CLI
supervisor but loses unsaved-state fidelity and diff tracking.

v2 removes both methods. The replacement is client-provided MCP tools, including
MCP-over-ACP.

### 3.8 terminal/create and friends

Spec: https://agentclientprotocol.com/protocol/v1/terminals

Methods: `terminal/create`, `terminal/output`, `terminal/wait_for_exit`,
`terminal/kill`, `terminal/release`. Gated by `clientCapabilities.terminal: true`.

`terminal/create` takes `command`, `args`, `env`, `cwd`, and `outputByteLimit`. It
returns a `terminalId`. Output is polled with `terminal/output`, which returns output
plus optional exit status and a `truncated` flag.

Use case: the Agent wants the Client to run the command so the user sees it in the
editor's terminal and so the sandbox is the client's. A headless CLI can either
implement it with a local pty, or not advertise it and let the Agent run commands
itself.

v2 removes all of these and replaces them with display-only `terminal_update` and
`terminal_output_chunk` notifications, plus `terminal/cancel`.

### 3.9 session/set_mode and session config options

Specs: https://agentclientprotocol.com/protocol/v1/session-modes and
https://agentclientprotocol.com/protocol/v1/session-config-options

`session/set_mode` takes `{ sessionId, modeId }`. Modes are named like `ask`, `code`,
`architect`. The Agent must have advertised them in `modes.availableModes`.

The spec now says modes will be removed, and Session Config Options supersede them.
During the transition, agents that provide a mode-like option should send both, and
clients that support config options should ignore `modes`.

Config options are the real control surface:

```json
{
  "sessionId": "sess_abc",
  "configOptions": [
    { "id": "model", "name": "Model", "category": "model", "type": "select",
      "currentValue": "anthropic/claude-sonnet-5-5",
      "options": [ { "value": "anthropic/claude-sonnet-5-5", "name": "Anthropic / Claude Sonnet 5.5" } ] },
    { "id": "effort", "name": "Reasoning", "category": "thought_level", "type": "select",
      "currentValue": "default", "options": [] },
    { "id": "mode", "name": "Mode", "category": "mode", "type": "select",
      "currentValue": "build", "options": [] }
  ]
}
```

To change one:

```json
{ "jsonrpc": "2.0", "id": 3, "method": "session/set_config_option",
  "params": { "sessionId": "sess_abc", "configId": "model", "value": "openai/gpt-5" } }
```

The Agent must answer with the **complete** new option list, because changing a model
can change the available reasoning levels.

Categories are UX hints only: `mode`, `model`, `model_config`, `speed`,
`thought_level`. Clients must work when a category is missing or unknown. That means
**there is no standard config option id**. `model` is a convention, not a guarantee.

History you must know:

- `session/set_model` and the session model fields were removed on 2026-06-01 as a
  never-stabilized API. Kiro CLI v2 still speaks `session/set_model`; Kiro CLI v3 uses
  `session/set_config_option`. Gemini CLI still advertises `unstable_setSessionModel`.
- `session/options` (Preview, RFD moved 2026-12-07) lets a client ask what config
  options a new session **would** have, and then pass chosen values on `session/new`.
  That removes a round trip and matters for a model router.

Practical guidance for freecode: read `configOptions`, find the entry with
`category === "model"` if present, else `id === "model"`, else the first `select`. Treat
the value as an opaque string. Record `(agent, version, configId, value)` triples in a
table, because they are not portable.

### 3.10 session/cancel and $/cancel_request

Specs: https://agentclientprotocol.com/protocol/v1/prompt-turn#cancellation and
https://agentclientprotocol.com/protocol/v1/cancellation

- `session/cancel` is a notification with `{ sessionId }`. No response.
- The Agent should stop model calls and tool calls as soon as possible.
- The Agent **must** answer the original `session/prompt` with `stopReason: "cancelled"`.
  It must catch library abort exceptions and convert them, because clients show unknown
  errors to users.
- The Client should mark unfinished tool calls as cancelled immediately, and must
  answer pending permission requests with `cancelled`.
- `$/cancel_request` (stable 2026-06-29) cancels one JSON-RPC request by id, in either
  direction. `-32800` is the "request cancelled" error code.

Cancellation is not reliable in every implementation. See section 12.

### 3.11 Stop reasons

Exactly five values in v1:

| `stopReason` | Meaning |
| - | - |
| `end_turn` | The model finished without more tool calls |
| `max_tokens` | Token limit reached |
| `max_turn_requests` | Model request limit for one turn reached |
| `refusal` | The agent refused to continue |
| `cancelled` | The client cancelled |

v2 adds an idle `state_update` with `stopReason` including `error`. That is the single
most important v2 change for supervision: failures get a typed place to live.

### 3.12 Errors

Spec: https://agentclientprotocol.com/protocol/v1/error

| Code | Meaning |
| - | - |
| `-32700` | Parse error |
| `-32600` | Invalid request, or a request before `initialize` |
| `-32601` | Method not found, or a capability-gated method that was not advertised |
| `-32602` | Invalid params |
| `-32603` | Internal error |
| `-32800` | Request cancelled |
| `-32000` | Authentication required |
| `-32002` | Resource not found, often a session or file. `data.sessionId` names it |
| `-32003` | Quota exceeded (Draft RFD, implemented by codex-acp) |
| `-32022` | Unsupported protocol version (v2) |

Also important: `error.data` is where the useful detail lives. OpenCode puts
`errorName`, `status` and `retryAfterMs` there for provider failures. codex-acp puts
`codexErrorInfo` there. Kiro returns `data.directory` for a `cwd` mismatch.

### 3.13 MCP passthrough

Spec: https://agentclientprotocol.com/protocol/v1/session-setup#mcp-servers

The Client passes MCP servers on `session/new`, `session/load` and `session/resume`:

```json
{ "name": "filesystem", "command": "/abs/path/server", "args": ["--stdio"],
  "env": [{ "name": "API_KEY", "value": "..." }] }
```

- All agents **must** support stdio MCP. HTTP MCP needs `mcpCapabilities.http`. SSE is
  deprecated by MCP but still negotiable.
- `command` should be an absolute path. v2 requires it.
- `env` and `headers` are credentials. Agents must not log, echo, persist or replay
  them.
- OpenCode notes that client-supplied servers are attached to the session directory for
  the life of the process, and that same-name servers override configured ones.

MCP-over-ACP (Draft RFD, author nikomatsakis) is the cleaner future. Declare
`{ "type": "acp", "name": "project-tools", "serverId": "project-tools:7a72" }`, then
carry MCP requests as `mcp/message` on the existing ACP connection. No second process
and no HTTP listener. It targets MCP 2026-07-28 only, has no MCP handshake and no
session. `claude-agent-acp` and `codex-acp` both implement it today, and it is the
mechanism that lets a client hand tools to an agent without shipping a sidecar binary.

For freecode this is optional. It matters if you want to inject a tool such as a quota
reporter or a file-lock guard into every agent.

### 3.14 Extensibility

Spec: https://agentclientprotocol.com/protocol/v1/extensibility

Three mechanisms:

1. `_meta` objects on any message. Keys are namespaced by convention:
   `opencode/retry`, `opencode/child-session`, `jetbrains.air`, `kiro`, `gemini-cli`,
   `claudeCode`.
2. Custom methods prefixed with `_`, for example `_kiro.dev/commands/execute` or
   `_session/rewind`.
3. Custom capabilities advertised during `initialize`, again under `_meta`.

This is where the ecosystem actually innovates now. Section 11 lists the vendor keys a
supervisor should read.

---

## 4. ACP v2, Preview

Announcement: https://agentclientprotocol.com/announcements/acp-v2-preview (2026-11-20,
moved from Draft, 17 alpha schema releases). Migration guide:
https://agentclientprotocol.com/protocol/v2/migration

Five headline changes:

1. **The prompt response no longer ends the turn.** It acknowledges insertion and
   returns the `messageId` of the user message. Progress and completion arrive as
   `state_update` notifications (`running`, `idle`, `requires_action`, `unknown`), and
   the stop reason moved there, including failures after insertion. If the Agent cannot
   insert, it returns a JSON-RPC error.
2. **Updates are upserts.** Omitted field means unchanged, `null` means cleared, a value
   means replaced, chunks append. Messages get whole-message variants
   (`user_message`, `agent_message`, `agent_thought`). `tool_call` is gone, and the
   first `tool_call_update` creates the tool call.
3. **Client fs, terminal and modes are gone.** Use client-provided MCP when the Agent
   needs client tools. Terminal output becomes display-only (`terminal_update`,
   `terminal_output_chunk`, `terminal/cancel`).
4. **Capabilities were reorganized.** One `capabilities` plus required `info` on both
   sides, session groups nested under `session`, object support markers instead of
   booleans. `authenticate` and `logout` become `auth/login` and `auth/logout`.
   `session/list`, `session/resume` and `session/close` become baseline.
5. **Everything is extensible.** Unknown enum values and unknown union variants are
   preserved. `_`-prefixed values belong to implementations.

Plus: no JSON-RPC batches, request ids may not be `null`, retry classes per method, and
`idempotencyKey` on `session/prompt`. Background work gets a `background` list of
terminals, tool calls and subagents, and a tool call or terminal can advertise
`capabilities.cancel` for `tool_call/cancel` and `terminal/cancel`.

Version negotiation in v2 is stricter: an Agent picks the highest version at or below
the requested one, or rejects with `-32022` plus `requested` and `supported`.

Adoption today:

- Zed: tries v2 first behind a beta flag (`AcpBetaFeatureFlag`), falls back to v1 on
  `UnsupportedVersion` or an invalid initialize response. Source:
  `crates/agent_servers/src/acp.rs` in `zed-industries/zed`.
- Claude Agent and Codex adapters: serve both. `claude-agent-acp` has
  `CLAUDE_AGENT_ACP_PROTOCOL=v1|v2|auto`.
- JetBrains: v2 work is announced, and the AIR extensions are the vendor layer on top.
- Everything else: assume v1.

Recommendation for freecode: implement v1 first and fully. Add a v2 code path behind a
flag. Never send `protocolVersion: 2` by default in the first release, because a v1-only
agent will either answer 1 (fine) or fail initialization (not fine). The safe pattern is
the Zed one: request 1, and optionally retry with 2 only for agents you have tested.

---

## 5. Version churn, with dates

Schema and crate releases from the main repo (`agentclientprotocol/agent-client-protocol`):

- 139 releases total. 30 in the last 90 days.
- `schema-v1.38.0` and `schema-v2.0.0-beta.7` on 2026-12-11.
- The types-only crate `agent-client-protocol-schema` is 1.25.0 (2026-12-11). Do not
  confuse it with the SDK crate `agent-client-protocol`, which lives in `rust-sdk` and is
  5.9.0.
- SDK 1.0 for Rust and TypeScript: 2026-06-25. TypeScript is now 2.15.0, Rust 5.9.0.
  Both moved past 1.0 within six months.

Protocol events that changed integration code:

| Date | Event |
| - | - |
| 2025-10-31 | Session config options RFD starts |
| 2025-11-20 | `$/cancelRequest` and `session/fork` RFDs start |
| 2026-01-01 | Agent registry RFD starts |
| 2026-02-04 | Session config options stabilized |
| 2026-03-09 | ACP Registry RFD completed |
| 2026-04-22 | `session/resume` and `session/close` stabilized |
| 2026-05-22 | `logout` stabilized |
| 2026-06-01 | **`session/set_model` removed**, model selection moves to config options |
| 2026-06-05 | `messageId`, `usage_update`, `session/delete` stabilized |
| 2026-06-29 | `$/cancel_request` stabilized |
| 2026-07-24 | Elicitation stabilized |
| 2026-08-20 | Terminal authentication stabilized |
| 2026-09-17 | Tool call `name` stabilized |
| 2026-10-06 | Session compaction stabilized |
| 2026-10-09 | Session notices stabilized |
| 2026-11-06 | Client-provided system prompt stabilized |
| 2026-11-20 | **ACP v2 Preview**; subagents and plan operations stabilized |
| 2026-12-07 | **Quotas and Limits RFD moves to Draft**; `auth/status` stabilized; session options Preview |
| 2026-12-09 | Client-set session titles stabilized |
| 2026-12-11 | Session rewind RFD to Draft |

Removed proposals worth knowing, because stale blog posts mention them: Next Edit
Suggestions (removed 2026-09-30), Agent Telemetry Export (removed 2026-07-02), Delete in
Diff (removed 2026-10-29).

Full log: https://agentclientprotocol.com/rfds/updates

---

## 6. SDKs

All four official SDKs implement both sides. Their APIs changed at 1.0, so most examples
on the internet are stale. The code below matches the current default entrypoints.

### 6.1 TypeScript: `@agentclientprotocol/sdk` 2.15.0

- npm: https://www.npmjs.com/package/@agentclientprotocol/sdk
- repo: https://github.com/agentclientprotocol/typescript-sdk (278 stars)
- docs: https://agentclientprotocol.github.io/typescript-sdk
- entrypoints: default is stable v1, `/unstable` adds unstable v1 features,
  `/experimental/v2` is the v2 preview, `/experimental/v2/unstable` adds draft v2.

Install: `npm install @agentclientprotocol/sdk`

Client that spawns an agent, adapted from `src/examples/client.ts` in the repo. This is
the canonical shape for 2.x:

```ts
import { spawn } from "node:child_process";
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk";

const agent = spawn("codex-acp", [], { stdio: ["pipe", "pipe", "inherit"] });

const input = Writable.toWeb(agent.stdin!);
const output = Readable.toWeb(agent.stdout!) as ReadableStream<Uint8Array>;
const stream = acp.ndJsonStream(input, output);

const result = await acp
  .client({ name: "freecode" })
  .onRequest(acp.methods.client.session.requestPermission, async (ctx) => {
    // Auto-approve by kind, and only read-only work. This is a policy decision.
    const allow = ctx.params.options.find((o) => o.kind === "allow_once");
    return allow
      ? { outcome: { outcome: "selected", optionId: allow.optionId } }
      : { outcome: { outcome: "cancelled" } };
  })
  .onNotification(acp.methods.client.session.update, async (ctx) => {
    const u = ctx.params.update;
    if (u.sessionUpdate === "agent_message_chunk" && u.content.type === "text") {
      process.stdout.write(u.content.text);
    }
  })
  .connectWith(stream, async (ctx) => {
    const init = await ctx.request(acp.methods.agent.initialize, {
      protocolVersion: acp.PROTOCOL_VERSION,
      clientCapabilities: { fs: { readTextFile: true, writeTextFile: true } },
    });
    if (init.protocolVersion !== acp.PROTOCOL_VERSION) {
      throw new Error(`agent chose protocol v${init.protocolVersion}`);
    }

    return ctx.buildSession(process.cwd()).withSession(async (session) => {
      session.prompt("Fix the failing test");   // returns immediately, updates follow
      for (;;) {
        const next = await session.nextUpdate();
        if (next.kind === "stop") return next.response;
      }
    });
  });

agent.kill();
```

Key facts about this API, all checked against the repo:

- `acp.ndJsonStream(input, output)` does the framing.
- `acp.client({ name })` returns a builder with `.onRequest()`, `.onNotification()`,
  `.connectWith(stream, cb)`.
- Method constants live at `acp.methods.agent.session.new`, `.prompt`, `.cancel`,
  `acp.methods.client.fs.readTextFile`, and so on.
- `ctx.buildSession(cwd)` hides the `new`/`load` choice. `session.nextUpdate()` yields
  update notifications until `{ kind: "stop", response }`.
- The SDK ships `src/core/line-buffer.ts` and `src/core/stream-limits.ts`, so it caps
  line size. This matters: unbounded buffering is a real bug in the wild.

### 6.2 Rust: `agent-client-protocol` 5.9.0

- crate: https://crates.io/crates/agent-client-protocol
- repo: https://github.com/agentclientprotocol/rust-sdk (262 stars)
- features: `stdio` for an agent, `process` for a client that spawns a process

```toml
agent-client-protocol = { version = "5.9", features = ["process"] }
```

Condensed from `src/agent-client-protocol/examples/yolo_one_shot_client.rs`:

```rust
use agent_client_protocol::schema::ProtocolVersion;
use agent_client_protocol::v1::schema::{
    ContentBlock, InitializeRequest, NewSessionRequest, PromptRequest, TextContent,
};
use agent_client_protocol::{AcpAgent, Agent, Client};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let agent = AcpAgent::from_str("codex-acp")?;

    Client
        .v1()
        .on_receive_notification(
            async move |n: agent_client_protocol::v1::schema::SessionNotification, _cx| {
                println!("{:?}", n.update);
                Ok(())
            },
            agent_client_protocol::on_receive_notification!(),
        )
        .on_receive_request(
            async move |req: agent_client_protocol::v1::schema::RequestPermissionRequest,
                        responder, _connection| {
                // Approve by kind, never by position. Prefer allow_once.
                let id = req.options.iter()
                    .find(|o| o.kind == agent_client_protocol::v1::schema::PermissionOptionKind::AllowOnce)
                    .map(|o| o.option_id.clone());
                responder.respond(match id {
                    Some(id) => agent_client_protocol::v1::schema::RequestPermissionResponse::new(
                        agent_client_protocol::v1::schema::RequestPermissionOutcome::Selected(
                            agent_client_protocol::v1::schema::SelectedPermissionOutcome::new(id))),
                    None => agent_client_protocol::v1::schema::RequestPermissionResponse::new(
                        agent_client_protocol::v1::schema::RequestPermissionOutcome::Cancelled),
                })
            },
            agent_client_protocol::on_receive_request!(),
        )
        .connect_with(agent, |connection| async move {
            connection.send_request(InitializeRequest::new(ProtocolVersion::V1)).block_task().await?;
            let s = connection.send_request(NewSessionRequest::new(std::env::current_dir()?)).block_task().await?;
            let r = connection.send_request(PromptRequest::new(
                s.session_id, vec![ContentBlock::Text(TextContent::new("hello"))])).block_task().await?;
            println!("{:?}", r.stop_reason);
            Ok(())
        })
        .await
}
```

Notes:

- `Client.v1()` and `Agent.v1()` return component builders. This is the SACP-based design
  that replaced the old monolithic connection.
- `.block_task()` runs a request to completion inside the handler task.
- `AcpAgent::from_str("cmd args")` is the process transport.
- Zed uses this crate for all external agents.

### 6.3 Python: `agent-client-protocol` 1.1.0

- PyPI: https://pypi.org/project/agent-client-protocol/ (1.1.0 stable, 1.2.0rc1 exists)
- repo: https://github.com/agentclientprotocol/python-sdk (358 stars)
- docs: https://agentclientprotocol.github.io/python-sdk
- extras: `[http]` for Streamable HTTP and WebSocket

From the README:

```python
import asyncio, sys
from acp import PROTOCOL_VERSION, Client, spawn_agent_process
from acp.schema import TextContentBlock

class SimpleClient(Client):
    async def session_update(self, session_id, update, **kwargs):
        print(session_id, update)

async def main():
    async with spawn_agent_process(SimpleClient(), "gemini", "--acp") as (conn, _proc):
        await conn.initialize(protocol_version=PROTOCOL_VERSION)
        session = await conn.new_session(cwd=".", mcp_servers=[])
        await conn.prompt(session_id=session.session_id,
                          prompt=[TextContentBlock(text="Hello ACP")])

asyncio.run(main())
```

`spawn_agent_process` handles the subprocess, the framing, the reader task and cleanup.
The Python SDK also ships `examples/gemini.py` and `examples/duet.py`, and its docs list
Toad, Lody and T3 Code as clients.

### 6.4 Kotlin: `com.agentclientprotocol:acp` 0.36.0

- repo: https://github.com/agentclientprotocol/kotlin-sdk (102 stars)
- modules: `acp-model`, `acp`, `acp-ktor`, `acp-ktor-client`, `acp-ktor-server`
- JVM only today, JDK 21

The SDK gives you `Protocol`, `StdioTransport`, `Client` and `ClientSupport`. You spawn
the process yourself and bridge its streams. The repo sample is the reference:

```kotlin
val transport = StdioTransport(
    parentScope = this,
    input = process.inputStream.asSource().buffered(),
    output = process.outputStream.asSink().buffered(),
)
val protocol = Protocol(this, transport)

val client = Client(
    protocol = protocol,
    clientSupport = TerminalClientSupport(projectRoot),
    handlerSideExtensions = listOf(FileSystemOperations),
)

protocol.start()

client.initialize(
    ClientInfo(capabilities = ClientCapabilities(
        fs = FileSystemCapability(readTextFile = true, writeTextFile = true))),
)

val session = client.newSession(
    SessionParameters(cwd = projectRoot.toString(), mcpServers = emptyList()),
)

session.prompt(listOf(ContentBlock.Text("Hello agent!"))).collect { event ->
    when (event) {
        is Event.SessionUpdateEvent -> println("update: ${event.update}")
        is Event.PromptResponseEvent -> println("done: ${event.response.stopReason}")
    }
}
```

The parameter for the client is `handlerSideExtensions` (the agent side uses
`remoteSideExtensions`). The sample
`samples/kotlin-acp-client-sample/.../gemini/GeminiClientApp.kt` wraps this with a
`createProcessStdioTransport(this, "gemini", "--experimental-acp")` helper and a terminal
UI. That helper is sample code, not SDK API, and its flag is stale: use `--acp` today.

Java SDK: https://github.com/agentclientprotocol/java-sdk (86 stars), same shape.

### 6.5 Community SDKs (for adapters and niche hosts)

Go is the strongest non-official ecosystem, with at least seven implementations
(`coder/acp-go-sdk`, `ironpark/acp-go`, `eino-contrib/acp`, `spachava753/acp-sdk`,
`Tangerg/acp`, `caelis-labs/acp-go-sdk`, `BrokkAi/acp-go`). Also: `acp-csharp`,
`Acp.Net`, `swift-acp`, `acp_dart`, `acp.cr`, `acp-cpp`, `acp-cj`, `acp.el` (Emacs),
`use-acp` (React), `acp-ts-sdk`, a Ruby gem, and a Vala binding. Full list:
https://agentclientprotocol.com/libraries/community

`coder/acp-go-sdk` matters because Coder builds multi-agent tooling on it. `acp.el` and
`use-acp` matter because they are small enough to read in an hour.

---

## 7. The ACP Registry

Docs: https://agentclientprotocol.com/get-started/registry
Repo: https://github.com/agentclientprotocol/registry (498 stars, pushed 2026-12-12)
RFD: completed 2026-03-09.

Fetch the catalog:

```bash
curl https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json
```

Shape (from `agent.schema.json` and the live file, version 1.0.0, 47 agents). An agent
uses one or more of the three distribution forms, never all of them by requirement:

```json
{
  "version": "1.0.0",
  "agents": [
    {
      "id": "codex-acp",
      "name": "Codex",
      "version": "2.14.1",
      "description": "ACP adapter for OpenAI's coding assistant",
      "repository": "https://github.com/agentclientprotocol/codex-acp",
      "website": "...",
      "authors": ["..."],
      "license": "Apache-2.0",
      "license_url": "...",
      "icon": "https://cdn.agentclientprotocol.com/registry/v1/latest/codex-acp.svg",
      "preview": false,
      "distribution": {
        "npx": { "package": "@agentclientprotocol/codex-acp@2.14.1", "args": [] },
        "uvx": { "package": "some-pkg", "args": ["acp"] },
        "binary": {
          "linux-x86_64": { "archive": "https://...tar.gz", "cmd": "./codex-acp", "args": [] }
        }
      }
    }
  ],
  "extensions": []
}
```

Facts a client implementer needs:

- `distribution` has up to three forms. In the live snapshot, 23 agents ship `npx`,
  2 ship `uvx`, and 25 ship per-platform `binary` entries with `archive`, `cmd` and
  `args`. The 8 platform keys are `darwin-aarch64`, `darwin-x86_64`, `linux-aarch64`,
  `linux-aarch64-musl`, `linux-x86_64`, `linux-x86_64-musl`, `windows-aarch64` and
  `windows-x86_64`.
- The registry is curated. It only accepts agents that support authentication.
- JetBrains documents that it downloads the agent files and manages a Node or Python
  runtime when the agent needs one. Zed stores an `agent_servers` entry with
  `"type": "registry"` and keeps it updated.
- Submission is a PR with `<id>/agent.json` and an optional `icon.svg`.
- Version numbers in the registry lag npm for some agents. Example: Auggie is listed at
  0.37.0 while npm `@augmentcode/auggie` is 1.2.3. Always compare before trusting it.

For freecode, the registry is a ready-made machine-readable install catalog. Two
cautions: it is curated (so it omits some agents that do speak ACP), and its versions
are snapshots.

---

## 8. Every agent that speaks ACP, with its launch command

Three sources disagree in places. I list the command, then the source, then the
disagreement. "Registry" means the live registry JSON. "Docs" means the ACP Agents page
(56 rows). "acpx" means the 30 built-in profiles in `openclaw/acpx`
(`docs/agents.md`). "CC" means CodeCompanion's adapters
(`lua/codecompanion/adapters/acp/*.lua`).

### 8.1 Agents with an ACP entry point

| Agent | Launch command | Source | Notes |
| - | - | - | - |
| Gemini CLI | `gemini --acp` | Docs, acpx, Gemini docs | `--experimental-acp` before 0.33.0, still accepted and marked deprecated in `packages/cli/src/config/config.ts`. npm `@google/gemini-cli` 0.73.0 |
| Claude Code | `claude-agent-acp` or `npx @agentclientprotocol/claude-agent-acp` | Registry, CC, Obsidian | Renamed from `claude-code-acp` (`zed-industries/claude-code-acp` redirects). npm 0.117.1. Wraps the Claude Agent SDK |
| Codex CLI | `codex-acp` or `npx @agentclientprotocol/codex-acp` | Registry, CC | npm 2.14.1. Wraps the Codex app-server |
| OpenCode | `opencode acp` | Docs, registry, CC, Obsidian | Registry distributes v2.5.1 as a binary. npm `opencode-ai` is still 1.19.6, so `npx` gives the old build |
| Qwen Code | `qwen --acp` | Docs, acpx | Registry: `npx @qwen-code/qwen-code@0.29.10 --acp --experimental-skills` |
| GitHub Copilot CLI | `copilot --acp --stdio` | Docs, registry, acpx, CC | npm `@github/copilot` 1.0.125. Older binaries lack `--acp`; probe `--help` |
| Cursor | `cursor-agent acp` | Registry, acpx | CC uses `agent acp`. Both accepted by acpx's detector. `cursor.com/docs/cli/acp` 302s to docs.grok.com today, so the doc is **UNVERIFIED** |
| Goose | `goose acp` | Docs, registry, CC | Block/AAIF. Rust. Registry v1.63.0 |
| Kimi CLI (legacy) | `kimi acp` | Docs, registry, CC | Archived by Moonshot. Registry v1.52.0 |
| Kimi Code | `kimi-code acp` | Registry, docs | `npx @moonshot-ai/kimi-code@2.10.0 acp`. The current Kimi line |
| Kiro CLI | `kiro-cli acp` | Docs, registry, CC | Also `kiro-cli-chat acp` in acpx. Flags: `--agent-engine` (v1, v2, v3), `--workspace-trust` (trusted, untrusted), `--agent <name>` |
| Auggie (Augment) | `auggie --acp` | Docs, registry, CC | Registry pins 0.37.0, npm is 1.2.3 |
| Mistral Vibe | `vibe-acp` | Docs, registry, CC, Obsidian | Downloads as `vibe-acp` from the Vibe release |
| Junie (JetBrains) | `junie --acp=true` | Docs, registry, acpx | Registry v4289.3.0 |
| Factory Droid | `droid exec --output-format acp-daemon` | Registry | acpx uses `droid exec --output-format acp`. Two shapes exist, so probe both |
| Devin CLI | `devin acp` | Registry, acpx | Registry 3000.17.16 |
| Grok Build (xAI) | `grok agent stdio` | Docs, registry, acpx, Obsidian | Add `--no-auto-update` in automation. Auth ids `xai.api_key`, `cached_token` |
| Antigravity CLI (Google) | `antigravity acp --process-per-session` | Registry | Obsidian uses `agy acp`, acpx uses `agy_acp_server.par`. Registry v1.5.29, binary only |
| Qoder CLI | `qoder --acp` or `qodercli --acp` | Docs, registry, acpx | Registry: `npx @qoder-ai/qodercli@1.1.111 --acp`. Prints benign non-JSON stdout lines |
| Cline | `cline --acp` | Docs, registry, CC | Registry: `npx cline@3.0.76 --acp` |
| Kilo | `kilo acp` | Docs, registry, CC | Registry: `npx @kilocode/cli@7.8.32 acp` |
| Stakpak | `stakpak acp` | Docs, registry | Rust DevOps agent |
| VT Code | `vtcode acp` | Docs, registry | |
| siGit Code | `sigit --acp` | Docs, registry | Registry binary takes no args; docs say start with `--acp`. **UNVERIFIED** |
| crow-cli | `crow-cli acp` | Docs, registry | |
| Poolside | `pool acp` | Docs, registry, acpx | `pool acp setup --editor zed` writes Zed config |
| OpenHands | `openhands acp` | Docs | |
| OpenClaw | `openclaw acp` | Docs, acpx | Gateway bridge |
| Hermes Agent | `hermes acp` | Docs, Obsidian | Nous Research |
| MiniMax Code | `npx @minimax-ai/code-acp@0.8.8 acp` | Registry | |
| Muse Code (Meta) | `muse acp` | Registry | Binary only. **UNVERIFIED** beyond registry |
| CodeBuddy Code (Tencent) | `npx @tencent-ai/codebuddy-code --acp` | Registry | |
| GLM Agent (Zhipu) | `npx glm-acp-agent` | Registry, docs | Third party wrapper, not Zhipu official |
| DeepAgents (LangChain) | `npx deepagents-acp` | Registry | |
| Bob (IBM) | `npx @ibm/bob acp` | Registry, Obsidian | |
| Cortex Code (Snowflake) | `cortex acp serve` | Registry | |
| Corust Agent | `corust-agent-acp` | Registry | |
| Harn | `harn serve acp` | Registry | |
| Kimchi | `kimchi --mode acp` | Registry | |
| Minion Code | `uvx minion-code acp` or `mcode acp` | Registry, acpx, docs | |
| Nova (Compass) | `npx @compass-ai/nova acp` | Registry | |
| Dirac | `npx dirac-cli --acp` | Registry | |
| DimCode | `npx dimcode acp` | Registry | |
| fast-agent | `uvx fast-agent-acp==0.10.66 -x` | Registry | acpx uses `uvx fast-agent-mcp acp`. Both names exist. **UNVERIFIED** which is current |
| GitLab Duo | `duo acp` | Docs, registry | Experimental per GitLab |
| Amp | `amp-acp` (binary) | Registry | Wrapper by tao12345666333, not Sourcegraph official |
| Pi | `npx pi-acp` | Registry, acpx, docs | Adapter over `pi --mode rpc` |
| iFlow | `iflow --experimental-acp` | acpx | Not in registry |
| Trae | `traecli acp serve` | acpx | Not in registry. ByteDance. Check the licence before shipping |
| DeepSeek Harness | `dsh --profile acp` | acpx | Not in registry |
| fx | `fx acp` | acpx | Not in registry |
| Mux | `mux acp` | acpx | acpx resolves an npm range |
| ZeroClaw | `zeroclaw acp` | acpx | Not in registry |
| Docker cagent | `cagent acp basic_agent.yaml` | Docs, CC | Runs a cagent YAML config as an ACP agent |
| a13n Harness UI | `a13n-harness-ui acp` | Docs | |
| Command Code | `cmd acp` | Docs | |
| Blackbox AI | see CLI guide | Docs | **UNVERIFIED** command |
| AutoDev | repo only | Docs | **UNVERIFIED** |
| fount | repo only | Docs | **UNVERIFIED** |
| Construct | repo only | Docs | **UNVERIFIED** |
| Crumb | editor setup only | Docs | **UNVERIFIED** |
| Kaagum | project guide only | Docs | **UNVERIFIED** |
| localharness | quickstart only | Docs | **UNVERIFIED** |
| Mercury CLI | `mercury acp` | Docs | |
| Octomind | `octomind acp developer:general` | Docs, acpx | acpx adds the agent argument |
| Raxol | `raxol acp` | Docs | |
| Raven | `raven acp` | Docs | |
| WrongStack | `wstack acp` | Docs | |
| ZenCODE | `zen --acp` | Docs | |
| zycode | `pi-agent-cli-lc` | Docs | |
| Inferpal | `Inferpal.Host --acp` | Docs | |
| Imagera Code | `imagera-code acp` | Docs | |
| CUGA | `cuga-acp` | Docs | |
| AgentPool | library integration | Docs | Framework, not a CLI agent |
| acp-llm-adapter | adapter | Docs | Wraps DeepSeek, GLM and Groq endpoints as an agent |
| Bub | `bub-acp-server` adapter | Docs | |
| Code Assistant | config guide | Docs | |
| Claw Orchestrator | ACP guide | Docs | Orchestrator, not an agent |
| stdio Bus | repo | Docs | Router between stdio ACP and MCP processes |

Minimum proven set for a first freecode release, because each is a first-party ACP
server with a stable command: Gemini CLI, Qwen Code, OpenCode, Copilot CLI, Cursor,
Goose, Kiro CLI, Auggie, Mistral Vibe, Kimi Code, Claude (adapter), Codex (adapter).

### 8.2 The adapter pattern, and what the adapters actually do

An "adapter" is a small process that speaks ACP on stdio and drives the real agent
through its own native interface.

| Adapter | Drives | Mechanism |
| - | - | - |
| `claude-agent-acp` | Claude Code | Claude Agent SDK, in process. Needs Claude Code 2.1.328 or newer when `CLAUDE_CODE_EXECUTABLE` is set |
| `codex-acp` | Codex CLI | Codex app-server, translated to ACP |
| `pi-acp` | pi | Spawns `pi --mode rpc` and bridges events |
| `amp-acp` | Amp | Wrapper binary |
| `acp-llm-adapter` | DeepSeek, GLM, Groq HTTP APIs | Turns an HTTP chat model into an ACP agent |
| `glm-acp-agent` | Z.ai GLM coding plan | Same idea, Zhipu-specific |

This is the escape hatch for any agent without ACP. See section 13.

### 8.3 Agents not confirmed to speak ACP

Absence from the ACP Agents page and from the registry is the evidence here. I did not
run any of them. Treat each line as a lead to check, not a fact.

- Warp: no ACP entry in any list. **UNVERIFIED**.
- Aider: no ACP entry. It exposes headless modes and a Python API. **UNVERIFIED**.
- Continue: no ACP entry. It has its own protocol server. **UNVERIFIED**.
- Cline VS Code extension: the CLI has ACP (`cline --acp`), the extension does not appear
  in the client list.
- Zed's built-in agent: no ACP server. It is a client of ACP.
- JetBrains Junie IDE surface: the Junie CLI speaks ACP (`junie --acp=true`). The IDE
  integration is a separate product surface.

---

## 9. ACP clients

Docs directory: https://agentclientprotocol.com/get-started/clients, 246 table rows
(about 222 projects). This is the largest signal that ACP won the interface layer.

### 9.1 The ones that matter for freecode

| Client | Kind | How it launches agents | Source |
| - | - | - | - |
| Zed | Editor (Rust) | `agent_servers` in `settings.json`, or the registry. Tries v2, falls back to v1 | `zed-industries/zed` |
| JetBrains AI Assistant (AIR) | IDE (Kotlin) | `~/.jetbrains/acp.json` with `agent_servers`, or the registry. No JetBrains AI subscription needed | JetBrains docs |
| T3 Code | Desktop and mobile orchestrator (TS) | `AcpAdapterV2` and `AcpRegistryAdapterV2`, plus an MCP-over-ACP stdio bridge | `pingdotgg/t3code` |
| acpx | Headless CLI (TS) | 30 built-in profiles, `--agent '<cmd>'` for anything else | `openclaw/acpx` |
| Toad | Terminal UI (Python) | Implements ACP in `src/toad/acp/` (agent, protocol, prompt) | `batrachianai/toad` |
| CodeCompanion.nvim | Neovim (Lua) | One Lua adapter per agent under `adapters/acp/` | `olimorris/codecompanion.nvim` |
| avante.nvim | Neovim (Lua) | ACP support | `yetone/avante.nvim` |
| agent-shell | Emacs (Elisp) | Built on `acp.el` | `xenodium/agent-shell` |
| marimo | Python notebook | `use-acp` React hook | `marimo-team/marimo`, `marimo-team/use-acp` |
| Obsidian Agent Client | Obsidian plugin (TS) | Preset agents plus custom command | `RAIT-09/obsidian-agent-client` |
| OpenCode | Terminal UI | Can drive other ACP agents through `opencode-acp-client` | `pi-is314/opencode-acp-client` |

Client config shapes are near-identical, which is good news: freecode can write config
for several editors with one serializer.

Zed:

```json
{ "agent_servers": { "freecode": { "type": "custom", "command": "freecode", "args": ["acp"], "env": {} } } }
```

JetBrains:

```json
{ "default_mcp_settings": { "use_custom_mcp": true, "use_idea_mcp": false },
  "agent_servers": { "freecode": { "command": "/abs/path/freecode", "args": ["acp"], "env": {} } } }
```

Observed limitation: JetBrains does not support ACP agents under WSL.

### 9.2 Long tail, by category

- Editors: Anycode, Athas, CresoEdit, Emacs, JetBrains, necoder, Neovim (agentic.nvim,
  avante.nvim, CodeCompanion, hermes.nvim), NetBeans BeanBot, Obsidian (4 plugins),
  Oleafly, Open Knowledge, Pulsar, Qt Creator, Sublime Text, Unity (2), Visual Studio
  (Poolside Assistant), VS Code (ACP Client, ACP Patchbay, ACP Pro, Exo, Multicoder,
  Poolside Assistant), Volt, Zed.
- Terminal: acp-runner, acp-tui, acpx, Codo, Hash, Hydra, Intelligent Terminal, lucid,
  Martty, Nori CLI, opencode-acp-client, Orca CLI, pool, Raven, RLM Code, SpurCode,
  Taube, Taube Monitor, Toad, WrongStack.
- Desktop and web: about 60 projects, including ACP UI, AionUi, aizen, Alchemist Coder,
  Braide, Capsule, Casper, Cerium, ClawX, Clover, Cocobox, Codeg, Coincide, Daruda,
  DeepChat, Devin Desktop, Fello, Features, Friday, gemini-cli-desktop, Gerdr, Harnss,
  Ladder, loom, Meldom, Mixdog, OctoShell, Olympus Coder, OmniGet, Open Walnut,
  Openpals, Orca, Ordewell, Orylo, Outmake, oxi, Panda, Paradev, Poolside Desktop,
  PtahCode, SAME, Sikemux, Superlite, Teleharness, Tesseract, Threadlines, Trek, Valo,
  Varin, Verre, Vibex, WittyCode, Yardlet, Zorvo.
- Mobile: around 19 projects, including Agmente (iOS), Happy, Mobvibe, Orca Mobile,
  Runmote, Shellular, TermFold (Android, runs agents on device).
- Messaging bridges: about 22, including ACP Discord, ACP Router (Telegram), acpantenna,
  AcpGram, cc-connect (7 services), Lark ACP, OpenACP, Switch, Telegram ACP Bot,
  VibeAround, WeChat ACP, Zooid (Matrix).
- Notebooks and data: Alchemy, DuckDB (`duckdb-acp`), Jupyter (`agent-client-kernel`),
  Kangaroo, Knovum, marimo, Minion Mind, Sidequery, SpurLab, Zotero (Zusia plugin).
- Teams and automation: about 27, including AgentConnect, AgentRQ, Bellows, CompozyOS,
  Dirigo, Gold Band, Hotline, Jockey, Kepler (GitKraken), Kronos, Olivares AI,
  Orchestrator.inc, Paca, Pontia, Seira, Skylands.
- Remote access: Happier, Lody, Mitto, Ngent, Perch, Reemoat, Shellular, tlbx,
  VibeAround.
- Frameworks: ACP Kit (Pydantic AI, LangChain), AgentOS (Rivet), AgentPool, fast-agent,
  Koog (JetBrains), LangChain DeepAgents, LlamaIndex `workflows-acp`, LLMling-Agent,
  Mastra `@mastra/acp`.
- Connectors: a2acode (A2A), ACP Remote (WebSocket), ACP to AG-UI, `acp_rpc_bridge`
  (HTTP), acpdbg (LLDB), AgentRQ gateway, Agneta, AHP-ACP gateway, Aptove Bridge,
  Octop, Open Agent API (OpenAI-compatible HTTP), OpenClaw, Remote ACP Bridge,
  Remote Agent Server, stdio Bus.
- Debug tooling: ACP Inspector (desktop traffic inspector), ACP Components (UI kit),
  Zed `dev: open acp logs`, JetBrains "Get ACP Logs" plus `llm.agent.extended.logging`.

### 9.3 Eight open-source client implementations worth reading

Each entry names the files that carry the real knowledge.

1. **Zed** (Rust, GPL for these crates, 96k stars)
   - `crates/agent_servers/src/acp.rs`: v2-first negotiation with v1 fallback, error
     `-32022` handling, debug log capture, subprocess lifecycle.
   - `crates/agent_servers/src/acp/runtime.rs`: process spawn and supervision.
   - `crates/agent_servers/src/acp/session_updates.rs`: mapping every update variant.
   - `crates/acp_thread/src/acp_thread.rs`: the client-side state machine, permissions,
     diff application, and cancellation.
   - `crates/acp_thread/src/terminal.rs` and `subagents.rs`: the hardest optional parts.
   - Why read it: this is the reference client, and it shows the v1 plus v2 dual stack.

2. **acpx** (TypeScript, MIT, Node 22.13+, 3529 stars)
   - `src/acp/client.ts` and `src/acp/client-process.ts`: spawn, argv splitting, env
     inheritance, Windows executable resolution.
   - `src/acp/ndjson-stream.ts`: newline framing with a 64 MiB cap and junk-line
     skipping.
   - `src/acp/agent-command.ts`: the per-agent compatibility layer. It version-sniffs
     Gemini to pick `--acp` or `--experimental-acp`, sets per-agent startup timeouts
     (Gemini 15 s, Claude session create 60 s), and detects Copilot binaries without
     ACP.
   - `src/acp/error-normalization.ts` and `docs/ACPX_ERROR_STRATEGY.md`: a two-layer
     error contract that keeps raw ACP errors and adds stable machine codes.
   - `src/acp/steering.ts`, `model-config-state.ts`, `terminal-manager.ts`: advanced
     session control.
   - Why read it: it is the closest existing thing to freecode's supervisor.

3. **T3 Code** (TypeScript, 97k stars)
   - `apps/server/src/orchestration-v2/Adapters/AcpAdapterV2.ts`: provider adapter.
   - `apps/server/src/orchestration-v2/Adapters/AcpRegistryAdapterV2.ts`: registry-driven
     install and launch.
   - `apps/server/src/mcp/AcpMcpStdioBridge.ts`: MCP-over-ACP bridge.
   - `apps/server/scripts/acp-mock-agent.ts`, `acp-replay-agent.ts`,
     `record-fx-acp-replay-fixture.ts`: deterministic replay testing. Copy this idea.
   - Why read it: multi-agent orchestration with recorded fixtures, on a modern stack.

4. **CodeCompanion.nvim** (Lua, Apache-2.0, 6975 stars)
   - `lua/codecompanion/acp/init.lua` (1330 lines): full connection state machine in
     plain Lua.
   - `lua/codecompanion/acp/methods.lua`: method name table.
   - `lua/codecompanion/interactions/chat/acp/handler.lua` and `permissions.lua`: UI
     integration and approval flow.
   - `lua/codecompanion/adapters/acp/*.lua`: 14 agent adapters plus `helpers.lua` and
     `init.lua`, each with the exact command and quirks.
   - Why read it: the clearest minimal-per-agent adapter design, and a live catalog of
     command changes.

5. **agent-shell plus acp.el** (Emacs Lisp, 2147 stars)
   - `xenodium/acp.el`: `acp.el` is a standalone client library, with
     `acp-fakes.el` for tests and `acp-traffic.el` for message logging.
   - `xenodium/agent-shell`: the UI layer on top, including diff and permission
     buffers.
   - Why read it: the smallest complete client, with a fake-agent test harness.

6. **Obsidian Agent Client** (TypeScript, 2503 stars)
   - `src/acp/acp-client.ts`, `acp-handler.ts`, `permission-handler.ts`,
     `terminal-handler.ts`, `type-converter.ts`.
   - `src/services/preset-agents.ts`: 8 presets with exact commands, install hints and
     env var names.
   - Why read it: a browser-ish host with a keychain, and a clean preset model.

7. **marimo `use-acp`** (TypeScript, React)
   - `use-acp/src/client/acp-client.ts`: the connection wrapper.
   - `use-acp/src/hooks/use-acp-client.ts`: React state machine over ACP.
   - `use-acp/src/connection/websocket-manager.ts`: remote transport glue.
   - `use-acp/src/components/streams.ts` and `request-perms.ts`: rendering and
     permission UI.
   - `use-acp/demo/acp-demo.tsx`: end-to-end usage.
   - Why read it: a hook that turns ACP into React state. Useful if freecode ever gets a
     web dashboard.

8. **Rust SDK example client**
   - `agentclientprotocol/rust-sdk/src/agent-client-protocol/examples/yolo_one_shot_client.rs`.
   - Why read it: 126 lines, the whole lifecycle, and a correct permission policy that
     selects by `kind`.

Also worth reading: the TypeScript SDK `src/examples/client.ts` and
`src/examples/dual-version-agent.ts`, and the Python SDK `examples/client.py`,
`examples/duet.py` and `examples/mcp_over_acp.py`.

---

## 10. Quota, rate limits and cost over ACP

This is the part that decides whether freecode can fail over cleanly.

### 10.1 The standard, still Draft

RFD: https://agentclientprotocol.com/rfds/quotas-and-limits (Draft since 2026-12-07,
champion benbrandt, author EugeneTheDev). Implemented by `codex-acp`, documented in
`docs/account-quota.md` in that repo.

Three pieces:

1. **Capability**: Agent advertises `quota: {}` in `agentCapabilities` (v1) or
   `capabilities` (v2). No client capability exists. Notifications are ignored by
   clients that do not know them.
2. **`quota/status`**: request with no params, answer is a snapshot. Callable right
   after `initialize`, before any session.
3. **`quota/status_update`**: notification with a full snapshot. Each snapshot replaces
   the previous one. Connection scoped, never replayed.

Snapshot shape:

```json
{
  "pools": [
    { "poolId": "plan", "label": "Plan usage", "state": "exhausted",
      "meters": [
        { "meterId": "five_hour", "usedPercent": 100, "window": "PT5H",
          "resetsAt": "2026-10-06T18:00:00Z", "status": "exceeded" },
        { "meterId": "seven_day", "usedPercent": 64, "window": "P7D",
          "resetsAt": "2026-10-09T09:00:00Z", "status": "ok" }
      ] },
    { "poolId": "extra_usage", "label": "Extra usage", "state": "available",
      "meters": [ { "meterId": "monthly_cap", "used": 12.4, "limit": 50,
                    "unit": "USD", "usedPercent": 24.8, "status": "ok" } ] }
  ]
}
```

Field rules that matter:

- `usedPercent` 0 to 100, can exceed 100.
- `window` is an ISO 8601 duration (`PT5H`, `P7D`, `P1M`).
- `resetsAt` is RFC 3339.
- `unit` is an ISO 4217 code for money, or a lowercase unit such as `requests`,
  `tokens`, `credits`. Money is in major units (`12.5` USD, not cents).
- `pool.state`: `available`, `exhausted`, `unavailable`. Unknown values mean
  unavailable.
- `meter.status`: `ok`, `warning`, `exceeded`.
- A missing value is unknown, never zero. Agents must not invent numbers.

Failure signal:

```json
{ "code": -32003, "message": "5-hour limit reached",
  "data": { "poolId": "plan", "meterId": "five_hour", "resetsAt": "2026-10-06T18:00:00Z" } }
```

In v1 this is the `session/prompt` error. In v2, before insertion it is a request error,
and after insertion it is an idle `state_update` with `stopReason: "error"` that carries
the same error object. When several meters are exhausted, the Agent should report the one
whose `resetsAt` is the earliest time a retry can succeed.

`codex-acp` in practice: `quota/status` returns pools per Codex bucket, plus a `credits`
pool with balance and `spend_cap`. `usageLimitExceeded` becomes `-32003` with
`poolId`, `meterId`, `resetsAt`. A required sign-in returns `-32000`.

### 10.2 What each agent knows today, and what reaches ACP

This table is from the RFD, which surveyed eleven agents. It is the best public map of
quota signals.

| Agent | What it knows | Over ACP today |
| - | - | - |
| Claude Code | 5-hour, 7-day and per-model weekly windows with utilization and reset; extra-usage pool with state and spend cap | A raw SDK object in a vendor `_meta` key, not always sent. Otherwise Markdown from `/usage` |
| Codex | One snapshot per bucket, primary and secondary windows, credits balance, spend cap, plan type, limit reason | Implemented: `quota/status`, `quota/status_update`, `-32003` |
| Gemini CLI | Per-model daily buckets with remaining fraction and reset; AI credits balance | Nothing. Quota error becomes JSON-RPC 429 with text, retry delay dropped |
| Copilot CLI | Monthly entitlement per category (chat, completions, premium interactions), overage, reset date | Nothing |
| Kimi CLI | Used, limit, remaining, window and reset per row | Nothing |
| Cursor | Two monthly pools plus on-demand usage with spend limit | Nothing |
| Cline | Credit balance, daily or monthly spend limit | Nothing. Plain-text errors |
| OpenCode | No structured quota | Provider errors. But `_meta["opencode/retry"]` carries `error.status` 429 and `nextRetryAt` |
| Amp | No structured quota | Provider errors as text |
| Goose | No structured quota | A structured "credits exhausted" error |
| Qwen Code | No structured quota | Plain-text provider errors |

The RFD's own summary: errors are the most common signal, and they lose the most detail.

### 10.3 Vendor signals a supervisor should read today

These are the working substitutes until `quota/status` is everywhere.

1. **`-32003` plus `data.poolId`/`meterId`/`resetsAt`** (codex-acp). Highest quality.
2. **`-32000` (auth required)**. Means the credential is dead. Do not retry. Move to
   re-auth or to the next agent.
3. **`error.data` on a failed prompt**:
   - OpenCode: `errorName`, `status` (HTTP-like), `retryAfterMs`. Also
     `data.service` for command failures, and `data.directory` for a `cwd` mismatch.
   - codex-acp: `codexErrorInfo`, for example `usageLimitExceeded`,
     `serverOverloaded`, `rateLimitExceeded`, `contextWindowExceeded`.
   - acpx normalizes ACP-native errors into `{ acpxCode, detailCode, origin, retryable }`
     while keeping the raw error. Copy this two-layer approach.
4. **`_meta["opencode/retry"]` on `session_info_update`**: `{ attempt, nextRetryAt,
   error: { type: "provider.rate-limit", message, status: 429 } }`. Cleared with `null`
   when the retry starts. This is the only live rate-limit signal I found that arrives
   before the turn fails.
5. **`usage_update`**: `used`, `size`, optional `cost`. Useful for context pressure and
   spend, not for plan quota.
6. **`stopReason`**: `max_tokens` and `max_turn_requests` mean a budget ran out inside
   the agent, not a provider quota.
7. **stderr text**: keep the last N KiB. Agents print warnings such as Kiro's
   `chat.defaultModel "<id>" is not available` and Gemini's OAuth prompts. Some quota
   messages appear only here.
8. **`notice` session updates** (stable 2026-10-09, client capability): agents send
   `{ severity, title, description }`. `claude-agent-acp` sends one when managed settings
   keep client MCP servers out of a session. The spec's own example is an unavailable MCP
   server. Severity is a presentation hint and never a control signal.

Design implication: a `QuotaSignal` union with `{ source: "rfd" | "data" | "meta" |
"text" | "stderr", confidence: "exact" | "estimated" | "guess", resetsAt?, retryAfterMs? }`.
Route on `exact` first. Never treat a text match as proof of reset time.

### 10.4 Cost and token accounting caveats

- `PromptResponse.usage` exists in some agents as a draft extension, and its meaning is
  inconsistent. claude-agent-acp issue 390 and codex-acp issue 447 both report per-turn
  values where the RFD wants cumulative. OpenCode documents per-prompt `usage` that sums
  the prompt's model calls but excludes child sessions.
- `usage_update.cost` includes child session cost in agents that support subagents, per
  the spec. Do not sum parent and child costs yourself.
- Prompt tokens are not comparable across agents. Use them for budget guards inside one
  agent only.

---

## 11. Vendor `_meta` keys that carry real information

| Key | Where | Contents |
| - | - | - |
| `opencode/retry` | `session_info_update` | `attempt`, `nextRetryAt`, `error.type`, `error.status` |
| `opencode/compaction` | `session_info_update` | `status`, `messageId`, `reason`, `error` |
| `opencode/child-session` | any update or tool call | `id`, `parentID`, `depth`, `title` |
| `jetbrains.air` | negotiated capability, then many fields | Typed failures, diff patches, goals, rewind, recommended config, async tasks |
| `claudeCode.options` | session `_meta` | Passes Claude Code settings through, e.g. `settingSources` |
| `gemini-cli.mcp` | permission request `toolCall._meta` | `server_name`, `tool_name` for MCP tool approval |
| `kiro.modeId`, `kiro.modelId` | `session/new` `_meta` | Preselect mode and model on Kiro v3 |
| `terminal-auth` | auth method `_meta` | `command`, `args`, `label` for the login command |
| `_session/read`, `_session/rewind`, `_session/steering` | custom methods | Adapter-specific session control (claude-agent-acp, codex-acp, AIR) |

AIR is the important one to understand. It is JetBrains' ACP client, and adapters give
it extra structured data under `_meta.jetbrains.air` only when the client declares
`clientCapabilities._meta.jetbrains.air`. Codex's own doc says: "Only AIR gets the AIR
extensions." The consequence is a two-tier ecosystem. A generic client gets text where
AIR gets typed errors. acpx issue 850 exists precisely because of this.

---

## 12. Known bugs, hazards and spec gaps

### 12.1 Bugs with issue numbers

| Where | Bug | Impact on a load balancer |
| - | - | - |
| codex-acp (acpx 850) | Provider errors other than quota and auth (`serverOverloaded`, `rateLimitExceeded`, `internalServerError`, `contextWindowExceeded`) become an `agent_message_chunk` plus `stopReason: "end_turn"` for non-AIR clients | A failed turn looks like success. You must scan output text and `codexErrorInfo`, or lose the turn silently |
| codex-acp 641 | `session/cancel` can be dropped: `turnInterrupt failed: expected active turn id ... but found ...` | A timeout kill must not rely on cancel. Escalate to process kill |
| codex-acp 447 | `PromptResponse.usage` reports the last request, not the session total | Token budgets drift |
| codex-acp 310 | Sandbox and approval policies from `config.toml` are ignored | Behaviour differs from the CLI |
| claude-agent-acp 517 | "Authentication required: This integration does not support using claude.ai subscriptions" when the adapter is started by JetBrains' built-in entry | Users with a Pro subscription get blocked. The workaround is a custom `agent_servers` entry with `npx` and a Claude Code CLI login |
| claude-agent-acp 1285 | No signal that background tasks are still running, and no signal that the agent will resume | A client can declare a turn done early |
| claude-agent-acp 625 | Claude usage limits are not shown in the agent panel | Quota invisible until failure |
| claude-agent-acp (documented in acpx) | `session/new` can stall indefinitely with some Claude Code plus adapter combinations | acpx recommends `--approve-all` with `nonInteractivePermissions=deny`, or a one-shot fallback, and a 60 s timeout |
| rust-sdk 340, 342 | stdio and byte streams buffer unbounded lines before parsing | Memory blowup on a hostile or buggy agent. The TS SDK has `stream-limits.ts`; Rust users must cap it |
| rust-sdk 337 | A slow subscriber is disconnected mid-stream, silently, indistinguishable from a crash | Hard to diagnose |
| Qoder | Prints `Received interrupt signal. Cleaning up resources...` and `Cleanup completed. Exiting...` on stdout | Naive parsers crash. Keep a benign-line allowlist |
| Gemini CLI | Startup can wait on interactive OAuth and never send `initialize` | Use a short probe timeout (15 s) and API-key auth for headless |
| Copilot CLI | Older binaries do not have `--acp` | Probe `--help` once and cache the result |
| OpenCode | A second `session/prompt` on a busy session returns an error | Queue per session, or use one session per task |
| OpenCode packaging | npm `opencode-ai` is 1.19.6 while GitHub releases are v2.5.1 | `npx` may run an old build. Prefer the installed binary, check `--version` |
| acpx 893 | The built-in `opencode` profile used `npx` before the installed CLI | Same class of problem |
| acpx 1041 | A saved model selection applied before the model control is advertised fails later commands | Apply config only after `configOptions` arrive |
| TCK | Test Compatibility Kit is experimental and does not cover the full protocol | A passing TCK run is not conformance |

### 12.2 Spec gaps that force defensive code

1. **No standard quota in stable v1.** The RFD is Draft. Until then, quota is a mix of
   `-32003`, vendor `_meta`, HTTP-like `status` fields and text.
2. **No standard model identifier or config id.** `category: "model"` is a hint. Values
   are opaque and agent-specific. Kiro v2 uses `session/set_model`, everything modern
   uses `session/set_config_option`.
3. **No busy or queue semantics in v1.** A prompt during an active turn may error
   (OpenCode) or queue (claude-agent-acp holds prompts). v2 defines holding and steering,
   but only in Preview.
4. **No reliable cancellation contract in practice.** The spec is clear; some
   implementations drop it.
5. **`session/load` replay is optional and inconsistent.** Replay of tool calls, plans,
   compaction and notices varies. Treat replay as best effort.
6. **No health check, heartbeat or exit code convention.** Detect liveness by EOF,
   stderr, and timeouts.
7. **No standard auth for API keys.** `authMethods` is interactive by design. Env vars
   are the only portable headless path, and each agent names them differently.
8. **No standard provider routing.** The `providers/*` RFD is Draft. To point an agent at
   a free endpoint you configure that agent outside ACP (env var, config file, or
   `MODEL_PROVIDER`/`CODEX_CONFIG` style options).
9. **Two-tier clients.** Vendor `_meta` namespaces mean the best data goes to one client
   first. Generic clients get less.
10. **Capability checks are easy to get wrong.** `loadSession` is top level while
    `resume`, `close`, `list`, `delete` live under `sessionCapabilities`. Agents differ in
    which they emit.
11. **Content handling varies.** OpenCode documents that it ignores audio, treats an
    image with only a `uri` as a resource link, and rejects an image with neither `data`
    nor `uri`. Assume nothing about other agents.
12. **No batching in v2, and none recommended in v1.** Many small requests are fine over
    a pipe, but a fan-out of 10 sessions produces a lot of JSON.
13. **Registry versions lag npm.** A curated catalog is not a package manager.

### 12.3 Hazards specific to spawning agents

- Agents write banners to stdout. Examples are update notices and version lines. Skip
  unparsable lines, but log a counter, because a sudden rise means a broken agent.
- Agents inherit the parent environment. A stray `GEMINI_API_KEY` changes which account
  is used. Build the child env explicitly.
- `cwd` at spawn and `cwd` in `session/new` are different things. Use the session field.
- One process can host many sessions, but memory grows. On a 7 GB machine, prefer one
  agent process at a time and `session/close` aggressively.
- Process tree kill is platform specific. Windows needs `taskkill /T` or a Job Object.
  This is lane 08's problem, but ACP gives no help.
- Some agents refuse to start when signed out and answer every request with `-32000`.
  That is a healthy process with an unhealthy account. Treat it as a routing signal, not
  a crash.

---

## 13. Handling an agent that does not speak ACP

Decision order, cheapest first:

1. **Use an existing adapter.** Check the registry and the ACP Agents page. Claude, Codex,
   Pi, Amp, DeepAgents and the GLM wrapper already have one. This is almost always better
   than writing code.
2. **Wrap a headless JSON mode.** If the agent has a structured non-interactive mode
   (`--output-format stream-json`, `exec --json`, `--mode rpc`), write a small ACP agent
   that spawns it and translates. `pi-acp` is the template.
3. **Wrap a headless text mode.** Same shape, but you only get final text plus exit
   code. Lose tool calls and permissions.
4. **Drive a PTY.** Last resort. No structure, fragile parsing, no cancellation
   contract. Lane 08 covers the mechanics.
5. **Do not integrate.** If a tool has no non-interactive surface and no adapter, a
   load balancer cannot use it reliably.

### 13.1 Writing a translator, the pi-acp pattern

`pi-acp` spawns `pi --mode rpc`, then maps pi events to ACP:

- assistant deltas to `agent_message_chunk`
- tool execution to `tool_call` and `tool_call_update`
- relative paths resolved against the session `cwd` so follow-along works
- file snapshots before an edit, emitted as ACP `diff` content after
- one child process per ACP session, so N sessions mean N pi processes
- `session/close` cancels only that session and keeps history
- an unexpected child exit rejects pending prompts instead of hanging
- `get_session_stats` mapped to `usage_update`, including cumulative cost

Its stated limitations are the usual ones: no `fs/*`, no `terminal/*`, MCP servers
accepted but not wired, and no separate thought stream.

Minimum viable translator, in TypeScript, about one screen of logic:

```ts
// ACP agent side, using the SDK
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk";

const child = spawn("some-agent", ["--json-stream", "--cwd", cwd]);
const stream = acp.ndJsonStream(
  Writable.toWeb(process.stdout) as WritableStream<Uint8Array>,
  Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>,
);

acp.agent({ name: "some-agent-acp" })
  .onRequest(acp.methods.agent.initialize, async () => ({
    protocolVersion: 1,
    agentCapabilities: { promptCapabilities: { embeddedContext: true } },
    agentInfo: { name: "some-agent-acp", version: "0.1.0" },
    authMethods: [],
  }))
  .onRequest(acp.methods.agent.session.new, async () => ({ sessionId: newId() }))
  .onRequest(acp.methods.agent.session.prompt, async (ctx) => {
    const text = ctx.params.prompt.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    child.stdin.write(JSON.stringify({ type: "user", text }) + "\n");
    return await runTurn(ctx, child);   // emits session/update, returns { stopReason }
  })
  .connect(stream);
```

The agent-side API is `acp.agent({ name })`, then `.onRequest(method, handler)`,
`.onNotification(method, handler)`, then `.connect(stream)`. Handlers get `ctx.params`
and `ctx.client` for calling back into the client. Verified in
`src/examples/agent.ts`.

Three rules that make or break a translator:

- **Never lose the end of a turn.** If the child exits, if it prints an error, or if a
  timeout fires, answer the pending `session/prompt`. A hung prompt is worse than a
  failed one.
- **Map the provider error type.** Translate HTTP 429 and quota messages to `-32003`
  with `data`, so clients get one uniform signal.
- **Keep one child per session.** Do not multiplex prompts into one child unless the
  child protocol supports it.

### 13.2 Proxy chains (Draft)

RFD: https://agentclientprotocol.com/rfds/proxy-chains. A proxy is an ACP component
between client and agent that can read, rewrite or inject messages. A central conductor
moves messages between client, proxies and agent, and one new method `proxy/successor`
forwards messages. Proxies can implement context injection, tool filtering and response
filtering, which subsumes AGENTS.md, hooks and some MCP use cases.

For freecode this is the clean way to add a quota reporter, an audit log, or a
"retry with another agent" layer without touching the agent. It is Draft, so ship the
same logic inside your own client for now.

### 13.3 MCP-over-ACP as the tool channel

If the agent does not speak ACP, but does support MCP, you can sometimes avoid an
adapter entirely: give it an MCP server that exposes the one tool you need, and talk to
it in its native mode. This is a different axis from ACP and often simpler.

---

## 14. Recipes for freecode

### 14.1 Detect ACP support at runtime

Do not keep a hardcoded allowlist only. Probe, then cache.

```text
1. Read the agent's --version (2 s timeout). Record it.
2. If it has a known ACP command, spawn it and send initialize with a 3-5 s timeout.
3. If initialize succeeds, store the capability set and protocol version.
4. If the process exits, prints non-JSON, or times out, mark "no ACP" for this version.
5. Cache the result keyed by (binary path, version, mtime of the binary).
```

Notes:

- Gemini needs about 15 s for a cold start with a large extension set.
- Claude's `session/new` can take up to 60 s on a slow account.
- A probe that leaves a child process behind is worse than no probe. Kill the tree.

### 14.2 Choose the transport per agent

| Condition | Surface |
| - | - |
| Agent in the ACP list, or has an adapter | ACP |
| Agent has `--output-format stream-json` or equivalent | Headless JSON, then ACP adapter if worth it |
| Agent has only `-p` text | Headless text |
| Agent has only a TUI | PTY, last resort |
| Model endpoint with no agent | HTTP, or point an existing agent at it |

### 14.3 The turn loop

```text
spawn (once per agent process, or per task if isolation matters)
initialize (once per process) -> store capabilities, protocolVersion, authMethods
if auth required and an API key is available: set env, restart
session/new with cwd + optional systemPrompt
for each attempt:
  session/prompt
  stream updates: text, tool calls, plans, notices, usage
  await stop
  classify: success | quota | auth | rate_limit | model_error | crash | timeout
  on quota/rate_limit: set cooldown with resetsAt, close session, next agent
  on auth: mark credential dead, next agent or re-auth
  on success: keep or close session
```

Classification order, because later signals are noisier:

1. JSON-RPC error code: `-32003`, `-32000`, `-32002`, `-32800`, `-32022`.
2. `error.data`: `resetsAt`, `retryAfterMs`, `status`, `codexErrorInfo`, `errorName`.
3. `stopReason`: `cancelled`, `refusal`, `max_tokens`, `max_turn_requests`.
4. Vendor `_meta` on the last update.
5. Output text: only for the stable prefixes you have verified, such as
   `Free usage limit reached` or `Selected model is at capacity`.
6. stderr tail.
7. Process exit before a response.

### 14.4 Model switching in place

For agents with a `model` config option (OpenCode, Claude adapter, Codex adapter, Kiro
v3), call `session/set_config_option` instead of starting a new process. That saves the
whole handshake and keeps context. OpenCode accepts `provider/model` plus an optional
`/variant` suffix, for example `anthropic/claude-sonnet-5-5`. Always re-read the returned
`configOptions` array, because the effort and mode options can change with the model.

For agents without config options, model choice is a launch-time decision: env var,
config file, or a CLI flag. That means a model change costs a restart. Budget for it.

### 14.5 Permissions policy for unattended runs

- Prefer `allow_once` over `allow_always`, so a compromised turn cannot persist rights.
- Allow by `kind` plus tool `name` plus path prefix. Never by `title`.
- Deny `execute` by default unless the task needs it, or run inside a container.
- If no `allow_*` option is present, answer `cancelled` and treat the turn as blocked.
- Answer every pending permission with `cancelled` when you cancel a turn, or the agent
  can hang.

### 14.6 Session reuse

- Reuse a session only while the task is the same task.
- `session/close` after a task. It cancels work and frees memory, and it does not delete
  stored history.
- `session/load` only when the agent advertises `loadSession` and you have tested replay.
- One prompt at a time per session. Queue in the supervisor.

### 14.7 Conformance testing

- `agentclientprotocol/acp-tck` launches your agent and drives it through initialize,
  sessions, prompts, cancellation, errors and transport hygiene. It is experimental and
  incomplete, but it catches framing bugs.
- `acpx` has `conformance/profiles/acp-core-v1.json` and `acpx-mock-v1.json`, plus mock
  and replay agents. T3 Code records transcript fixtures (`*.ndjson`) and replays them in
  tests. Copy that pattern: record real traffic once, assert on it in CI.
- Build a fake agent that can emit each failure shape on demand. acpx issue 850 includes
  a 60-line fake that reproduces the "overloaded looks like success" bug. That single
  fixture is worth more than a week of manual testing.

---

## 15. Summary table

| Surface | What it is | Stability | Use for freecode |
| - | - | - | - |
| ACP v1 over stdio | JSON-RPC, newline framed, capability negotiated | Stable | Primary integration |
| ACP v2 | Upserts, state updates, no client fs or terminal | Preview | Opt in later, behind a flag |
| ACP Registry | JSON catalog, 47 agents, npx/uvx/binary | Stable since 2026-03 | Install and version discovery |
| `quota/status` and `-32003` | Account quota snapshot and quota error | Draft | Implement now, feature detect |
| MCP over stdio in `session/new` | Client supplies tools to the agent | Stable | Optional tool injection |
| MCP-over-ACP | Stateless MCP on the ACP connection | Draft | Optional, adapters support it |
| Proxy chains | ACP middleware | Draft | Future audit and quota layer |
| Remote HTTP transport | Streamable HTTP plus WebSocket | Draft | Not needed for a local CLI |
| Provider routing | `providers/list`, `set`, `disable` | Draft | Not needed yet |
| Vendor `_meta` | OpenCode retry, AIR typed failures | Unstable | Read defensively |

Agent surface summary, for the ones freecode will likely use first:

| Agent | Command | ACP | Quota signal today | Model switch |
| - | - | - | - | - |
| Gemini CLI | `gemini --acp` | Native | 429 text in error | Restart, or unstable method |
| Qwen Code | `qwen --acp` | Native | Text | Unknown |
| OpenCode | `opencode acp` | Native | `_meta` retry, `data.status` | `set_config_option` model |
| Copilot CLI | `copilot --acp --stdio` | Native | Text | Unknown |
| Cursor | `cursor-agent acp` | Native | Text | Unknown |
| Goose | `goose acp` | Native | Structured credits error | Unknown |
| Kiro CLI | `kiro-cli acp` | Native | Text plus warnings | `set_config_option` on v3 |
| Auggie | `auggie --acp` | Native | Unknown | Unknown |
| Mistral Vibe | `vibe-acp` | Native | Unknown | Unknown |
| Kimi Code | `kimi-code acp` | Native | Unknown | Unknown |
| Claude Code | `claude-agent-acp` | Adapter | Vendor `_meta`, `/usage` | Config option |
| Codex CLI | `codex-acp` | Adapter | `quota/status`, `-32003` (best) | Config option |
| Pi | `npx pi-acp` | Adapter | Usage update, no quota | Unknown |
| Any other agent | adapter or headless | None | Your own parsing | Restart |

---

## 16. Links

Spec and process:

- Introduction: https://agentclientprotocol.com/get-started/introduction
- Transports: https://agentclientprotocol.com/protocol/v1/transports
- Initialization: https://agentclientprotocol.com/protocol/v1/initialization
- Authentication: https://agentclientprotocol.com/protocol/v1/authentication
- Session setup: https://agentclientprotocol.com/protocol/v1/session-setup
- Session list: https://agentclientprotocol.com/protocol/v1/session-list
- Prompt turn: https://agentclientprotocol.com/protocol/v1/prompt-turn
- Content: https://agentclientprotocol.com/protocol/v1/content
- Tool calls: https://agentclientprotocol.com/protocol/v1/tool-calls
- Agent plan: https://agentclientprotocol.com/protocol/v1/agent-plan
- Elicitation: https://agentclientprotocol.com/protocol/v1/elicitation
- File system: https://agentclientprotocol.com/protocol/v1/file-system
- Terminals: https://agentclientprotocol.com/protocol/v1/terminals
- Session config options: https://agentclientprotocol.com/protocol/v1/session-config-options
- Session modes: https://agentclientprotocol.com/protocol/v1/session-modes
- Slash commands: https://agentclientprotocol.com/protocol/v1/slash-commands
- Subagents: https://agentclientprotocol.com/protocol/v1/subagents
- Cancellation: https://agentclientprotocol.com/protocol/v1/cancellation
- Errors: https://agentclientprotocol.com/protocol/v1/error
- Extensibility: https://agentclientprotocol.com/protocol/v1/extensibility
- Security: https://agentclientprotocol.com/protocol/v1/security
- v1 schema: https://agentclientprotocol.com/protocol/v1/schema
- v2 overview: https://agentclientprotocol.com/protocol/v2/overview
- v2 migration: https://agentclientprotocol.com/protocol/v2/migration
- RFD index and lifecycle: https://agentclientprotocol.com/rfds/updates
- Quotas and Limits RFD: https://agentclientprotocol.com/rfds/quotas-and-limits
- Session options RFD: https://agentclientprotocol.com/rfds/session-options
- MCP-over-ACP RFD: https://agentclientprotocol.com/rfds/mcp-over-acp
- Proxy chains RFD: https://agentclientprotocol.com/rfds/proxy-chains
- Remote transport RFD: https://agentclientprotocol.com/rfds/streamable-http-websocket-transport
- Configurable LLM providers RFD: https://agentclientprotocol.com/rfds/custom-llm-endpoint
- v2 preview announcement: https://agentclientprotocol.com/announcements/acp-v2-preview
- SDK 1.0 announcement: https://agentclientprotocol.com/announcements/sdk-1-0-releases

Repos:

- Main spec: https://github.com/agentclientprotocol/agent-client-protocol
- Registry: https://github.com/agentclientprotocol/registry
- TypeScript SDK: https://github.com/agentclientprotocol/typescript-sdk
- Rust SDK: https://github.com/agentclientprotocol/rust-sdk
- Python SDK: https://github.com/agentclientprotocol/python-sdk
- Kotlin SDK: https://github.com/agentclientprotocol/kotlin-sdk
- Java SDK: https://github.com/agentclientprotocol/java-sdk
- TCK: https://github.com/agentclientprotocol/acp-tck
- Claude adapter: https://github.com/agentclientprotocol/claude-agent-acp
- Codex adapter: https://github.com/agentclientprotocol/codex-acp
- Go SDK (Coder): https://github.com/coder/acp-go-sdk
- acpx: https://github.com/openclaw/acpx
- T3 Code: https://github.com/pingdotgg/t3code
- Zed: https://github.com/zed-industries/zed
- CodeCompanion: https://github.com/olimorris/codecompanion.nvim
- agent-shell: https://github.com/xenodium/agent-shell
- acp.el: https://github.com/xenodium/acp.el
- use-acp: https://github.com/marimo-team/use-acp
- Obsidian client: https://github.com/RAIT-09/obsidian-agent-client
- Toad: https://github.com/batrachianai/toad
- pi-acp: https://github.com/svkozak/pi-acp

Agent docs:

- Gemini CLI ACP mode: https://geminicli.com/docs/cli/acp-mode/
- Gemini CLI flag source: `packages/cli/src/config/config.ts` (`--acp`, `--experimental-acp` deprecated)
- OpenCode ACP reference: https://opencode.ai/docs/cli/acp/
- Kiro ACP: https://kiro.dev/docs/cli/acp/
- Auggie ACP: https://docs.augmentcode.com/cli/acp
- Copilot ACP: https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server
- Grok ACP: https://docs.grok.com/build/cli/headless-scripting
- Mistral Vibe in other IDEs: https://docs.mistral.ai/vibe/code/use-vibe-in-other-ides
- JetBrains ACP: https://www.jetbrains.com/help/ai-assistant/acp.html
- Zed external agents: https://zed.dev/docs/ai/external-agents

---

## 17. Leads not chased

- **Cursor CLI ACP doc.** `cursor.com/docs/cli/acp` returns HTTP 302 to
  `docs.grok.com/build/cli/headless-scripting` as of 2026-12-12. The redirect may be a
  site migration, or a docs move. I used the registry and acpx commands instead. Verify
  `cursor-agent acp` against a live Cursor install before shipping.
- **Antigravity packaging.** Three different entry points appear in three sources:
  `antigravity acp --process-per-session` (registry), `agy acp` (Obsidian preset),
  `agy_acp_server.par` (acpx). I did not resolve which one is current.
- **siGit argument shape.** The registry binary `cmd` has no args while the docs say
  `--acp`. Not tested.
- **Muse Code, DimCode, Kimchi, Corust, Nova, Harn, Cortex, Bob.** Registry entries only.
  No independent confirmation that the commands work, and no quota information.
- **fast-agent package name.** `uvx fast-agent-acp` (registry) against
  `uvx fast-agent-mcp acp` (acpx). One of these is stale.
- **Kiro `kiro-cli-chat`.** acpx uses it, everyone else uses `kiro-cli`. Likely an older
  binary name, not verified.
- **Go SDK choice.** Seven Go implementations exist. I did not evaluate which is
  maintained, which covers v2, or which is used in production. `coder/acp-go-sdk` looks
  most likely.
- **JetBrains AIR internals.** The client is closed source. Everything about AIR comes
  from adapter docs (`docs/air-extensions.md`), the JetBrains help page, and the v2
  announcement.
- **Remote and hosted ACP.** The HTTP and WebSocket transport is Draft. Several clients
  already bridge stdio agents over WebSocket or HTTP (`acp_rpc_bridge`, ACP Remote,
  acpx queue IPC). I did not test any of them.
- **Quota RFD implementation coverage.** Only `codex-acp` is confirmed. Others may
  implement `quota/status` without documenting it. A capability dump of every installed
  agent would settle it.
- **A2A and AG-UI bridges.** `a2acode` and `acp-to-agui` exist. Out of scope here.
- **`session/fork` and `session/rewind`.** Both are Draft or adapter-specific. OpenCode
  advertises `session/fork`. Not tested.
- **Whether any agent honours `systemPrompt` in `override` mode.** Advertised by
  `codex-acp` and `claude-agent-acp`; I did not see a behavioural test.

---

## 18. What this means for the product

ACP is the right spine for freecode, with three hard constraints.

1. **Route at the agent level, not the model level.** ACP does not let you pick a
   provider or a base URL. It lets you pick an agent, a session, a model value that the
   agent exposes, and a mode. If you want to drive a free OpenAI-compatible endpoint, you
   configure the agent around ACP, or you use an agent that already speaks to that
   endpoint. The Draft `providers/*` RFD would fix this. It is not ready.

2. **Build the quota classifier as a first-class subsystem.** It is not one field. It is
   `-32003` with `resetsAt`, `_meta["opencode/retry"]` with `status: 429`, error `data`
   with `retryAfterMs`, `usage_update` for context pressure, stderr text, and one
   verified stable message prefix per agent. Keep a confidence level per signal, and
   never let a low-confidence text match authorise a long cooldown.

3. **Treat every agent as an unreliable narrator of its own success.** codex-acp reports
   an overloaded backend as `end_turn` for generic clients. claude-agent-acp can hang on
   `session/new`. Cancellation can be dropped. The supervisor must have an independent
   definition of success: exit code plus a stop reason plus a check that the expected
   artifact changed, or an explicit assertion from the task.
