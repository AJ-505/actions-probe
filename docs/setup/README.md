# freecode setup guide

This guide covers every setup step, what each step writes to disk, and how to undo it.

## 1. Install the freecode binary

Build from source:

```bash
pnpm install
pnpm build
install -m 755 dist/freecode ~/.local/bin/freecode
```

On Windows, copy `dist\freecode.exe` to `%USERPROFILE%\.local\bin\freecode.exe`, then add that folder to `Path`.

The binary is self-contained. It includes the lane catalog, model catalog, scoring config, and interactive TUI.

Check the install:

```bash
freecode --version
freecode --help
```

## 2. Run guided setup

```bash
freecode setup
```

The wizard has five steps.

### Step 1: OpenCode

OpenCode is the main harness. It provides the no-account Zen free models and it accepts the free API providers as custom or built-in providers.

- If `opencode` is on PATH, or in `~/.opencode/bin`, freecode shows the version and skips the install.
- If OpenCode is missing, freecode offers to install it.
- Linux and macOS use the official installer: `curl -fsSL https://opencode.ai/v2/install | bash`.
- Windows downloads the official standalone zip, unpacks it to `%USERPROFILE%\.opencode\bin`, and adds that folder to the user PATH.
- Use `freecode setup opencode` to do this step alone.
- Use `--yes` to allow the install without the question.

OpenCode installs to `~/.opencode/bin/opencode` on Linux and macOS. freecode also looks there when PATH has not reloaded yet. Open a new terminal before running `opencode` directly.

### Step 2: Free providers

The wizard offers four providers. Each provider flow does the same four things.

1. It shows the key page and opens it in your browser. Use `--no-open` to skip the browser.
2. It asks for the key with hidden input. If you leave the input empty, it reads the clipboard.
3. It checks the key with the provider. It does not store a key that the provider refuses.
4. It stores the key in OpenCode with `opencode auth import`. The key does not go into freecode files.

For scripts, read the key from stdin so it does not appear in shell history:

```bash
printf '%s' "$MY_KEY" | freecode setup nim --key-stdin
```

Read the key from the clipboard:

```bash
freecode setup openrouter --from-clipboard
```

#### NVIDIA NIM

```bash
freecode setup nim
```

- Key page: `https://build.nvidia.com/settings/api-keys`
- Key starts with `nvapi-`.
- Check call: one short request to `moonshotai/kimi-k3.1-pro`.
- freecode adds a `provider.nvidia` block to `~/.config/opencode/opencode.json` when it is missing. It keeps all existing fields, providers, options, and models.
- Models added when missing: Kimi K3.1 Pro, GLM 5.3 Flash, and MiniMax M3.1 Flash.
- Backup of an existing config: `~/.config/opencode/opencode.json.bak-freecode`.
- For every provider, when `OPENCODE_CONFIG_DIR` is set, freecode writes to `$OPENCODE_CONFIG_DIR/opencode.json`. When `OPENCODE_CONFIG` is set, it writes to that file.
- Lanes enabled: `nim-kimi`.

#### OpenRouter

```bash
freecode setup openrouter
```

- Key page: `https://openrouter.ai/settings/keys`
- Key starts with `sk-or-`.
- Check call: `GET https://openrouter.ai/api/v1/key`.
- Lanes enabled: `openrouter-muse` with the free Muse Ember model.
- OpenRouter free models may train on prompts. The catalog marks `trainsOnPrompts: true`. The default policy allows this. Set `allowTraining: false` in settings to exclude them.

#### Google Gemini API

```bash
freecode setup gemini
```

- Key page: `https://aistudio.google.com/apikey`
- Key starts with `AIza`.
- Check call: `GET https://generativelanguage.googleapis.com/v1beta/models?pageSize=1`.
- Lanes enabled: `gemini-flash` and `gemini-hydrogen`.
- Gemini 4 Hydrogen is demoted to last resort only. Its gate of 0.35 puts it below Qwen 3.8 and below every role floor, so the router does not pick it.
- The free tier trains on prompts. Set `allowTraining: false` in settings to exclude it.

