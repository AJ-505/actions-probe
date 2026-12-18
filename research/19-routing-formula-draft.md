# Routing formula draft (lead, before round 2 numbers)

## Objects

- Lane `l` = (surface, tool, model). Surfaces: ACP agent, headless CLI, raw API through our own harness.
- Bucket `b` = one quota that resets on its own clock. A lane draws from one or more buckets
  (example: Gemini API free tier draws from the per-model RPD bucket AND the per-model TPM bucket).
- Bucket state: capacity `C_b`, remaining `R_b` (measured or estimated), unit (requests, tokens,
  credits, points), window (fixed daily, rolling 5h, weekly, monthly), next reset `T_b`,
  confidence of `R_b` (exact from headers, estimated from our own counter, unknown).
- Model quality `Q_r(m)`, 0 to 100, per role `r` in {plan, execute, review, helper}. From file 16.
- Health `H_l` in [0, 1]: EWMA of success over the last N calls, with a circuit breaker.

## Score for a lane at a decision point

    V(l, r) = Q_r(m_l) * H_l  -  sum over b of  price_b * u_lb  -  switch_cost(l)

Choose `argmax V` among lanes that pass the hard filters. Decision points are task
boundaries and failures only. Never mid tool call.

### Hard filters (a lane is out if any is true)

1. `Q_r(m) < floor_r` (quality floor per role).
2. Any bucket of the lane is spent (`R_b` below one estimated request) and `T_b` is later than
   the max acceptable wait.
3. One request does not fit: estimated prompt tokens > context window, or > TPM (Groq free is
   8K TPM, which kills any agent prompt above about 8K uncached tokens).
4. Auth is dead, or the circuit breaker is open.
5. The ToS flag for the lane is not `ok` for this user (for example a lane the user did not
   opt into because prompts are used for training).

### Price of a bucket unit (pacing, use it or lose it)

Work in WORK HOURS, not wall-clock hours. `W(t1, t2)` = the user's working hours between t1 and t2
(from a calendar the user sets, default 09:00 to 17:00 local, weekdays).

    share_b   = R_b / max(eps, W(now, T_b))        units the bucket can give per work hour
    need_b    = expected units per work hour if we routed everything here (from history)
    pressure  = need_b / share_b                    > 1 means this bucket runs dry before reset
    price_b   = P0 * (exp(k * (pressure - 1)) - 1)+  in Q points per unit, 0 when pressure <= 1

Effects:
- A daily bucket that resets before the next work session has `W(now, T_b)` that shrinks to 0 at
  the end of the day, so `share_b` grows and `price_b` falls to 0: spend it all, it is lost anyway.
- A weekly bucket on Monday morning has a large `W`, so its share per hour is small and its price
  is high: we use it only for the work where its quality gain is largest (planning, hard bugs).
- A rolling 5h bucket refills inside the day, so `W` is short and the price stays low.

This is the online-knapsack threshold idea (price grows exponentially with fill) applied per
bucket, with the time axis in work hours.

### Switch cost (hysteresis)

    switch_cost(l) = 0                                      if l is the current lane
                   = c_fixed + Q_loss + price_target * packet_tokens   otherwise

- `c_fixed`: a few Q points for spawn time and risk.
- `Q_loss`: lost state (tool state and reasoning are not carried), larger mid-task than at a
  task boundary.
- `packet_tokens`: the handoff packet size, billed to the TARGET bucket, at the cold-cache rate.
- Staying also keeps the prompt cache warm. Our measurement: 92% of input tokens were cache reads.

Switch only when `V(new) - V(current) > margin`. The margin stops flapping between two lanes.

## Failure handling, by shape

| Shape | Signal | Action |
| --- | --- | --- |
| Spent bucket | quota error, `retry-after` hours away, `FreeLimit...`, ACP `-32003` | Set `R_b = 0` until `T_b`. Handoff now. |
| Rate limit | 429 with short `retry-after`, RPM or TPM headers | Wait if `retry_after < switch_cost in seconds`, else switch. |
| Capacity | 5xx, "overloaded", "at capacity" even inside `end_turn` | Retry with backoff 2 times, then open the breaker for some minutes and switch. |
| Silent downgrade | response model id differs from the request, Gemini Pro to Flash | Re-score with the real model's Q. Switch if it drops below the floor. |
| Auth | 401, 403, expired OAuth | Mark lane dead, tell the user, never retry in a loop. |

## Roles

- plan: highest `V` with `r = plan`, small token budget, high leverage. Weekly premium buckets go here.
- execute: the workhorse, high capacity, above the execute floor.
- review: a different model family from the executor (catches correlated mistakes).
- helper: cheap tasks (commit messages, titles, handoff summary if one is needed). Lowest floor.

## Constants for the worked example

P0 = 5, k = 2, user rate 40 requests per work hour (about 300 to 320 a day), switch cost = 3 fixed + 2 loss at a
task boundary (8 mid-task) + packet tokens at the target price, margin 3.

## Worked example, one Monday

