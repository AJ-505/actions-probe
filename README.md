# freecode

One CLI that keeps you coding on free AI models. freecode routes each task to the best free lane, watches every free bucket, and hands work to the next lane when one runs out.

A lane is a tool, a model, and a bucket of free usage. For example: OpenCode Zen with DeepSeek V4.1 Flash, NVIDIA NIM with Kimi K3.1 Pro, or Groq with Qwen3.8 27B.

## What works today

- **Interactive TUI.** Run `freecode` with no arguments to open a full-screen terminal UI. The home screen shows the freecode robot, a composer, and your three most recent sessions. A task replaces the home screen with a transcript that streams agent text, reasoning traces, tool calls, routes, handoffs, and a receipt for each turn. Consecutive reasoning and tool calls collapse into compact activity summaries like `+ 1 command, 1 thought`; click a summary to expand or collapse it, while prose, errors, warnings, handoffs, and receipts stay visible. The working spinner, lane, elapsed time, and `esc stop` hint share one line in the bottom bar, so they never take a row from the transcript. Press F2, or run `freecode --tty`, for a compact TTY mode with no hero and no backgrounds. The bottom bar shows the ready provider count, the tokens used, and the estimated paid API cost saved (`$0.00 saved`). Drag the mouse over the screen to select text and copy it on release. Ctrl+Y, `/copy`, and `/copy all` copy the last response or the full transcript through OSC 52 and native clipboard tools.
- **Router.** Value is quality times health, minus bucket price, switch cost, and a speed penalty. Bucket price rises when a bucket will not last until its reset. The current lane stays unless a new lane wins by 3 points.
- **Tier list.** `freecode tiers` and `/tiers` show the S, A, and low model tiers. S is Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, and DeepSeek V4.1 Flash. A is Grok 4.7, Gemini 3.8 Flash, and Qwen 3.8. Low is Gemini 4 Hydrogen and everything else. The user order Sonnet 5.5 > GLM 5.4 > Grok 4.7 > Gemini 3.8 Flash > Qwen 3.8 > Gemini 4 Hydrogen (last resort) is enforced in models, tiers, and routing.
- **Session loop.** Runs OpenCode and ACP agents, classifies failures, marks a spent bucket until reset, opens a circuit breaker, and hands off with a context packet.
- **Handoff packet.** Carries the task, steps, failures, git status, diff, and the last agent message. It budgets the packet to 40 KB or 22 KB for small-context targets and redacts keys.
- **State.** A SQLite ledger stores bucket use, spent marks, lane health, breakers, sessions, and the event journal.
- **CLI commands.** `tui` (default), `run`, `setup`, `status`, `route`, `tiers`, `models`, `sim`, `doctor`, and `history`.
- **Setup.** Installs OpenCode and the free CLI agents (Antigravity CLI, Grok Build, Copilot CLI), opens each provider key page, checks the key, stores it in OpenCode, writes the NVIDIA NIM and Groq provider blocks when needed, and adds the `fcode` alias plus PATH block to `.bashrc` and `.zshrc`.
- **Scoring view.** The TUI `/models` and `/scoring` commands show the ranked models and any model block breakdown. `freecode models add` adds or replaces models; `freecode models remove` removes models you added.
- **Startup budget.** The compiled binary must start a command in under 250 ms. Tests measure wall time, p90, and CPU time for every command.

## Build and install

freecode ships as one native binary. You do not need Node or Bun to run it. Development and tests need Node 24.7 or newer. The build uses Bun.

Run `pnpm install` before the first build. The host build writes `dist/freecode` on Linux and macOS, and `dist/freecode.exe` on Windows.

### Linux

```bash
pnpm install
pnpm build
install -m 755 dist/freecode ~/.local/bin/freecode
```

### macOS

```bash
pnpm install
pnpm build
install -m 755 dist/freecode /usr/local/bin/freecode
```

### Windows

```powershell
pnpm install
pnpm build
New-Item -ItemType Directory -Force "$env:USERPROFILE\.local\bin" | Out-Null
Copy-Item dist\freecode.exe "$env:USERPROFILE\.local\bin\freecode.exe"
```

