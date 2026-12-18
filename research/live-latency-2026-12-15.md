# Live lane latency test, 2026-12-15

Method: one prompt, no tools: `Reply with exactly: OK. Do not use any tools.` Run through freecode's lane drivers with real accounts and keys on this machine. Two sequential trials per ready lane. Wall time includes harness startup, model latency, reasoning, and output. `agy` was driven through the headless JSON driver. Machine load was shared with other sessions, so treat wall times as real-world samples, not a controlled benchmark.

| Lane | Model | Trial 1 | Trial 2 | Median | Notes |
|---|---|---:|---:|---:|---|
| `zen-deepseek` | DeepSeek V4.1 Flash | 25.0 s | 14.1 s | 19.6 s | 196 and 14 output tokens; reasoning traces seen |
| `zen-muse` | Muse Ember 1.1 | 53.6 s | 10.9 s | 32.3 s | Cold first call slow, warm second call 10.9 s |
| `openrouter-muse` | Muse Ember 1.1 | 14.2 s | 12.7 s | 13.5 s | Steady; no reasoning trace in probe |
| `nim-kimi` | Kimi K3.1 Pro | 102.7 s | 47.2 s | 75.0 s | Slowest; first text at 101.6 s and 46.4 s |
| `antigravity-hydrogen` | Gemini 4 Hydrogen | 20.1 s | 19.5 s | 19.8 s | Headless `agy --print --output-format json`; a direct manual probe earlier took 11.6 s with internal `duration_seconds` 3.18 s |
| `copilot-free` | Claude Sonnet 5.5 (auto) | 29.6 s | 26.7 s | 28.2 s | ACP; usage counters were zero |
| `gemini-flash` | Gemini 3.8 Flash | skipped | skipped | n/a | No Google API key in OpenCode |
| `gemini-hydrogen` | Gemini 4 Hydrogen API | skipped | skipped | n/a | No Google API key in OpenCode |
| `grok-build` | Grok 4.7 | skipped | skipped | n/a | `grok` CLI is not installed |

Result observed during testing: Kimi K3.1 Pro's short no-tool turn was 75 s median, about 4x slower than DeepSeek V4.1 Flash at 19.6 s median and about 3.8x slower than Gemini 4 Hydrogen on Antigravity at 19.8 s median. This confirms the speed penalty default while S-tier quality keeps Kimi above A and low tiers.

Also found and fixed: the installed `agy` 1.1.23 does not accept `agy acp`. The Antigravity lane now uses a headless JSON driver.