#### Groq

```bash
freecode setup groq
```

- Key page: `https://console.groq.com/keys`
- Key starts with `gsk_`.
- Check call: `GET https://api.groq.com/openai/v1/models`.
- freecode adds a `provider.groq` block to `~/.config/opencode/opencode.json` with base URL `https://api.groq.com/openai/v1` and a strict free-model allowlist: `qwen/qwen3.8-27b` only.
- Backup of an existing config: `~/.config/opencode/opencode.json.bak-freecode`.
- Lane enabled: `groq-qwen`, Qwen3.8 27B on the Groq free plan. Published limits are 10 requests a minute, 100 requests a day, 8K tokens a minute, and 200K tokens a day. Keep reasoning effort capped.
- The lane is marked as not training on prompts in the catalog. Prompts still go to Groq under its data policy.

#### Providers without a durable free route

GLM 5.4 has no durable free API or CLI route as of 2026-12-15. CCode Free and TheGitAI Free offer it through unpublished CLI quotas, the Z.ai free API serves only GLM 4.7 Flash, and ZCode Start Plan forbids third-party routing. The `glm-5.4` lane is therefore a disabled scaffold with a pending provider and a dedicated pending bucket. It cannot be routed or spend paid credits.

### Step 3: CLI agents

The wizard installs the free CLI agents that power the other lanes:

- Antigravity CLI (`agy`) for Gemini 4 Hydrogen.
- Grok Build (`grok`) for Grok 4.7.
- GitHub Copilot CLI (`copilot`) for Copilot Free.

For each tool, setup checks PATH and `~/.local/bin`. If it is missing, setup offers to run the official installer. On Windows it uses the PowerShell or winget plan shown by `freecode setup acp`. `--yes` installs missing agents without questions. Each agent uses its own sign-in: run `agy`, `grok`, or `copilot` once after install. Use `freecode setup agents` to run this step alone, or `freecode setup grok`, `setup antigravity`, and `setup copilot` for one tool.

### Step 4: Shell alias

Setup writes a managed block to `~/.bashrc` and `~/.zshrc` on Linux and macOS:

```bash
# >>> freecode >>>
export PATH="$HOME/.local/bin:$HOME/.opencode/bin:$PATH"
alias fcode='freecode'
# <<< freecode <<<
```

On Windows it writes the PowerShell form to the PowerShell profile files:

```powershell
# >>> freecode >>>
$env:Path = "$HOME/.local/bin;$HOME/.opencode/bin;$env:Path"
Set-Alias fcode freecode
# <<< freecode <<<
```

`fcode` opens freecode. Existing files are backed up once as `.bak-freecode`. The block is updated in place on later runs. Use `freecode setup shell` to run this step alone. Open a new shell or source the file after setup.

### Step 5: Check

The wizard prints every lane with a green or red mark and the reason. Provider accounts still need your key in Step 2; Gemini 3.8 Flash and Gemini 4 Hydrogen API become ready after `freecode setup gemini`, and the Groq Qwen3.8 27B lane becomes ready after `freecode setup groq`. The GLM 5.4 lane stays off until a verified free route exists. The wizard ends with these next commands:

```bash
freecode
freecode status
freecode run "fix the test"
freecode setup acp
```

## 3. No-account lanes

OpenCode Zen free models need no provider key and no signup. When OpenCode is installed, these lanes are ready:

- `zen-deepseek`: OpenCode Zen, DeepSeek V4.1 Flash
- `zen-muse`: OpenCode Zen, Muse Ember 1.1

Both lanes share one bucket. freecode counts them as one resource.

## 4. CLI agents and ACP

Setup installs these tools and sign-in stays with each CLI. Use `freecode setup agents` to install all missing tools or `freecode setup acp` to show the table.

