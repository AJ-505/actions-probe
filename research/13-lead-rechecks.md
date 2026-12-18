# Lead rechecks, 2026-12-12

Claims that the lead rechecked live after the user questioned them. These override the lane files.

| Claim | Verdict | Evidence |
| --- | --- | --- |
| GLM 5.3 Flash is free through a Kilo promo or Z.ai | Wrong | Kilo `GET /api/v1/models`: `z-ai/glm-5.3-flash` at $0.15 input and $0.50 output per 1M. docs.z.ai pricing: same price. "Limited-time Free" on that page is the cached-input storage column only. |
| Z.ai has free API models | True, but weak | Fully free: `GLM-4.7-Flash`, `GLM-4.5-Flash`, `GLM-4.6V-Flash`. All GLM 5.x models are paid. |
| NVIDIA NIM gives 10,000 requests a day | Not on the current FAQ | build.nvidia.com/faq: "up to 40 requests per minute (RPM) for most models, with no per-token billing" and "free to prototype with". No daily number. |
| Antigravity CLI has no free tier | Wrong | antigravity.google/pricing: "For individuals $0/month", app and CLI access, "Baseline agent quota refreshed weekly", Gemini 4 Hydrogen. |
| AMD Token Factory rules out freecode | Only a shared gateway | Terms (updated 2026-09-10): one person, one key; no proxy, gateway or aggregator for third parties; no key pooling. Intended uses include open-source development. Each user brings their own key: allowed. Prompts are logged. |
| fx (fx.sh) is a free tool | No free inference | Vercel Labs harness, Zig, v0.0.20, experimental, ACP server. Providers: Vercel AI Gateway, Google AI Ultra plan, Codex, Grok, or a custom endpoint. Vercel AI Gateway has a free tier with a monthly free credit on a subset of models; the amount is not in the docs. |
| ZCode | Different product from the Z.ai API | Zhipu desktop app, 3M tokens a day for 5 days (lane 11). Not checked live. |
| OpenCode free bucket ran out in about 2 minutes | Wrong | OpenCode DB: first success 14:28:20 UTC, first `provider.quota` 14:59:52 UTC. 219 requests, about $0.18 paid-equivalent. The 14:32 errors were `aborted`, not quota. |
| FreeBuff is free with no cap (lane 14) | Mostly true, with a contradiction | freebuff.com/free: "Free and unlimited", ads pay. llms-full.txt: "no subscription, credit card, API key or monthly cap". But its own comparison blogs say "A full day of work, every day" and "The allowance refills tomorrow", so a daily allowance exists and its size is not published. npm `freebuff` 0.2.39, MIT. |
| FreeBuff outside the 24 full-access countries | Limited mode, still useful | llms-full.txt: limited mode (other countries, or any VPN) opens DeepSeek V4.1 Flash Fast, V4.1 Flash, V4.1 Flash Efficient, Beam 1.0, Nemotron 3.5 Lightning, Glyph Cluster, Solar Pro 4, Solar Mini 4.5. Nigeria is not in the full list. "May use data for AI training." |
| Name "freecode" is free to use | No, a product with this name exists | freebuff.com llms-full.txt lists "freecode: Free and sponsor-funded, daily limit size unpublished; web, desktop and CLI on Apple silicon Macs and Windows x64". Also "free-pi" (`npx free-pi-cli@latest`), ad-supported Pi harness, daily allowance then "a slower lane", sessions may be sold. |
| freecode.sh details | Verified live | freecode.sh/how-its-free: no key, card or subscription; sign in; sponsors, "efficient models", and licensing of coding sessions to partners for training; "Free access has a daily usage limit". npm `freecode-sh` 0.1.0-rc.1981 installs a `freecode` binary, darwin and win32 only. Our working name collides with this product and its npm bin name. |
| GLM 5.3 Flash is free only on AMD Token Factory (my own earlier recheck) | Incomplete | `GET integrate.api.nvidia.com/v1/models` (no key) lists 33 models incl. `z-ai/glm-5.3-flash`, `moonshotai/kimi-k3.1-pro`, `minimaxai/minimax-m3.1-flash`, `mistralai/mistral-large-4-1t-a52b`, `nvidia/nemotron-3-ultra-550b-a55b`. NIM free access is 40 RPM, no published daily cap. So GLM 5.3 Flash is free on NIM too, and Kimi K3.1 Pro is free on NIM. |
| Kiro: lane 14 says OK, lane 18 says third-party harnesses are banned | Both partly right | kiro.dev/pricing FAQ: subscriptions work with "Kiro IDE, Kiro CLI, ... ACP compatible IDEs, and automation in software development (ex: reviews during CI/CD). Use through third-party automation harnesses (such as OpenClaw) that route requests outside of Kiro's native interfaces is not permitted." freecode driving `kiro-cli` over ACP keeps requests inside Kiro's own interface, so it reads as allowed, but freecode is itself an automation harness. Grey. Free is 50 credits a month, so the value is tiny. Default: off. |
| NIM free tier is large | Catalog verified, capacity not | 40 RPM and no daily cap are from the FAQ. Lane 15's 19,200 requests/day is 40 RPM times 8 hours, a ceiling, not a measurement. Real throughput, queueing and "prototype" terms need a live test with a key. |

## 2026-12-13: NVIDIA NIM measured on the user's own free account

- Key made on build.nvidia.com (existing NVIDIA account, linked to Google). No phone or card asked.
- OpenCode 2.3.0 keeps credentials in `~/.local/share/opencode/opencode.db` (table `credential`), not in `auth.json`. A key only in `auth.json` gives HTTP 401. Use `opencode auth import`.
- Once the credential exists, `opencode models` lists the NIM catalog as `nvidia/<id>` (17 chat models).
- Kimi K3.1 Pro: raw call HTTP 200, 18.0 s for a 2-word reply (reasoning tokens first). Response headers have only `X-Request-Id`: no rate-limit or quota headers, so freecode must count requests itself for this bucket.
- Kimi K3.1 Pro in OpenCode with one read tool call: correct answer, 51 s wall time. One run showed a router queue retry before success.
- GLM 5.3 Flash: works, but 96 s for 20 tokens on the raw API. Too slow for interactive work today.
- Still unknown: daily throughput under real agent load (one hour test pending).
