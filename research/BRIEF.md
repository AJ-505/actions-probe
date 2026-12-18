# Shared brief for all research lanes

Today is 2026-12-12. Your training data is stale. Everything about free tiers, quotas and
models changes monthly. VERIFY every claim against a live source (official docs, pricing
page, GitHub README/releases, changelog) fetched TODAY with `websearch` / `webfetch`.
For versions and releases, prefer `gh api repos/OWNER/REPO/releases/latest` or the npm
registry (`npm view <pkg> version`) over prose. Mark anything you could not verify live
as `UNVERIFIED`.

## The product we are researching for

A cross-platform CLI ("freecode", working name) that load-balances coding work across every
free AI coding tool and free model that exists. It spawns those tools as subprocesses
(ideally via ACP, the Agent Client Protocol, else headless/JSON modes, else a PTY), detects
when a tool's free quota is exhausted, and fails over to the next best tool+model.

Ranking rules:
1. Tool hierarchy. Tier 0: usable with NO account at all (no signup, no email, no OAuth).
   Tier 1: free account with email/OAuth only. Tier 2: needs phone number, credit card on
   file, or waitlist. Tier 3: trial only / time-limited. Zero-signup tools are the top priority.
2. Model hierarchy, from real-world developer sentiment, not benchmarks.

Anything that gives access to Claude / Claude Code for free, or free AI coding in general,
is in scope: CLI agents, IDE agents, free API providers that an open harness can use,
Anthropic-compatible endpoints that Claude Code can point at, proxies/routers.

## Output: one file, the path given in your task

Write Markdown. For EACH tool or provider, one section with exactly these fields:

- **Name / URL / repo**
- **Kind**: CLI agent | IDE/editor agent | free model API | proxy/router | web chat | other
- **Signup tier**: T0 / T1 / T2 / T3 (see above) and exactly what signup requires
- **Free quota**: numbers, reset window, what happens at the limit. Date checked.
- **Free models**: exact model names available on the free tier
- **Claude access**: does it give free Claude models? Which, and how much?
- **Integration surface**: ACP native (command/flag) | ACP via adapter (name the adapter) |
  headless JSON stream (exact command) | headless text | PTY/TUI only | HTTP API only
- **Headless invocation**: exact command line, e.g. `gemini -p "..." --output-format stream-json`
- **Auth storage**: how it logs in, where credentials live on disk, env var for API key
- **Quota-exhausted signal**: HTTP status, exit code, error string, or stream event that
  tells a supervisor the free quota is spent. Quote real strings if you find them.
- **Platforms + install**: OS support, install command (npm/brew/curl/winget)
- **ToS / automation risk**: does the ToS forbid automated or multi-account use? Ban reports?
- **Gotchas**: anything nuanced a load balancer must know
- **Sources**: URLs you actually fetched

End the file with a "## Summary table" (one row per tool: name, tier, quota, Claude?, surface)
and a "## Leads not chased" list of anything you saw but did not have time to verify.

Be exhaustive within your lane. Breadth matters: list every tool you find in your lane,
even small ones. Do not stop early. Do not invent facts; unknown is fine, wrong is not.
Do NOT install or run any of these tools. Do not write any file except your output file.