| Agent              | Install                                                        | Driver command          | Lane                           |
| ------------------ | -------------------------------------------------------------- | ----------------------- | ------------------------------ |
| Antigravity CLI    | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` | `agy --print` headless  | `antigravity-hydrogen`         |
| Grok Build         | `curl -fsSL https://x.ai/cli/unified/install.sh \| bash`       | `grok agent stdio` ACP  | `grok-build`                   |
| GitHub Copilot CLI | `curl -fsSL https://gh.io/copilot-install \| bash`             | `copilot --acp --stdio` | `copilot-free`                 |
| Open Interpreter   | GitHub releases                                                | `interpreter acp`       | no lane in the default catalog |

Run `freecode setup acp` to see the same table in the terminal. `freecode setup agents` installs missing Antigravity CLI, Grok Build, and Copilot CLI tools.

Notes:

- Antigravity gives Gemini 4 Hydrogen on a free weekly bucket. The installed `agy` 1.1.23 rejects the `acp` subcommand, so freecode drives it through headless JSON with `agy --print --output-format json`. It reports usage with `agy usage --json`. Gemini 4 Hydrogen is demoted to last resort only and sits below every role floor, so it does not win plan fallback.
- Grok Build is weak in developer sentiment. The unattended floor rejects it unless you pass `--supervised` to route, or set `supervised: true` in settings.
- Copilot Free gives 50 chat requests a month and uses an auto model.
- Kiro Free is not in the default lanes. Its terms allow ACP-compatible IDEs but forbid third-party automation harnesses, so it stays out by default.
- Open Interpreter brings no free model. Use it with a key or a local model.

## 5. Store and settings

Create `~/.config/freecode/settings.json` when you want to change policy. macOS uses `~/Library/Application Support/freecode`, and Windows uses `%APPDATA%\freecode` for config and `%LOCALAPPDATA%\freecode` for data. An explicit `XDG_CONFIG_HOME` or `XDG_DATA_HOME` wins on every platform.

```json
{
  "version": 1,
  "supervised": false,
  "allowTraining": true,
  "allowGrey": false,
  "disabledLanes": [],
  "pinnedLane": null,
  "executePace": 40,
  "speedWeight": 15,
  "calendar": {
    "days": [1, 2, 3, 4, 5],
    "startHour": 9,
    "endHour": 17,
    "utcOffsetMinutes": 0
  }
}
```

- `supervised`: lowers the execute floor from 50 to 42 and turns off unattended quality checks.
- `allowTraining`: allow lanes whose provider trains on prompts.
- `allowGrey`: allow lanes with unclear terms.
- `disabledLanes`: lane ids that the router must not pick.
- `pinnedLane`: route only to this lane id.
- `executePace`: execute requests per hour used by the bucket price.
- `speedWeight`: penalty for slow lanes. Default is 15. Set 0 to rank only by tier and base quality inside a tier.
- `calendar`: work hours used to price a bucket by its time until reset.

## 6. Tier list and model selection

`freecode tiers` and the TUI `/tiers` command show the model tier list. Tiers come from real-work user judgment.

| Tier | Models                                                         | Bonus |
| ---- | -------------------------------------------------------------- | ----: |
| S    | Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, DeepSeek V4.1 Flash |  +100 |
| A    | Grok 4.7, Gemini 3.8 Flash, Qwen 3.8                           |   +50 |
| low  | Gemini 4 Hydrogen (last resort), everything else               |    +0 |

The authoritative order is Claude Sonnet 5.5 > GLM 5.4 > Grok 4.7 > Gemini 3.8 Flash > Qwen 3.8 > Gemini 4 Hydrogen, far below the others and last resort only. Kimi K3.1 Pro and DeepSeek V4.1 Flash stay S-tier strong and default lanes.

Model tiers live in `catalog/models.json`. A lane is skipped when its role does not match, it is not ready, its terms are not accepted, its breaker is open, its base score plus tier bonus is below the role floor, or its bucket is spent. Remaining lanes are ranked by value:

