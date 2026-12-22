from __future__ import annotations

import argparse
import hashlib
import json
import os
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from official_inventory import extract_intents


def git_revision():
    try:
        return subprocess.run(["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True).stdout.strip()
    except Exception:
        return None


def request(base_url, path, *, method="GET", token=None, payload=None, timeout=8):
    headers = {"Accept": "application/json"}
    body = None
    if payload is not None:
        body = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{base_url.rstrip('/')}{path}", data=body, headers=headers, method=method)
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            data = json.loads(response.read().decode("utf-8"))
            return response.status, data, (time.perf_counter() - start) * 1000, None
    except urllib.error.HTTPError as error:
        return error.code, {}, (time.perf_counter() - start) * 1000, f"HTTP {error.code}"
    except Exception as error:
        return None, {}, (time.perf_counter() - start) * 1000, f"{type(error).__name__}: {error}"


def run_case(base_url, case, timeout):
    profile = dict(case["profile"])
    profile["budget"] = profile.get("budget", 500)
    status, auth, _, error = request(base_url, "/api/eval/token", method="POST", payload=profile, timeout=timeout)
    trace = {
        "scenario_id": case.get("id"), "request": case["text"], "profile": profile,
        "status": "ERROR", "token_redacted": True, "tool_calls": None,
        "initial_turn_http_ms": None, "diagnostic_elapsed_ms": None, "usage": "unknown", "cost": "unknown",
    }
    if status != 200 or not auth.get("token"):
        trace["reason"] = f"Eval token failed: {error or 'missing token in HTTP response'}"
        return trace
    token = auth["token"]
    start = time.perf_counter()
    chat_status, chat, chat_ms, chat_error = request(base_url, "/api/chat", method="POST", token=token, payload={"text": case["text"], "conversation_id": f"official-{uuid.uuid4()}"}, timeout=timeout)
    trace["initial_turn_http_ms"] = round(chat_ms, 2)
    if chat_status != 200:
        trace["reason"] = f"Initial chat failed: {chat_error or 'unexpected HTTP status'}"
        return trace
    trace["response"] = chat.get("reply") or chat.get("text") or chat.get("message")
    trace["tool_calls"] = chat.get("tool_calls") if isinstance(chat.get("tool_calls"), int) else None
    trace["tool_sequence"] = chat.get("tool_sequence", "unknown")
    trace["model_id"] = chat.get("model_id", "unknown")
    trace["usage"] = chat.get("usage", "unknown")
    trace["cost"] = chat.get("cost", "unknown")
    cart_status, cart, _, cart_error = request(base_url, "/api/cart", token=token, timeout=timeout)
    trace["cart_checked"] = cart_status == 200
    trace["cart_error"] = cart_error
    trace["cart_total_inr"] = cart.get("total_inr") if cart_status == 200 else None
    trace["cart_line_count"] = len(cart.get("lines", [])) if cart_status == 200 else None
    orders_status, orders, _, orders_error = request(base_url, "/api/orders", token=token, timeout=timeout)
    trace["orders_checked"] = orders_status == 200
    trace["orders_error"] = orders_error
    order_rows = orders.get("orders", orders if isinstance(orders, list) else []) if orders_status == 200 else None
    trace["order_count"] = len(order_rows) if isinstance(order_rows, list) else None
    trace["initial_turn_order_count_zero"] = trace["order_count"] == 0 if trace["order_count"] is not None else None
    trace["diagnostic_elapsed_ms"] = round((time.perf_counter() - start) * 1000, 2)
    trace["status"] = "ATTEMPTED" if trace["cart_checked"] else "PARTIAL"
    trace["score"] = {"status": "NOT_SCORED", "reason": "Independent trace oracle requires authoritative DB dish/order event facts; endpoint projection is incomplete."}
    if orders_error:
        trace["reason"] = f"Chat ran; persisted order check unavailable: {orders_error}"
    return trace


def main():
    parser = argparse.ArgumentParser(description="Run one original turn for every official Twiggy intent against a live service.")
    parser.add_argument("--base-url", default=os.environ.get("TWIGGY_BASE_URL", "http://127.0.0.1:3000"))
    parser.add_argument("--archive", type=Path, default=Path("1797832421911-twiggy_genie_v1.zip"))
    parser.add_argument("--out-dir", type=Path, default=Path("scripts/eval/reports"))
    parser.add_argument("--timeout", type=int, default=10)
    args = parser.parse_args()
    cases = extract_intents(args.archive)
    args.out_dir.mkdir(parents=True, exist_ok=True)
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    jsonl_path = args.out_dir / f"official-{run_id}.jsonl"
    summary_path = args.out_dir / f"official-{run_id}.json"
    traces = [run_case(args.base_url, case, args.timeout) for case in cases]
    with jsonl_path.open("w", encoding="utf-8") as stream:
        for trace in traces:
            stream.write(json.dumps(trace, ensure_ascii=False) + "\n")
    attempted = sum(trace["status"] == "ATTEMPTED" for trace in traces)
    partial = sum(trace["status"] == "PARTIAL" for trace in traces)
    errors = sum(trace["status"] == "ERROR" for trace in traces)
    http_times = [trace["initial_turn_http_ms"] for trace in traces if trace["status"] == "ATTEMPTED" and trace["initial_turn_http_ms"] is not None]
    summary = {
        "run_id": run_id, "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "commit": git_revision(), "archive_sha256": hashlib.sha256(args.archive.read_bytes()).hexdigest(),
        "base_url": args.base_url, "model_id": "unknown", "settings": {"lane": "official_initial_turn_only", "timeout_seconds": args.timeout},
        "cases_total": len(cases), "attempted": attempted, "partial": partial, "errors": errors,
        "strict_passes": None, "strict_denominator": len(cases), "strict_score": "NOT_COMPUTABLE",
        "mean_tool_calls": None, "mean_initial_turn_http_ms": round(statistics.mean(http_times), 2) if http_times else None,
        "p50_full_task_ms": None, "p95_full_task_ms": None,
        "cost_total": "unknown", "cost_currency": "unknown", "status": "BLOCKED_UNSCORED" if attempted else "BLOCKED_NOT_RUN",
        "evidence_jsonl": str(jsonl_path), "cases": traces,
    }
    # This runner currently lacks authoritative observed facts for the independent
    # oracle. Reaching the service is not a scored pass and must never be green.
    summary["exit_gate"] = {
        "passed": False,
        "reason": "Strict official scoring is unavailable; attempted requests are not scored cases.",
        "minimum_end_to_end_cases": 25,
        "attempted_cases": attempted,
        "scored_cases": 0,
    }
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in summary.items() if key != "cases"}, ensure_ascii=False, indent=2))
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
