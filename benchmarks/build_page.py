#!/usr/bin/env python3
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
data = json.loads((ROOT / "results.json").read_text())
payload = json.dumps(data, separators=(",", ":"))

html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#000000" />
  <title>freecode benchmarks</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;450;500;550;600;650;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #000;
      --surface: #0d0b0a;
      --hover: #141210;
      --fg: #fff;
      --fg-2: #aaa39d;
      --fg-3: #77716c;
      --line: #1c1a18;
      --line-2: #36312d;
      --accent: #c5ac98;
      --accent-2: #e6d6c5;
      --good: #a8cd79;
      --warn: #e8b17a;
      --bad: #d58b7b;
      --header-height: 60px;
      --sidebar-width: 248px;
      font-family: "DM Sans", system-ui, sans-serif;
      font-synthesis: none;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; background: var(--bg); color: var(--fg); font-size: 13px; }
    a { color: var(--accent); text-decoration: none; }
    button, input { font: inherit; }
    .app { display: grid; grid-template-rows: var(--header-height) minmax(0, 1fr); height: 100dvh; }
    .app-header {
      position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 28px;
      padding: 0 28px; border-bottom: 1px solid var(--line); background: var(--bg);
    }
    .brand { white-space: nowrap; letter-spacing: -1.2px; font-size: 24px; font-weight: 450; }
    .brand span { color: var(--accent); }
    .header-meta { color: var(--fg-3); font-size: 11px; display: flex; gap: 16px; align-items: center; }
    .header-meta .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--accent); display: inline-block; margin-right: 6px; }
    .header-actions { margin-left: auto; display: flex; gap: 18px; color: var(--fg-2); font-size: 11px; }
    .workspace { display: grid; grid-template-columns: var(--sidebar-width) minmax(0, 1fr); min-height: 0; }
    .sidebar { border-right: 1px solid var(--line); padding: 20px 16px; overflow-y: auto; }
    .side-label { color: var(--fg-3); font-size: 10px; letter-spacing: .06em; text-transform: uppercase; margin: 0 0 8px 8px; }
    .nav { display: flex; flex-direction: column; gap: 2px; margin-bottom: 28px; }
    .nav a {
      color: var(--fg-2); padding: 8px 10px; border-radius: 4px; min-height: 34px; display: flex; align-items: center;
      gap: 10px; font-size: 12px;
    }
    .nav a:hover, .nav a.active { background: var(--hover); color: var(--fg); }
    .nav a .num { color: var(--fg-3); font-size: 10px; width: 18px; }
    .side-note { border-top: 1px solid var(--line); padding: 14px 8px; color: var(--fg-2); font-size: 11px; line-height: 1.65; }
    .side-note strong { color: var(--fg); font-weight: 550; }
    .side-note code { color: var(--accent); font-size: 10px; }
    .main { overflow-y: auto; padding: 28px; }
    .hero { max-width: 1160px; margin: 0 auto 30px; }
    .eyebrow { color: var(--fg-3); font-size: 10px; text-transform: uppercase; letter-spacing: .08em; margin-bottom: 10px; }
    h1 { font-size: clamp(28px, 4vw, 46px); line-height: 1.02; letter-spacing: -1.7px; font-weight: 450; margin: 0 0 12px; }
    h1 span { color: var(--accent); }
    .lede { color: var(--fg-2); max-width: 760px; line-height: 1.6; font-size: 14px; margin: 0; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 24px; }
    .metric { border: 1px solid var(--line); background: var(--surface); padding: 14px 16px; border-radius: 4px; }
    .metric .k { color: var(--fg-3); font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
    .metric .v { font-size: 25px; letter-spacing: -1px; margin: 6px 0 3px; }
    .metric .s { color: var(--fg-2); font-size: 10.5px; line-height: 1.45; }
    section { max-width: 1160px; margin: 0 auto 36px; scroll-margin-top: 80px; }
    .section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 20px; margin-bottom: 12px; }
    .section-head h2 { font-size: 17px; font-weight: 500; letter-spacing: -.3px; margin: 0; }
    .section-head p { color: var(--fg-3); font-size: 11px; margin: 0; max-width: 560px; line-height: 1.5; }
    .panel { border: 1px solid var(--line); background: var(--surface); border-radius: 4px; overflow: hidden; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
    .chips { display: flex; gap: 4px; flex-wrap: wrap; }
    .chip { background: transparent; color: var(--fg-2); border: 1px solid transparent; border-radius: 3px; padding: 5px 9px; cursor: pointer; font-size: 11px; }
    .chip:hover { color: var(--fg); background: var(--hover); }
    .chip.active { color: var(--fg); border-color: var(--line-2); background: var(--hover); }
    .search { margin-left: auto; min-width: 170px; background: var(--bg); color: var(--fg); border: 1px solid var(--line-2); border-radius: 3px; padding: 6px 9px; font-size: 11px; outline: none; }
    .search:focus { border-color: var(--accent); }
    .table-wrap { overflow-x: auto; max-height: 520px; overflow-y: auto; }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; text-align: right; font-size: 11.5px; }
    th, td { padding: 8px 10px 8px 12px; border-bottom: 1px solid var(--line); white-space: nowrap; }
    thead th { position: sticky; top: 0; z-index: 1; background: var(--surface); color: var(--fg-3); font-size: 10px; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; border-bottom-color: var(--line-2); cursor: pointer; }
    thead th:first-child, td:first-child { text-align: left; padding-left: 14px; }
    thead th:last-child, td:last-child { text-align: left; padding-right: 14px; }
    tbody tr:hover { background: var(--hover); }
    td.model { text-align: left; font-weight: 500; }
    .model-sub { display: block; color: var(--fg-3); font-weight: 400; font-size: 10px; margin-top: 2px; }
    .rank { color: var(--fg-3); font-size: 10px; }
    .tag { display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--line-2); border-radius: 3px; min-width: 28px; padding: 2px 5px; font-size: 10px; color: var(--fg-2); }
    .tag.S { color: var(--fg); border-color: var(--accent); }
    .tag.A { color: var(--accent-2); }
    .lane-tag { display: inline-block; color: var(--fg-3); font-size: 10px; margin-right: 5px; }
    .bar-cell { display: flex; align-items: center; justify-content: flex-end; gap: 7px; }
    .bar { height: 3px; border-radius: 2px; background: var(--accent); opacity: .8; min-width: 2px; }
    .bar.dim { background: var(--line-2); opacity: 1; }
    .muted { color: var(--fg-3); }
    .good { color: var(--good); }
    .warn { color: var(--warn); }
    .bad { color: var(--bad); }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .card { border: 1px solid var(--line); background: var(--surface); border-radius: 4px; padding: 14px; }
    .card h3 { margin: 0 0 4px; font-size: 12px; font-weight: 550; }
    .card .sub { color: var(--fg-3); font-size: 10px; line-height: 1.4; min-height: 28px; }
    .card .big { font-size: 22px; letter-spacing: -.5px; margin-top: 10px; }
    .card .bar-line { height: 4px; background: var(--line); border-radius: 2px; margin: 8px 0 6px; overflow: hidden; }
    .card .bar-line > div { height: 100%; background: var(--accent); border-radius: 2px; }
    .card .foot { color: var(--fg-3); font-size: 10px; line-height: 1.45; }
    .speed-table td:first-child { text-align: left; }
    .speed-name { font-weight: 500; }
    .half { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .list { list-style: none; padding: 0; margin: 0; }
    .list li { padding: 9px 0; border-top: 1px solid var(--line); display: flex; justify-content: space-between; gap: 16px; color: var(--fg-2); font-size: 11px; line-height: 1.5; }
    .list li:first-child { border-top: 0; }
    .list li strong { color: var(--fg); font-weight: 500; white-space: nowrap; }
    .note { color: var(--fg-3); font-size: 10px; line-height: 1.6; margin: 9px 2px 0; }
    footer { max-width: 1160px; margin: 0 auto; padding: 6px 0 30px; color: var(--fg-3); font-size: 10px; line-height: 1.6; }
    @media (max-width: 980px) {
      .workspace { grid-template-columns: 1fr; }
      .sidebar { display: none; }
      .main { padding: 20px 16px; }
      .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid { grid-template-columns: 1fr 1fr; }
      .half { grid-template-columns: 1fr; }
    }
    @media (max-width: 600px) {
      .app-header { padding: 0 14px; gap: 12px; }
      .header-meta { display: none; }
      .brand { font-size: 21px; }
      .metrics { grid-template-columns: 1fr 1fr; }
      .grid { grid-template-columns: 1fr; }
      .section-head { display: block; }
      .section-head p { margin-top: 4px; }
    }
  </style>
</head>
<body>
<div class="app">
  <header class="app-header">
    <div class="brand">freecode <span>benchmarks</span></div>
    <div class="header-meta"><span><span class="dot"></span>live evals</span><span>as of 2026-12-17</span><span>15 free lanes</span></div>
    <div class="header-actions"><span>Artificial Analysis calibrator</span><span>live TTFT + cache</span></div>
  </header>
  <div class="workspace">
    <aside class="sidebar">
      <div class="side-label">Overview</div>
      <nav class="nav">
        <a href="#calibration" class="active"><span class="num">01</span>Calibration</a>
        <a href="#speed"><span class="num">02</span>Speed + TTFT</a>
        <a href="#tokens"><span class="num">03</span>Token budgets</a>
        <a href="#cache"><span class="num">04</span>Cache + limits</a>
      </nav>
      <div class="side-label">Calibrated by</div>
      <div class="side-note">
        <strong>Artificial Analysis</strong> Intelligence Index and coding metrics from the freecode catalog.<br><br>
        <strong>Measured here</strong> for time to first token, latency, throughput, cache hits, and rate limits.<br><br>
        <strong>User override</strong> GLM 5.3 ranks above Gemini 4 Hydrogen for freecode routing.<br><br>
        <code>benchmarks/results.json</code>
      </div>
    </aside>
    <main class="main">
      <div class="hero">
        <div class="eyebrow">Benchmarks / 2026-12-17</div>
        <h1>Which free model should <span>run your code?</span></h1>
        <p class="lede">A human-readable calibration of free code routes. Artificial Analysis benchmarks set model quality; every speed number below was measured live from this machine. Click a column to sort. All numbers are medians unless noted.</p>
        <div class="metrics">
          <div class="metric"><div class="k">Models calibrated</div><div class="v" id="m-models">43</div><div class="s">AA metrics + freecode score</div></div>
          <div class="metric"><div class="k">Fastest TTFT</div><div class="v" id="m-ttft">916 ms</div><div class="s">OpenRouter Flint 1.1 free</div></div>
          <div class="metric"><div class="k">Fastest short turn</div><div class="v" id="m-fast">1.47 s</div><div class="s">OpenRouter Flint 1.1 free</div></div>
          <div class="metric"><div class="k">Best cache hit</div><div class="v" id="m-cache">99.8%</div><div class="s">OpenRouter GLM 5.3 free</div></div>
        </div>
      </div>

      <section id="calibration">
        <div class="section-head">
          <h2>Calibration</h2>
          <p>Artificial Analysis is the quality calibrator. Freecode routing adds tier bonuses and measured lane speed. GLM 5.3 sits in A tier above Gemini 4 Hydrogen in low tier.</p>
        </div>
        <div class="panel">
          <div class="toolbar">
            <div class="chips" id="filters">
              <button class="chip active" data-filter="all">All models</button>
              <button class="chip" data-filter="lanes">Free lanes</button>
              <button class="chip" data-filter="measured">AA measured</button>
              <button class="chip" data-filter="S">S tier</button>
              <button class="chip" data-filter="A">A tier</button>
              <button class="chip" data-filter="low">low tier</button>
            </div>
            <input class="search" id="search" placeholder="Search model or lane..." />
          </div>
          <div class="table-wrap">
            <table id="model-table">
              <thead>
                <tr>
                  <th data-key="rank">#</th>
                  <th data-key="name">Model</th>
                  <th data-key="tier">Tier</th>
                  <th data-key="intelligenceIndex">AA Index</th>
                  <th data-key="terminalBench">Terminal-Bench</th>
                  <th data-key="frontierCode">FrontierCode</th>
                  <th data-key="sentiment">Sentiment</th>
                  <th data-key="effective">Freecode score</th>
                  <th data-key="lanes">Lanes</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="note" style="padding: 0 14px 12px">AA values are the 2026-12-15 catalog snapshot. Missing values are shown as a dash, not guessed. Freecode score = routable score + tier bonus (S +100, A +50, low 0).</div>
        </div>
      </section>

      <section id="speed">
        <div class="section-head">
          <h2>Live speed + TTFT</h2>
          <p>Three live trials per route with the prompt “Reply with exactly: OK”. Streaming HTTP routes measure TTFT; the CLI route reports wall time only. Lower is better.</p>
        </div>
        <div class="grid" id="speed-cards"></div>
        <div class="panel" style="margin-top:10px">
          <div class="table-wrap">
            <table class="speed-table">
              <thead><tr><th>Route</th><th>Model</th><th>TTFT</th><th>Latency</th><th>tok/s</th><th>Trials</th></tr></thead>
              <tbody id="speed-body"></tbody>
            </table>
          </div>
        </div>
        <p class="note">Kilo auto/free was highly variable across the three trials: 1.9 s, 3.0 s, and 32.6 s total latency. One slow trial moves the median. Antigravity CLI is a subscription login route and does not expose token timing, so only total wall time is shown.</p>
      </section>

      <section id="tokens">
        <div class="section-head">
          <h2>Free token budgets</h2>
          <p>Request quotas are not token quotas. These are the actual free token allowances, or the closest measurable proxy, for every route. OpenRouter free access requires at least USD 10 lifetime spend; below that, treat it as effectively 0 free tokens.</p>
        </div>
        <div class="panel">
          <div class="table-wrap">
            <table class="speed-table">
              <thead><tr><th>Route</th><th>Models</th><th>Free token budget</th><th>Request + rate terms</th><th>Confidence</th></tr></thead>
              <tbody id="token-body"></tbody>
            </table>
          </div>
        </div>
        <div class="panel" style="margin-top:10px">
          <div class="table-wrap">
            <table class="speed-table">
              <thead><tr><th>Provider</th><th>Model</th><th>Context tokens</th><th>Max output tokens</th></tr></thead>
              <tbody id="cap-body"></tbody>
            </table>
          </div>
          <div class="note" style="padding: 0 14px 12px">Live model token limits from OpenRouter and Kilo Gateway model endpoints, fetched 2026-12-17. NVIDIA NIM does not expose max output in its model list.</div>
        </div>
        <p class="note">A token allowance is not a promise of token throughput: rate limits, queueing, caching, and shared upstream pools decide what you can actually spend in a session. Antigravity reports quota percent, not tokens. Copilot and Kiro hide token counts.</p>
      </section>

      <section id="cache">
        <div class="section-head">
          <h2>Cache + limits</h2>
          <p>Prompt-cache reuse and observed rate-limit behavior from live probes. Headers are inconsistent across free providers, so published caps are marked separately from observed outcomes.</p>
        </div>
        <div class="half">
          <div class="panel" style="padding: 2px 14px">
            <h3 style="font-size:12px;margin:14px 0 4px">Prompt cache hit rate</h3>
            <ul class="list" id="cache-list"></ul>
          </div>
          <div class="panel" style="padding: 2px 14px">
            <h3 style="font-size:12px;margin:14px 0 4px">Observed limits</h3>
            <ul class="list" id="limit-list"></ul>
          </div>
        </div>
      </section>

      <footer>
        Raw data: benchmarks/results.json · Speed harness: benchmarks/measure_speed.py · Cache and limit probes: artifacts/freecode-evals/lane-a-api-rate-cache/report.md and lane-e-route-health/report.md. Artificial Analysis is a flawed external calibrator; live speed and cache are host-dependent. No secrets are embedded in this page.
      </footer>
    </main>
  </div>
</div>
<script>
const DATA = __DATA__;
const tierBonus = { S: 100, A: 50, low: 0 };
const models = DATA.models.map((m) => ({
  ...m,
  effective: +(m.routable + tierBonus[m.tier]).toFixed(1),
  intelligenceIndex: m.aa.intelligenceIndex,
  terminalBench: m.aa.terminalBench,
  frontierCode: m.aa.frontierCode,
  sentiment: m.aa.sentiment,
}));
const maxAA = Math.max(...models.map((m) => m.aa.intelligenceIndex || 0));
const maxEff = Math.max(...models.map((m) => m.effective || 0));
let filter = 'all';
let query = '';
let sortKey = 'effective';
let sortDir = -1;
const table = document.querySelector('#model-table tbody');

function fmt(v, digits = 1) {
  if (v === null || v === undefined) return '<span class="muted">—</span>';
  return Number(v).toFixed(digits);
}
function bar(value, max, cls = '') {
  if (value === null || value === undefined) return '';
  const w = Math.max(2, Math.round((Math.max(0, value) / max) * 54));
  return `<span class="bar ${cls}" style="width:${w}px"></span>`;
}
function filtered() {
  let list = models.filter((m) => {
    if (filter === 'lanes' && m.lanes.length === 0) return false;
    if (filter === 'measured' && m.aa.intelligenceIndex === null) return false;
    if (['S', 'A', 'low'].includes(filter) && m.tier !== filter) return false;
    if (query && !(`${m.name} ${m.id} ${m.lanes.join(' ')}`.toLowerCase().includes(query))) return false;
    return true;
  });
  list.sort((a, b) => {
    const av = a[sortKey] ?? -1;
    const bv = b[sortKey] ?? -1;
    if (av < bv) return -sortDir;
    if (av > bv) return sortDir;
    return b.name.localeCompare(a.name);
  });
  return list;
}
function renderModels() {
  const list = filtered();
  table.innerHTML = list.map((m, i) => {
    const rank = i + 1;
    const isGlm = m.id === 'glm-5.3' ? ' style="background:rgba(197,172,152,.05)"' : '';
    return `<tr${isGlm}>
      <td class="rank">${String(rank).padStart(2, '0')}</td>
      <td class="model">${m.name}<span class="model-sub">${m.id}</span></td>
      <td><span class="tag ${m.tier}">${m.tier}</span></td>
      <td>${fmt(m.aa.intelligenceIndex)} ${bar(m.aa.intelligenceIndex, maxAA)}</td>
      <td>${fmt(m.aa.terminalBench)}</td>
      <td>${fmt(m.aa.frontierCode)}</td>
      <td>${fmt(m.aa.sentiment)}</td>
      <td>${fmt(m.effective)} ${bar(m.effective, maxEff)}</td>
      <td>${m.lanes.length ? m.lanes.map((l) => `<span class="lane-tag">${l}</span>`).join('') : '<span class="muted">catalog only</span>'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="9" class="muted" style="text-align:left;padding:18px">No models match.</td></tr>';
}
document.querySelectorAll('#filters .chip').forEach((el) => {
  el.addEventListener('click', () => {
    document.querySelectorAll('#filters .chip').forEach((x) => x.classList.remove('active'));
    el.classList.add('active');
    filter = el.dataset.filter;
    renderModels();
  });
});
document.querySelector('#search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); renderModels(); });
document.querySelectorAll('#model-table thead th').forEach((th) => {
  th.addEventListener('click', () => {
    const key = th.dataset.key;
    if (!key) return;
    if (sortKey === key) sortDir *= -1;
    else { sortKey = key; sortDir = key === 'name' || key === 'tier' ? 1 : -1; }
    renderModels();
  });
});

const speedRows = DATA.speed.routes;
const maxTTFT = Math.max(...speedRows.map((r) => r.ttft_ms || 0));
const maxLatency = Math.max(...speedRows.map((r) => r.latency_ms || 0));
document.querySelector('#speed-cards').innerHTML = speedRows.map((r) => {
  const isApi = r.kind === 'api';
  const label = r.ttft_ms === null ? 'CLI wall time' : 'TTFT median';
  const value = r.ttft_ms === null ? `${(r.latency_ms/1000).toFixed(1)} s` : `${Math.round(r.ttft_ms)} ms`;
  const width = Math.round(((r.ttft_ms ?? r.latency_ms) / (r.ttft_ms ? maxTTFT : maxLatency)) * 100);
  const sub = r.errors.length ? `<span class="warn">${r.errors[0].status || 'error'}</span> on some trials` : `${r.successful}/${r.trials} successful`;
  return `<div class="card">
    <h3>${r.name}</h3>
    <div class="sub">${r.model}</div>
    <div class="big">${value}</div>
    <div class="bar-line"><div style="width:${width}%"></div></div>
    <div class="foot">${label} · ${r.latency_ms === null ? '—' : (r.latency_ms/1000).toFixed(2) + ' s total'} · ${sub}</div>
  </div>`;
}).join('');

document.querySelector('#speed-body').innerHTML = speedRows.map((r) => `<tr>
  <td class="speed-name">${r.name}</td>
  <td class="muted">${r.model}</td>
  <td>${r.ttft_ms === null ? '<span class="muted">—</span>' : Math.round(r.ttft_ms).toLocaleString() + ' ms'} ${r.ttft_ms ? bar(r.ttft_ms, maxTTFT, 'dim') : ''}</td>
  <td>${r.latency_ms === null ? '<span class="muted">—</span>' : Math.round(r.latency_ms).toLocaleString() + ' ms'}</td>
  <td>${r.tok_s === null ? '<span class="muted">—</span>' : r.tok_s.toFixed(1)}</td>
  <td>${r.successful}/${r.trials}${r.errors.length ? ' <span class="warn">· some errors</span>' : ''}</td>
</tr>`).join('');

document.querySelector('#token-body').innerHTML = (DATA.tokenQuotas || []).map((t) => `<tr>
  <td class="speed-name">${t.route}</td>
  <td class="muted" style="text-align:left;white-space:normal;max-width:180px">${t.models}</td>
  <td style="text-align:left;white-space:normal;max-width:420px">${t.freeTokenCap}</td>
  <td style="text-align:left;white-space:normal;max-width:220px">${t.requestCap}</td>
  <td class="muted" style="text-align:left;white-space:normal;max-width:180px">${t.confidence}</td>
</tr>`).join('');
document.querySelector('#cap-body').innerHTML = (DATA.modelTokenCaps || []).map((c) => `<tr>
  <td class="speed-name">${c.provider}</td>
  <td class="muted">${c.model}</td>
  <td>${c.contextTokens ? c.contextTokens.toLocaleString() : '<span class="muted">—</span>'}</td>
  <td>${c.maxOutputTokens ? c.maxOutputTokens.toLocaleString() : '<span class="muted">—</span>'}</td>
</tr>`).join('');

document.querySelector('#cache-list').innerHTML = DATA.cache.map((c) => `<li>
  <span><strong>${c.route}</strong><br>${c.source}</span>
  <span style="text-align:right;white-space:nowrap"><span class="good">${c.second_call}</span></span>
</li>`).join('');
document.querySelector('#limit-list').innerHTML = DATA.limits.map((l) => `<li>
  <span><strong>${l.provider}</strong><br>${l.observed}</span>
</li>`).join('');

document.querySelectorAll('.nav a').forEach((a) => {
  a.addEventListener('click', () => {
    document.querySelectorAll('.nav a').forEach((x) => x.classList.remove('active'));
    a.classList.add('active');
  });
});
renderModels();
</script>
</body>
</html>
"""
(ROOT / "index.html").write_text(html.replace("__DATA__", payload))
print("wrote", ROOT / "index.html")