```text
V = (base routable + tier bonus) * H - sum(bucket price) - switch cost - speed penalty
speed penalty = speedWeight * (1 - lane.speed)
```

- The tier bonus keeps S-tier models above A-tier models and A-tier models above low-tier models while both have usable buckets.
- Claude Sonnet 5.5, Grok 4.7, Gemini 3.8 Flash, Qwen 3.8, and GLM 5.4 have full gates or S-tier bonuses that enforce their order. Gemini 4 Hydrogen has gate 0.35, below Qwen 3.8 and below every role floor.
- `freecode setup groq` enables the active Qwen 3.8 lane. GLM 5.4 stays disabled until a verified free route exists.
- `H` is lane health from 0 to 1.
- Bucket price rises as the bucket gets tight relative to its reset. An expensive bucket can send a lane below a lower tier.
- Switch cost is 0 on the current lane. It grows mid-task.
- `lane.speed` is stored in `catalog/lanes.json`. `nim-kimi` has 0.1, so its default penalty is 13.5 points. `zen-deepseek` has 0.8, so its penalty is 3. `zen-muse` and `openrouter-muse` have 1.0, so their penalty is 0.
- `speedWeight` defaults to 15. Set it to 0 to rank only by tier and base quality inside a tier.

With normal readiness, execute starts on OpenCode Zen DeepSeek V4.1 Flash (S tier, faster) and keeps Kimi K3.1 Pro (S tier, slower) next as the S-tier fallback. A-tier Gemini 3.8 Flash and Grok 4.7 come after S. Low-tier lanes stay as fallback when S and A lanes are spent or unavailable.

## 7. Adding models

From the CLI with flags:

```bash
freecode models add \
  --id my-model \
  --name "My Model" \
  --family myfamily \
  --tier low \
  --gate 0.9 \
  --metric arenaCoding=1250 \
  --metric toolUse=1150 \
  --metric sentiment=7.5
```

From a JSON file:

```bash
freecode models add --file my-model.json
```

To inspect the scoring in the TUI:

```text
freecode
/scoring
/scoring my-model
```

Saved models go to `~/.config/freecode/models.json`. Remove one with:

```bash
freecode models remove my-model
```

A new model is not routable until a lane in the catalog names it. Built-in models are in `catalog/models.json`, and scoring blocks are in `catalog/scoring.json`. After you edit either built-in file, run `pnpm scores:generate` to refresh the precomputed scores used at startup. A test fails if the precomputed scores drift from the engine.

## 8. Scoring formula

For each scoring block:

- Each metric part is normalized: anchor, percentile, or scale.
- Part weights are normalized over the measured parts of that block.
- Missing parts are dropped. If a whole block is missing, the block uses its prior and counts as unmeasured.
- The block value is the weighted mean of the normalized measured parts, from 0 to 100.

For the model:

- `score` is the weighted mean of all block values.
- `gate` is a model multiplier from 0 to 1 for access limits, such as a lottery route.
- `routable = score * gate`.
- Confidence is high with 4 or more measured blocks, medium with 3, and low with fewer.

For routing:

```text
V = (base routable + tier bonus) * H - sum(bucket price) - switch cost - speed penalty
speed penalty = speedWeight * (1 - lane.speed)
```

- `base routable` is score times gate from the five scoring blocks. The tier bonus is +100 for S, +50 for A, and +0 for low.
- `H` is the lane health, from 0 to 1.
- Bucket price is 0 when a bucket lasts until reset at the current pace. It grows as `5 * (exp(2 * (pressure - 1)) - 1)` and caps at 999. `pressure` is need per work hour divided by share per work hour.
- Switch cost is 0 on the current lane. It is 3 plus 2 at a task boundary, or 3 plus 8 mid-task.
- Speed penalty subtracts `speedWeight * (1 - lane.speed)`. The default `speedWeight` is 15, so slow Kimi K3.1 Pro loses 13.5 points and ranks behind faster DeepSeek inside S tier.
- The router picks the highest value. The current lane stays when the best lane wins by 3 points or less.
- Hard filters run first: lane enabled, role supported, model in catalog, lane ready, terms accepted, breaker closed, score above the role floor, unattended checks, and bucket not spent.

