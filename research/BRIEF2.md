# Shared brief for round 2 lanes (workday capacity and routing)

Today is 2026-12-12. Your training data is stale. Free tiers, quotas and model names change
monthly. VERIFY every claim against a live source fetched TODAY (official docs, pricing pages,
rate-limit pages, changelogs, GitHub). Use `websearch` and `webfetch`. If `webfetch` fails, use
`curl -4 -sL --max-time 30 URL` (IPv6 is broken on this machine). For pages that need JavaScript,
use `google-chrome --headless=new --disable-gpu --no-sandbox --virtual-time-budget=15000 --dump-dom URL`.
Mark anything you could not verify live as `UNVERIFIED`. Unknown is fine. Wrong is not.

## The product

"freecode" is a cross-platform CLI that keeps ONE developer coding with AI all work day
(about 8 hours, about 300 to 600 agent requests, a few million tokens) at $0. It spawns free
coding tools (ACP agents, headless CLIs) and calls $0 model APIs from its own harness. When one
free bucket is spent, it hands the task to the next best tool or model with a compact context
handoff. It never moves the whole transcript.

Hard rules for what counts:
- $0. No credit card. No trial that converts to paid. Free accounts (email, OAuth, phone) are OK.
- Within ToS for ONE person on their OWN account and OWN key, on their own machine. No shared
  gateway, no key pooling, no account rotation, no reverse-engineered OAuth proxies.
- No local open-weight models.
- Models must be decent for agentic coding (tool calls that work, multi-file edits).

## Measured baseline (our own data, use it for calibration)

OpenCode Zen free `deepseek-v4.1-flash` (no account): 218 agent requests in about 29 minutes
across 12 parallel lanes before `FreeLimitGoActiveError`. Tokens before the limit: 1.01M uncached
input, 11.6M cache-read input, 31K output, 33K reasoning. At the paid Zen price that is about
$0.18 of usage. The bucket reset is daily (retryAfter pointed at 00:50 UTC). Free variant:
200K context, 32K output.

Express every capacity you find in the SAME units so we can compare: requests/day,
input tokens/day, output tokens/day, and "paid-equivalent USD/day" (use the provider's own paid
price for the same model, or OpenRouter's price, and say which).

## Output

Write Markdown to the path in your task. Use tables. Quote numbers with the URL you got them from.
End with "## Leads not chased". Do NOT install or run any coding tool. Do not write any file
except your output file. Do not sign up for anything.