Add `%USERPROFILE%\.local\bin` to your `Path` if it is not there yet. Windows resolves the `freecode` command to `freecode.exe` through `PATHEXT`.

### Cross-compile

| Script                 | Target                | Output                                   |
| ---------------------- | --------------------- | ---------------------------------------- |
| `pnpm build:win`       | Windows x64           | `dist/freecode.exe`                      |
| `pnpm build:win:arm`   | Windows arm64         | `dist/freecode-windows-arm64.exe`        |
| `pnpm build:mac`       | macOS Intel x64       | `dist/freecode-darwin-x64`               |
| `pnpm build:mac:arm`   | macOS Apple silicon   | `dist/freecode-darwin-arm64`             |
| `pnpm build:linux`     | Linux x64             | `dist/freecode-linux-x64`                |
| `pnpm build:linux:arm` | Linux arm64           | `dist/freecode-linux-arm64`              |

Run `pnpm build` on the host to build `dist/freecode` or `dist/freecode.exe`, then run `pnpm link --global` to install the `freecode` launcher. The launcher starts the host binary and needs Node. The direct binary install above does not need Node.

## Quick start

```bash
freecode setup
freecode doctor
freecode
```

Guided setup is safe to run again. It does not ask for a key when a provider is already connected.

## Tier list and model selection

The model tier list comes from real-work user judgment, not from benchmark sums alone.

| Tier | Models                                                         | Bonus |
| ---- | -------------------------------------------------------------- | ----: |
| S    | Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, DeepSeek V4.1 Flash |  +100 |
| A    | Grok 4.7, Gemini 3.8 Flash, Qwen 3.8                           |   +50 |
| low  | Gemini 4 Hydrogen (last resort), everything else               |    +0 |

The authoritative user order is Claude Sonnet 5.5 > GLM 5.4 > Grok 4.7 > Gemini 3.8 Flash > Qwen 3.8 > Gemini 4 Hydrogen, far below the others and last resort only. The earlier S-tier Kimi K3.1 Pro and DeepSeek V4.1 Flash stay S-tier strong and default lanes. Tiers and gates keep the six-model order: Sonnet 5.5 uses a full gate, GLM 5.4 ranks above Grok 4.7, Grok 4.7 and Gemini 3.8 Flash use full gates, Qwen 3.8 is A-tier above Hydrogen, and Gemini 4 Hydrogen is low-tier with gate 0.35, which drops its routable score below Qwen 3.8 and below every role floor.

The tier bonus is added to each model's base routable score. Role filters, readiness, terms, floors, health, and bucket prices still apply. Role floors use base routable plus the tier bonus. A lane is skipped when its role does not match, it is not ready, its terms are not accepted, its breaker is open, its effective quality is below the role floor, or its bucket is spent.

```text
V = (base routable + tier bonus) * H - sum(bucket price) - switch cost - speed penalty
speed penalty = speedWeight * (1 - lane.speed)
```

- `lane.speed` is stored in `catalog/lanes.json` from 0 (slow) to 1 (fast).
- `speedWeight` defaults to 15. Set `speedWeight: 0` in `settings.json` to rank only by tier and base quality.
- Kimi K3.1 Pro has `speed: 0.1`, so its penalty is 13.5 points. DeepSeek V4.1 Flash has `speed: 0.8`, so its penalty is 3 points. Muse Ember has `speed: 1.0`, so its penalty is 0. Groq Qwen3.8 27B has `speed: 0.9`.
- S-tier lanes stay ahead of the A and low tiers. Inside S, faster DeepSeek normally wins first and Kimi stays as the S-tier fallback. In A, Grok 4.7 ranks above Gemini 3.8 Flash, which ranks above Qwen 3.8. Low-tier fast lanes do not jump over S or A.
- The Qwen 3.8 lane (`groq-qwen`) uses the Groq free plane with `qwen/qwen3.8-27b`: 10 requests a minute and 100 requests a day. Run `freecode setup groq` to connect it.
- The GLM 5.4 lane (`glm-5.4`) is a disabled scaffold. There is no durable free API or CLI route as of 2026-12-15: CCode Free and TheGitAI Free use unpublished CLI quotas, the Z.ai free API serves only GLM 4.7 Flash, and ZCode Start Plan forbids third-party routing. It stays turned off and uses a pending provider so it cannot spend paid credits.
- Run `freecode tiers` or `/tiers` in the TUI to see the current table with base scores, tier bonuses, penalties, scores, and readiness.