## 9. Running tasks

Run `freecode` or `fcode` with no arguments to open the interactive TUI. Type a task and press Enter. The home screen then changes to the transcript. Run `freecode --tty` to open the compact TTY mode, or press F2 inside the TUI to switch modes. The transcript stays when you switch.

Keys: Enter sends. Ctrl+J inserts a newline. Tab cycles the route for this session: auto, then each ready lane. Ctrl+R opens recent sessions. Ctrl+K opens the command palette. Ctrl+Y copies the last assistant response. `?` on an empty prompt, or F1, shows help. `@` opens a file picker and inserts the path. Escape or Ctrl+C stops a running turn. Ctrl+C copies a mouse selection, and on an empty prompt quits. Up and Down browse prompt history.

Drag the mouse over the screen to select text, and the selection copies on release. Ctrl+C copies the current selection. Escape clears it.

Scroll the transcript with the mouse wheel, Page Up/Page Down, or Shift, Alt, or Ctrl with Up/Down. While scrolled, the bottom bar shows `↑ N lines` and streaming output keeps your position. End or Escape returns to the bottom.

Consecutive reasoning and tool calls collapse into compact activity summaries such as `+ 1 command, 1 thought`. Click a summary to expand or collapse that group, or use `/thinking` for all traces. Assistant prose, errors, warnings, handoff notices, and turn receipts stay visible. While a turn runs, the bottom bar shows the working spinner, lane, elapsed seconds, and an `esc stop` hint on one line, so it takes no row from the transcript. It fits narrow terminals and `NO_COLOR` output.

The bottom bar shows the ready provider count, the tokens used in this TUI session, and the estimated paid API cost saved (`$0.00 saved`). ACP agents do not report tokens, so they add nothing.

TUI slash commands: `/help`, `/status`, `/route`, `/models`, `/scoring`, `/tiers`, `/thinking`, `/lanes`, `/pin`, `/unpin`, `/history`, `/sessions`, `/resume`, `/cd`, `/clear`, `/copy`, `/setup`, and `/quit`.

Copy text with Ctrl+Y, `/copy`, or `/copy last` for the last assistant response, `/copy <n>` for the nth-last response, and `/copy all` for the full transcript. You can also drag the mouse over any on-screen text and it copies on release. Copy writes a terminal OSC 52 sequence and also tries local clipboard tools (`wl-copy`, `xclip`, `xsel`, `pbcopy`, or `clip.exe`) using standard input, so keys never appear in command arguments.

Use Ctrl+R, `/resume`, or `/sessions` to pick a recent session, or `/resume <id>` to load one by id. The TUI loads its transcript and conversation context. New messages then continue with that context.

Use `/thinking` to cycle model reasoning traces between grouped (the default, counted inside activity summaries), hidden, and expanded (full dim italic traces and tool lines shown below the summary). OpenCode runs with `--thinking` so reasoning blocks arrive; ACP `agent_thought_chunk` updates render in the same dim italic style.

One-shot mode also works:

```bash
freecode run "add a health endpoint"
freecode run --review "fix the race in the queue"
freecode run --dry "show me the route only"
```

Flags:

- `--timeout <min>`: limit one model turn. Default 30 minutes.
- `--handoffs <n>`: maximum handoffs. Default 4.
- `--cwd <dir>`: working directory. Default is the current directory.

When a turn fails, freecode picks the failure shape and acts:

