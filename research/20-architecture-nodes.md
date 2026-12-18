# freecode architecture nodes (for you to design)

This file lists the parts that freecode must have, and the decisions each part needs.
It does not choose for you. Each node has: what it owns, the decisions, and the facts from
the research that limit the choice. File numbers point to the research files.

Data flows down the list: inputs, state, decide, act, recover, face.

---

## A. Inputs

### 1. Lane catalog and discovery
Owns: the list of lanes (surface, tool, model), the buckets each lane draws from, the
adapter for each tool, and the score of each model.

Decide:
- Where the catalog lives: shipped in the binary, a signed remote feed, or both.
- How often discovery runs: at start, per task, per hour.
- What a new free model must pass before the router may use it (canary task, floor).

Facts:
- Free tiers die often: Gemini CLI free (2026-06-18), Amp Free (2026-02-11), GitHub Models
  (2026-07-30), Cerebras free. Antigravity removed 4 free models on 2026-11-30. (14, 15, 18)
- Live sources exist: `opencode.ai/zen/v1/models` (11 free ids today), OpenRouter
  `/api/v1/models` (price 0), `integrate.api.nvidia.com/v1/models` (33 ids, no key needed),
  `opencode models`. (13)
- Stealth models (Big Pickle, Iceman, Muse Ember) change behind one name. (10, 16)

### 2. Accounts and credentials
Owns: which free accounts the user has, how each tool logs in, where secrets live.

Decide:
- Does freecode ever hold a token, or does each tool keep its own login.
- Guided login flow per tool, and how to show which lanes are not set up.
- OS keychain or files.

Facts:
- One person, own accounts only. No pooling, no rotation, no shared gateway (AMD terms,
  Antigravity terms, Kiro FAQ). (13)
- Antigravity forbids extracting its OAuth token. Drive `agy` itself. (14)
- Signup cost differs: Zen needs nothing; NIM, OpenRouter, Gemini API need email; AMD needs
  phone and ID; Google AI Studio may need a phone. (15)

### 3. Policy profile (ToS and privacy)
Owns: per-lane flags and the user's opt-ins.

Decide:
- Which flags exist: trains on prompts, logs prompts, country limits, VPN limits, phone/ID,
  "prototype only" terms, grey ToS.
- Default on or off for each flag, and how the user sees it.

Facts:
- Trains or may train: Gemini API free tier, FreeBuff, freecode.sh, OpenRouter free upstreams,
  AMD logs prompts. (13, 15)
- FreeBuff full access only in 24 countries, limited mode elsewhere or on VPN. (13)
- NIM: "free to prototype with". Kiro: ACP IDEs yes, "third-party automation harnesses" no. (13)

---

## B. State

### 4. Bucket ledger
Owns: for each bucket, unit, capacity, remaining, window type, next reset, and confidence.

Decide:
- The unit model: requests, tokens, weighted tokens, credits, percent, dollars.
- Source of truth order: response headers, tool usage command, ACP `quota/status`, own counter,
  prior estimate.
- How to learn an unknown capacity (for example, percent delta per request on `agy usage --json`).
- Storage (SQLite is the obvious fit) and whether two freecode processes can share it.

Facts:
- Zen free: about 219 requests, about $0.18 at the paid price, reset pointed at 00:50 UTC. We do
  not know if the cap counts requests, tokens or dollars. (00, 13)
- Antigravity has a weekly AND a 5-hour quota, weighted by token, with multipliers that changed
  between versions (issue #1890). (18)
- Groq counts cached tokens as free; Gemini counts thinking tokens; most count total input. (15)
- Google hides free limits behind sign-in. (15)

### 5. Quality table and local feedback
Owns: score per model per role, floors, and what the user's own runs teach.

Decide:
- Global table only, or blend with local results (tests passed, edits reverted, user undo).
- How a stealth model change is detected (score drop, different output style, new id).

Facts:
- File 16 gives 40 models. Floors: 42 supervised, 50 unattended, 65 planning. Tool Use under
  1,000 blocks unattended work (GLM 5.3 Flash). (16)
- Benchmarks go stale: SWE-bench and Aider Polyglot have no 2026 entries. (16)

### 6. Health tracker
Owns: success rate, latency, error mix per lane, circuit breakers.

Decide: window size, breaker open time, and whether health is per model or per lane.

### 7. Event journal (the canonical history)
Owns: an append-only record of every user message, agent message, tool call, command,
exit code, file change and decision, across all tools.

Decide:
- freecode owns the history, or each tool owns its own and freecode reads it.
- The event schema (one schema for ACP updates, stream-json events and raw API turns).
- Retention and redaction.

Facts:
- No prior art handles a source that died from quota. The packet must be built from freecode's
  own record, without a model call. (17)
- T3 Code keeps such a record and replays from it. (17, summary)

---

## C. Decide

### 8. Router
Owns: the formula in `19-routing-formula-draft.md`.

Decide:
- Constants: P0, k, switch margin, floors, the work calendar.
- Whether the user can pin a lane, ban a lane, or set "quality first" vs "last all day".
- How to replay old journals to tune constants offline.

### 9. Task model and decision points
Owns: what a "task" is, and where switching is allowed.

Decide:
- Task boundary signals: new user message, plan step done, tests green, agent `end_turn`.
- Is a mid-task switch allowed on a hard failure only, or also on a big score gap.

Facts:
- A cold cache costs up to 8.9x a warm turn on Antigravity. Every switch pays it. (18)

### 10. Roles
Owns: plan, execute, review, helper, and who may fill each.

Decide:
- Is planning a separate agent session, or a prompt inside the executor.
- Review always, or only on risky diffs.
- Reviewer must be a different family from the executor: hard rule or weight.

Facts: planner Hydrogen, executor Kimi K3.1 Pro or DeepSeek V4.1 Flash, reviewer Gemini 3.8 Flash
or a different family. Do not plan with DeepSeek V4.1 Flash. (16)

---

## D. Act

### 11. Surface drivers
Owns: one driver per surface.

Decide:
- Driver interface: what every driver must report (events, usage, model id, quota errors).
- Capability flags, like T3 Code's adapter flags (can take a handoff, max handoff size,
  delta handoff support).

