#!/usr/bin/env python3
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "benchmarks", "speed-results.json")
PROMPT = "Reply with exactly: OK"
TRIALS = 3
TIMEOUT = 90


def opencode_keys():
    try:
        raw = subprocess.check_output(
            ["opencode", "auth", "export", "--standalone"],
            stderr=subprocess.DEVNULL,
            timeout=30,
            text=True,
        )
    except Exception:
        return {}
    try:
        entries = json.loads(raw)
    except Exception:
        return {}
    keys = {}
    for entry in entries:
        if not isinstance(entry, dict) or not entry.get("active"):
            continue
        value = entry.get("value")
        if isinstance(value, dict) and isinstance(value.get("key"), str):
            keys[entry.get("integrationID")] = value["key"]
    return keys


def stream_chat(url, model, headers, extra=None):
    body = {
        "model": model,
        "messages": [{"role": "user", "content": PROMPT}],
        "max_tokens": 16,
        "temperature": 0,
        "stream": True,
    }
    if extra:
        body.update(extra)
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST")
    req.add_header("content-type", "application/json")
    for key, value in headers.items():
        req.add_header(key, value)
    started = time.perf_counter()
    first = None
    usage = None
    text = ""
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as response:
            status = response.status
            content_type = response.headers.get("content-type", "")
            if "text/event-stream" in content_type or "json" not in content_type:
                for raw in response:
                    line = raw.decode("utf-8", "replace").strip()
                    if not line or not line.startswith("data:"):
                        continue
                    payload = line[5:].strip()
                    if payload == "[DONE]":
                        break
                    try:
                        event = json.loads(payload)
                    except Exception:
                        continue
                    if first is None:
                        first = time.perf_counter()
                    if event.get("usage"):
                        usage = event["usage"]
                    choices = event.get("choices") or []
                    if choices:
                        delta = choices[0].get("delta") or {}
                        content = delta.get("content") or delta.get("reasoning_content") or delta.get("reasoning")
                        if isinstance(content, str) and content:
                            text += content
            else:
                raw = json.loads(response.read().decode("utf-8", "replace"))
                if raw.get("usage"):
                    usage = raw["usage"]
                choices = raw.get("choices") or []
                if choices:
                    message = choices[0].get("message") or {}
                    content = message.get("content") or message.get("reasoning_content") or message.get("reasoning")
                    if isinstance(content, str):
                        text = content
                        first = time.perf_counter()
        total = time.perf_counter()
        ttft = (first - started) * 1000 if first is not None else None
        elapsed_ms = (total - started) * 1000
        out_tokens = None
        if isinstance(usage, dict):
            out_tokens = usage.get("completion_tokens")
        if not out_tokens:
            out_tokens = len(text.split()) if text else None
        tps = (out_tokens / (total - first)) if first is not None and out_tokens and total > first else None
        return {
            "ok": True,
            "status": status,
            "ttft_ms": round(ttft, 1) if ttft is not None else None,
            "latency_ms": round(elapsed_ms, 1),
            "output_tokens": out_tokens,
            "tok_s": round(tps, 1) if tps is not None else None,
            "text": text[:80],
        }
    except urllib.error.HTTPError as error:
        return {"ok": False, "status": error.code, "error": error.read(500).decode("utf-8", "replace")}
    except Exception as error:
        return {"ok": False, "status": None, "error": str(error)[:240]}


def measure_api(name, url, model, headers, extra=None):
    trials = [stream_chat(url, model, headers, extra) for _ in range(TRIALS)]
    return {"name": name, "kind": "api", "model": model, "trials": trials}


def measure_cli(name, argv):
    trials = []
    for _ in range(TRIALS):
        started = time.perf_counter()
        try:
            proc = subprocess.run(argv, capture_output=True, text=True, timeout=TIMEOUT)
            elapsed = (time.perf_counter() - started) * 1000
            trials.append({
                "ok": proc.returncode == 0,
                "status": proc.returncode,
                "ttft_ms": None,
                "latency_ms": round(elapsed, 1),
                "output_tokens": None,
                "tok_s": None,
                "text": (proc.stdout or proc.stderr or "").strip()[:80],
            })
        except Exception as error:
            trials.append({"ok": False, "status": None, "error": str(error)[:240]})
    return {"name": name, "kind": "cli", "model": argv[-1] if argv else name, "trials": trials}


def main():
    keys = opencode_keys()
    results = []
    if keys.get("nvidia"):
        results.append(measure_api(
            "NVIDIA NIM",
            "https://integrate.api.nvidia.com/v1/chat/completions",
            "qwen/qwen4-35b-a3b",
            {"authorization": "Bearer " + keys["nvidia"]},
        ))
    if keys.get("openrouter"):
        results.append(measure_api(
            "OpenRouter",
            "https://openrouter.ai/api/v1/chat/completions",
            "z-ai/glm-5.3:free",
            {"authorization": "Bearer " + keys["openrouter"], "x-title": "freecode-benchmarks"},
            {"usage": {"include": True}},
        ))
        results.append(measure_api(
            "OpenRouter",
            "https://openrouter.ai/api/v1/chat/completions",
            "recursive/flint-v1.1:free",
            {"authorization": "Bearer " + keys["openrouter"], "x-title": "freecode-benchmarks"},
            {"usage": {"include": True}},
        ))
    results.append(measure_api(
        "Kilo Gateway",
        "https://api.kilo.ai/api/gateway/chat/completions",
        "z-ai/glm-5.3:free",
        {},
    ))
    results.append(measure_api(
        "Kilo Gateway",
        "https://api.kilo.ai/api/gateway/chat/completions",
        "kilo-auto/free",
        {},
    ))
    if subprocess.run(["which", "agy"], capture_output=True).returncode == 0:
        results.append(measure_cli(
            "Antigravity CLI",
            ["agy", "--print", PROMPT, "--output-format", "text", "--model", "gemini-4-hydrogen-low"],
        ))
    payload = {
        "asOf": "2026-12-17",
        "prompt": PROMPT,
        "trialsPerRoute": TRIALS,
        "method": "Direct streaming HTTP requests measure TTFT and total latency. CLI calls measure total wall time. Secrets are read from opencode auth at runtime and never written.",
        "results": results,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")
    print(json.dumps(payload, indent=2))


if __name__ == "__main__":
    main()