| Shape      | Action                                                                                |
| ---------- | ------------------------------------------------------------------------------------- |
| `spent`    | Mark non-minute buckets spent until reset or `retryAfterMs`, then hand off.           |
| `rate`     | Wait and retry the same lane when the wait is 20 seconds or less; otherwise pause it. |
| `capacity` | Open a breaker for 10 minutes and hand off.                                           |
| `auth`     | Open a breaker for 24 hours and hand off.                                             |
| `crash`    | Open a breaker for 10 minutes and hand off.                                           |
| `timeout`  | Stop the turn and open a breaker for 10 minutes.                                      |
| `empty`    | Treat an empty turn with no tools as a failure.                                       |
| `stopped`  | Stop cleanly without lowering lane health.                                            |

A handoff builds a packet with the task, steps, git state, changes, last message, next steps, and rules. It goes to the next lane as the prompt. Key patterns are redacted.

Stop a running task with Ctrl-C. Press Ctrl-C twice to quit at once.

## 10. Inspecting and simulating

```bash
freecode status
freecode route --role execute
freecode route --role plan --current nim-kimi --mid
freecode sim
freecode sim --all-ready --start 09:00 --hours 8
freecode sim --outage nim-kimi@11:00-13:00
freecode history
freecode history <session-id> --full
freecode doctor
```

`freecode doctor` runs a live key check with OpenCode. Other commands use the cached credential list and refresh it in the background, so they stay fast.

## 11. Undo setup

freecode keeps no provider keys of its own. To undo each part:

1. Remove the NVIDIA provider block from `~/.config/opencode/opencode.json`, or restore `~/.config/opencode/opencode.json.bak-freecode`.
2. Remove the stored provider key from OpenCode with `opencode auth logout` or the OpenCode UI.
3. Remove cached names: `rm ~/.local/share/freecode/opencode-credentials.txt`.
4. Remove freecode state: `rm -rf ~/.local/share/freecode`.
5. Remove models and settings: `rm -rf ~/.config/freecode`.
6. Remove the `# >>> freecode >>>` block from `~/.bashrc` and `~/.zshrc`, or from the PowerShell profile files on Windows, or restore their `.bak-freecode` backups.
7. Uninstall OpenCode with `opencode uninstall` when you do not want it.

The paths above are the Linux defaults. On macOS the config and data live in `~/Library/Application Support/freecode`. On Windows the config is in `%APPDATA%\freecode` and the data is in `%LOCALAPPDATA%\freecode`.

## 12. Troubleshooting

- **OpenCode not found after install:** open a new terminal, or check `~/.opencode/bin/opencode --version`. freecode looks in `~/.opencode/bin` even when PATH is stale.
- **A lane says no key in OpenCode:** run the matching `freecode setup <provider>` command, then `freecode doctor`.
- **`opencode auth list` is slow:** it starts the OpenCode service. freecode uses the cached list and refreshes it in the background.
- **A key check says the provider answered 429 or 503:** the key was accepted but the provider is busy or limited. Setup stores it because the provider did not refuse it.
- **A model scores low:** run `freecode models show <id>`, or `/scoring <id>` in the TUI, to see which blocks are missing or low.
- **Cannot scroll back:** use the mouse wheel, Page Up/Page Down, or Shift, Alt, or Ctrl with Up/Down. The bottom bar shows `↑ N lines` while scrolled. Escape or End jumps back to the bottom.
- **Copy does not reach the clipboard:** freecode writes OSC 52 to the terminal and tries local clipboard tools. Over SSH, use a terminal that accepts OSC 52. In tmux, run `tmux set -g set-clipboard on`. For local fallback, install `wl-clipboard` on Wayland or `xclip`/`xsel` on X11.
- **No colors, or wrong colors:** freecode uses truecolor when `COLORTERM` is `truecolor`, then 256 colors, then 16 colors. Set `NO_COLOR=1` to turn color off.
- **A lane says a CLI is missing:** run `freecode setup agents` or the matching `freecode setup antigravity | grok | copilot` command, then sign in with that CLI once.