Facts:
- ACP: Antigravity (`agy acp`), Grok Build, Copilot CLI, Kiro, Cline, Mistral Vibe, OpenCode,
  Goose. (14, 07)
- Headless only: Qoder (`--output-format stream-json`), FreeBuff (SDK, CLI flag unverified). (14)
- TUI only: Clixad. (14)
- API only: NIM, Gemini API, OpenRouter, AMD, Groq. (15)

### 12. Agent loop for API lanes
Owns: the loop that turns a raw model API into a coding agent.

Decide:
- Write your own loop, or run an open engine (OpenCode, Pi, Goose) with a custom provider and
  drive it over ACP.
- If you borrow: which engine, and how you keep its prompt prefix small.

Facts:
- Base prefix size eats free quota: Antigravity sends about 16.8K tokens of prefix per turn. (18)
- OpenCode already speaks ACP and takes any OpenAI-compatible base URL. (06, 07)

### 13. Process supervisor
Owns: spawn, kill trees, timeouts, restarts, memory caps, concurrency.

Facts: see file 08. Parallel lanes share one bucket: 12 lanes spent the Zen bucket in 31 minutes. (00)

### 14. Permissions and sandbox
Owns: one permission policy for tools that each have their own approval model.

Decide: auto-approve list, deny list, how ACP `session/request_permission` maps to it.

Facts: Antigravity, Qoder, Mistral Vibe and Factory Droid deny tools in headless mode and still
exit 0. (14)

---

## E. Recover

### 15. Failure classifier
Owns: mapping raw signals to the five shapes (spent, rate limit, capacity, downgrade, auth).

Decide: a signal table per lane, kept as data with recorded fixtures.

Facts: exact strings and codes in files 09 and 00. ACP draft `-32003` and `quota/status`. (07)

### 16. Handoff builder
Owns: the packet the next lane gets.

Decide:
- Packet tiers and budgets per target context size.
- When an LLM summary is allowed, and which bucket pays for it.
- Delta handoff when the target saw part of the history before.

Facts: file 17 section 5.3 gives a 13-field packet (fields 0 to 12), 40 KB standard, 22 KB tight, and a 5-step decision rule
(mechanical replay, manifest, git diff, anchored summary, salvage).

### 17. Recovery server
Owns: an MCP server that freecode exposes to every agent, so the agent can read omitted
history on demand (T3 Code's `t3_thread_read` idea).

Decide: tools to expose, size caps, and whether every lane can mount MCP.

### 18. Side-effect verification and checkpoints
Owns: git snapshots at every switch, diff checks, test runs.

Decide: commit, stash, or shadow worktree for checkpoints; what counts as "task done".

Facts: agents report capacity errors as `end_turn` and deny tools while they exit 0. (09, 14)

---

## F. Face

### 19. Front door
Decide:
- CLI and TUI only, or also an ACP agent server so Zed, JetBrains and T3 Code can use freecode
  as one agent.
- What the user sees at a switch (model name, score, reason).

### 20. Observability
Decide: a quota dashboard, "which model now", a daily report of quality and capacity used.

### 21. Updates
Decide: how catalog and adapter fixes reach users fast, without a full release.

### 22. Test harness
Decide: fake ACP agents, recorded error fixtures per lane, a replay of a real day, and chaos
tests (kill a lane mid-task).

### 23. Name
Fact: `freecode.sh` exists, sponsor-funded, and its npm package installs a `freecode` binary. (13)