## Commands

| Command                       | What it does                                                         |
| ----------------------------- | -------------------------------------------------------------------- |
| `freecode`                    | Open the interactive TUI.                                            |
| `freecode tui`                | Open the interactive TUI explicitly.                                 |
| `freecode --tty`              | Open the TUI in compact TTY mode. Same as `freecode tui --tty`.      |
| `freecode "<task>"`           | Run one task. Same as `freecode run "<task>"`.                       |
| `freecode setup`              | Guided setup for OpenCode and free provider keys.                    |
| `freecode setup opencode`     | Install OpenCode if it is missing.                                   |
| `freecode setup nim`          | Connect NVIDIA NIM.                                                  |
| `freecode setup openrouter`   | Connect OpenRouter free models.                                      |
| `freecode setup gemini`       | Connect the Google Gemini API free tier.                             |
| `freecode setup groq`         | Connect the Groq free plan for Qwen3.8 27B.                          |
| `freecode setup acp`          | Show install notes for ACP agents.                                   |
| `freecode setup status`       | Check which lanes are ready.                                         |
| `freecode run --review`       | Ask a model from another family to review the result.                |
| `freecode run --dry`          | Show the route without calling a model.                              |
| `freecode status`             | Show every lane, its bucket, its health, and the pick for each role. |
| `freecode route`              | Explain one routing decision and its bucket prices.                  |
| `freecode tiers`              | Show the model tier list, bonuses, and speed penalties.              |
| `freecode models`             | List every scored model.                                             |
| `freecode models show <id>`   | Show how one score is built.                                         |
| `freecode models add`         | Add or replace a model from flags or a JSON file.                    |
| `freecode models remove <id>` | Remove a model you added.                                            |
| `freecode sim`                | Simulate a work day of routing, with optional outages.               |
| `freecode doctor`             | Check OpenCode, keys, catalog, state, and lanes.                     |
| `freecode history`            | List sessions or show the journal of one session.                    |

## TUI commands

Inside the TUI, press Enter to send. Ctrl+J inserts a newline. Paste is bracketed. Up and Down browse prompt history, and in a multi-line draft they move between lines until the first line opens history. Browsing history preserves your draft and restores its cursor.

| Key                              | What it does                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| F2                               | Switch between Fullscreen and TTY. The transcript stays.                              |
| Tab                              | Cycle the route for this session: auto, then each ready lane.                         |
| Ctrl+R                           | Open recent sessions. Enter loads one.                                                |
| Ctrl+K                           | Open the command palette.                                                             |
| Ctrl+Y                           | Copy the last assistant response.                                                     |
| `?` (on an empty prompt) or F1   | Show keys and commands.                                                               |
| `@`                              | Pick a file at the start of a token or after whitespace. Cancel keeps what you typed. |
| Mouse drag                       | Select text on screen and copy it on release.                                         |
| Mouse wheel, Page Up/Down        | Scroll the transcript.                                                                |
| Shift, Alt, or Ctrl with Up/Down | Scroll three lines.                                                                   |
| End                              | Go back to the bottom and move to the end of the input line.                          |
| Escape                           | Clear the selection; then go back to the bottom, stop the turn, or clear the draft.   |
| Escape or Ctrl+C                 | Stop a turn. Ctrl+C copies a selection, and on an empty prompt quits.                 |

Unhandled Alt+key combinations are ignored, so they never act as a bare Escape. While you are scrolled back, the bottom bar shows `↑ N lines` and resizing or streaming output keeps your reading position. While a turn runs, the bottom bar shows the working spinner, lane, elapsed seconds, and an `esc stop` hint on one line. While stopping, it shows `Stopping · killing process`.