| Time | Task | Candidate | Q | H | Bucket math | Price | V |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 09:00 | plan | Antigravity, Hydrogen | 71.6 | 1.0 | about 315 req/week left, 40 work h to reset, share 7.9/h, need 6/h, pressure 0.76 | 0 | **71.6** |
| 09:00 | plan | Gemini API, Hydrogen | 71.6 | 1.0 | about 20 RPD, 8 h, share 2.5/h, need 6/h, pressure 2.4 | 77 | -5 |
| 09:00 | plan | NIM, Kimi K3.1 Pro | 70.6 | 1.0 | no published cap | 0 | 70.6 |
| 09:20 | execute | Antigravity, Hydrogen | 71.6 | 1.0 | need 40/h against share 7.9/h, pressure 5.1 | huge | out |
| 09:20 | execute | NIM, Kimi K3.1 Pro | 70.6 | 0.95 | no published cap, switch from planner 5 | 0 | **62.1** |
| 09:20 | execute | Zen, DeepSeek V4.1 Flash | 66.1 | 1.0 | 219 left, 8 h, share 27/h, need 40/h, pressure 1.46, switch 5 | 7.6 | 53.5 |
| 11:00 | execute | NIM, Kimi K3.1 Pro | 70.6 | 0 | breaker open after capacity errors | - | out |
| 11:00 | execute | Zen, DeepSeek V4.1 Flash | 66.1 | 1.0 | 219 left, 6 h, share 36.5/h, pressure 1.1, switch 5 | 1.1 | **60.0** |
| 11:00 | execute | OpenRouter, Muse Ember 1.1 | 61.3 | 1.0 | 50 RPD, share 8.3/h, pressure 4.8 | huge | out |
| 12:00 | execute | Zen (current lane) | 66.1 | 1.0 | 179 left, 5 h, share 35.8/h, pressure 1.12, no switch cost | 1.3 | **64.8** |
| 12:00 | execute | NIM, Kimi (breaker closed) | 70.6 | 0.9 | no published cap, switch 5 | 0 | 58.5 |
| 16:00 | execute | Zen (current lane) | 66.1 | 1.0 | 19 left, 1 h, share 19/h, pressure 2.1 | 40.6 | 25.5 |
| 16:00 | execute | NIM, Kimi | 70.6 | 0.9 | no published cap, switch 5 | 0 | **58.5** |

Notes:
- A role change (plan to execute at 09:20) pays the same switch cost for every candidate, so it does
  not change the order.
- The price is never below 0. A bucket that will reset unused gets price 0, not a bonus. A bonus
  would trade quality for "not wasting" quota, which helps no one.
- At 12:00 the NIM breaker closes, but the router stays on Zen: the gap (6.3) is larger than the
  margin (3) in favour of the current lane. This is the hysteresis.
- At 16:00 Zen would run dry before the end of the day at 40 requests an hour, so its price jumps and
  the router hands off back to Kimi. Zen keeps its last 19 requests for review or a later fallback.

## The default chain (what the formula picks on a normal day)

Inputs: user in a "limited mode" country, free accounts at Google, NVIDIA and OpenRouter. No phone-number or ID
signups (Google may ask to verify a mobile device). Scores from file 16. "Plan" and "review" are short calls; "execute" is most of the day.

0. Start of day: refresh the catalog and the ledger (`agy usage --json`, Zen `/v1/models`,
   OpenRouter `/api/v1/models`, NIM `/v1/models`, `opencode models`).
1. Plan: Antigravity CLI (`agy acp`), Gemini 4 Hydrogen [71.6]. Weekly bucket, priced to last to the
   reset. Fallback: NIM Kimi K3.1 Pro [70.6], then Gemini API `gemini-4-hydrogen` (tiny daily cap).
2. Execute: NVIDIA NIM, Kimi K3.1 Pro [70.6], through freecode's API agent loop. 40 RPM.
3. On NIM capacity or long 429: OpenCode Zen free, DeepSeek V4.1 Flash [66.1]. No account. About 219
   requests a day. Free variant has 200K context.
4. On "Free usage limit reached": FreeBuff, DeepSeek V4.1 Flash Fast [about 66, assumed equal to V4.1 Flash], only if its SDK or a
   headless flag works (not verified). Limited mode still includes this model.
5. Then OpenRouter `meta/muse-ember-1.1:free` [61.3], 50 requests a day.
6. Then Gemini API `gemini-3.8-flash` [56.0], free tier, trains on prompts.
7. Then Grok Build (`grok`, ACP), Grok 4.7 [53.6, sentiment 5.4]: supervised work only.
8. Optional, if the user did phone and ID: AMD Token Factory, DeepSeek V4.1 Flash [66.1]. It would
   sit at step 4.
9. Below the floor: stop. Check the catalog for new free models (canary first). Else tell the user
   the next reset time.

Review (end of each task): a different family from the executor. Kimi executed: Gemini 3.8 Flash
(API), else DeepSeek on Zen. DeepSeek executed: Gemini 3.8 Flash, else Kimi on NIM. One big review a
day may go to Copilot Free (`copilot -p`, auto model, may be Claude Sonnet 5.5 [83.7]).

Helper (titles, commit messages, a summary when the handoff rule asks for one): Groq `qwen3.8-27b`
(prompts under 8K tokens), else Gemini 3.5 Flash-Lite.

Expected day quality (10% plan, 80% execute, 10% review): about 69 if NIM holds all day; about 65 if
NIM fails all day (Zen 219 requests, then Muse Ember). Frontier reference 88.3. So about 74 to 78
percent of frontier, at $0.