Each turn reports its uncached input, cache reads, and output tokens. ACP agents do not report tokens, so their turns add nothing.

| Command                | What it does                                                           |
| ---------------------- | ---------------------------------------------------------------------- |
| `/help`                | Show the keys and the command list.                                    |
| `/status`              | Show lanes, buckets, health, and picks for each role.                  |
| `/route [role]`        | Show a routing decision for execute, review, or helper.                |
| `/models [id]`         | Show the model ranking, or one model block breakdown.                  |
| `/scoring [id]`        | Same as `/models`.                                                     |
| `/tiers`               | Show the model tier list, bonuses, and speed penalties.                |
| `/thinking`            | Cycle reasoning traces: grouped, hidden, then expanded.                |
| `/lanes`               | Show lane ids, models, roles, and readiness.                           |
| `/pin <lane-id>`       | Pin the router to one lane.                                            |
| `/unpin`               | Clear the lane pin.                                                    |
| `/history [id]`        | Show recent sessions or one session journal.                           |
| `/sessions`            | List recent sessions to resume.                                        |
| `/resume [id]`         | Load a session and continue its context. No id opens a list.           |
| `/cd <dir>`            | Change the working directory. `~` and `~/...` expand to your home.     |
| `/clear`               | Clear the transcript and conversation context.                         |
| `/copy [all\|last\|n]` | Copy the last response, the nth-last response, or the full transcript. |
| `/setup`               | Show provider setup commands.                                          |
| `/quit`                | Leave the TUI.                                                         |

## Where files live

- `~/.config/freecode/models.json`: models you added.
- `~/.config/freecode/lanes.json`: optional lane catalog override.
- `~/.config/freecode/settings.json`: optional settings, such as work hours, supervised mode, disabled lanes, and pinned lane.
- `~/.local/share/freecode/freecode.db`: SQLite state, sessions, and journal.
- `~/.local/share/freecode/opencode-credentials.txt`: cached provider names from `opencode auth list`. It holds no keys.
- OpenCode keeps keys in its own store. freecode never writes a key to its own files.

## Architecture

The source uses strict layers. The guard enforces them.

| Layer         | Owns                                                                     |
| ------------- | ------------------------------------------------------------------------ |
| `src/core`    | Result type, small schemas, JSON helpers. No Node imports.               |
| `src/catalog` | Schemas for models, scoring, lanes, and settings.                        |
| `src/engine`  | Scoring, routing, work calendar, simulation. Pure functions.             |
| `src/state`   | SQLite store, catalog merge, settings, world snapshot.                   |
| `src/drivers` | OpenCode and ACP drivers, process supervisor, failure classifier.        |
| `src/handoff` | Git snapshot and context packet.                                         |
| `src/setup`   | Readiness, OpenCode install, key storage, provider checks, config merge. |
| `src/session` | The session loop, handoff, retry, and breakers.                          |
| `src/cli`     | Commands, interactive TUI, prompts, table output, lazy entry.            |

Data files are in `catalog/`. Built-in scores are precomputed into `src/state/builtin-scores.ts` for fast startup. After you change `catalog/models.json` or `catalog/scoring.json`, run `pnpm scores:generate`. Research and source notes are in `research/`. Setup documentation is in `docs/setup/README.md`.

## Rules enforced by tests and lint

- `src/cli/main.ts` loads commands lazily. Only `version.ts` is a static import.
- The startup test fails when a command misses its budget or a help command has no probe. It skips timing probes when host load is above one runnable task per core, because timings are not meaningful on a contended machine.
- The guard bans comments, throw and catch in most modules, module cycles, classes, enums, and cross-layer imports. Two allow-list entries exist for real OS error boundaries in `store.ts` and `process.ts`.
- The precomputed built-in scores must match the engine. A test fails if they drift.
- The compiled binary must contain the catalog. Tests run against the compiled binary for startup checks.

## Development

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
pnpm test:startup
pnpm scores:generate
```

`pnpm gates` runs all of these in order.
