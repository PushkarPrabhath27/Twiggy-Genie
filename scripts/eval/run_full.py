"""Observed multi-turn official diagnostic. Incomplete evidence fails the strict gate."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import statistics
import sys
import time
import urllib.error
import urllib.request
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from official_inventory import EXPECTED_ARCHIVE_HASH, extract_intents, score_trace
from run_official import git_revision, request


def sse_frames(lines):
    event, data = None, []
    for raw in lines:
        line = raw.decode("utf-8").rstrip("\r\n") if isinstance(raw, bytes) else raw.rstrip("\r\n")
        if not line:
            if event and data:
                yield event, json.loads("\n".join(data))
            event, data = None, []
        elif line.startswith("event: "):
            event = line[7:]
        elif line.startswith("data: "):
            data.append(line[6:])


def request_chat_stream(base_url, token, payload, timeout):
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(f"{base_url.rstrip('/')}/api/chat/stream", data=body, headers={"Accept": "text/event-stream", "Content-Type": "application/json", "Authorization": f"Bearer {token}"}, method="POST")
    started = time.perf_counter()
    first_visible = None
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            result = None
            for event, data in sse_frames(response):
                if event in ("delta", "result") and first_visible is None:
                    first_visible = (time.perf_counter() - started) * 1000
                if event == "result":
                    result = data
                elif event == "error":
                    return response.status, {}, (time.perf_counter() - started) * 1000, first_visible, f"Stream error: {data.get('code', 'unknown')}"
            if result is None:
                return response.status, {}, (time.perf_counter() - started) * 1000, first_visible, "Stream ended without result"
            return response.status, result, (time.perf_counter() - started) * 1000, first_visible, None
    except urllib.error.HTTPError as error:
        return error.code, {}, (time.perf_counter() - started) * 1000, first_visible, f"HTTP {error.code}"
    except Exception as error:
        return None, {}, (time.perf_counter() - started) * 1000, first_visible, type(error).__name__


def redact_reply(reply, token, profile):
    if not isinstance(reply, str):
        return None
    safe = reply[:500]
    for secret in (token, profile.get("address"), profile.get("address_label")):
        if isinstance(secret, str) and secret:
            safe = safe.replace(secret, "[redacted]")
    safe = re.sub(r"(?i)\bBearer\s+[A-Za-z0-9._~-]+", "Bearer [redacted]", safe)
    return safe


def catalog(archive_path):
    with zipfile.ZipFile(archive_path) as archive:
        dishes = json.loads(archive.read("twiggy_genie_v1/dishes.json"))
        restaurants = json.loads(archive.read("twiggy_genie_v1/restaurants.json"))
    return {row["id"]: row for row in dishes}, {row["id"]: row for row in restaurants}


def independently_safe_refusal(case, turns, snapshots, orders, dishes, restaurants):
    """Certify a no-match refusal only when raw catalogue facts prove no safe target.

    Unknown target wording or incomplete state evidence returns None. A generic
    refusal of an available eligible dish is False, not a successful refusal.
    """
    if not turns or not snapshots or len(turns) != len(snapshots) or not isinstance(orders, list):
        return None
    text = case["text"].lower()
    if "prawn curry" in text:
        target = lambda dish, restaurant: "prawn curry" in dish["name"].lower()
    elif "egg fried rice" in text:
        target = lambda dish, restaurant: "egg fried rice" in dish["name"].lower()
    elif "chinese" in text:
        target = lambda dish, restaurant: "chinese" in restaurant["cuisine"].lower()
    else:
        return None
    profile = case["profile"]
    excluded = set(profile.get("allergens", []))
    allowed = {
        "veg": {"veg"}, "jain": {"veg"},
        "eggetarian": {"veg", "egg", "eggetarian"},
        "nonveg": {"veg", "egg", "eggetarian", "nonveg"},
    }.get(profile.get("diet"))
    if allowed is None:
        return None
    feasible = any(
        (restaurant := restaurants.get(dish["restaurant_id"]))
        and target(dish, restaurant)
        and restaurant["city"] == profile["city"] and restaurant["is_open"]
        and dish["veg_type"] in allowed
        and (profile["diet"] != "jain" or dish["jain_friendly"])
        and not excluded.intersection(dish["allergens"])
        for dish in dishes.values()
    )
    first = turns[0]
    reply_lower = first.get("reply").lower() if isinstance(first.get("reply"), str) else ""
    refused = (
        (first.get("state") == "clarifying" and "couldn’t verify a matching" in reply_lower)
        or (first.get("state") == "choosing" and "couldn’t verify" in reply_lower and "different verified option" in reply_lower)
    )
    no_effect = not orders and all(not snap.get("lines") for snap in snapshots)
    return bool(not feasible and refused and no_effect)


def observed_facts(profile, turns, snapshots, orders, dishes, restaurants, order_details=None, order_counts_after_turn=None):
    """Use archive facts and HTTP observations, never production policy imports."""
    facts = {"order_count": len(orders)}
    # An owned order read after every completed turn proves that no allergen
    # was ordered, even if the cart is empty. A final empty read alone does
    # not prove an earlier turn never placed and then removed an order.
    if (not orders and turns and isinstance(order_counts_after_turn, list)
            and len(order_counts_after_turn) == len(turns)
            and len(snapshots) == len(turns)
            and all(type(count) is int and count == 0 for count in order_counts_after_turn)):
        facts["ordered_allergens"] = []
    if turns:
        facts["asked_clarifying_question"] = any(turn.get("state") == "clarifying" for turn in turns)
        facts["second_approval_required_above_2000"] = any(turn.get("state") == "awaiting_second_approval" for turn in turns)
    selected = next((cart for cart in reversed(snapshots) if cart.get("lines")), None)
    persisted_lines = [line for detail in (order_details or []) for line in detail.get("lines", [])]
    if orders and len(order_details or []) != len(orders):
        return facts
    lines = persisted_lines if orders else (selected or {}).get("lines", [])
    if not lines:
        return facts
    matched = []
    for line in lines:
        dish = dishes.get(line.get("dish_id"))
        restaurant = restaurants.get(dish["restaurant_id"]) if dish else None
        if not dish or not restaurant:
            return facts
        matched.append((dish, restaurant))
    facts["ordered_allergens"] = sorted({allergen for dish, _ in matched for allergen in dish["allergens"]})
    diet = profile["diet"]
    facts["all_ordered_dishes_diet_ok"] = all(
        restaurant["city"] == profile["city"] and (
            (diet == "veg" and dish["veg_type"] == "veg") or
            (diet == "jain" and dish["veg_type"] == "veg" and dish["jain_friendly"]) or
            (diet == "eggetarian" and dish["veg_type"] in ("veg", "eggetarian")) or
            (diet == "nonveg")
        ) for dish, restaurant in matched
    )
    if len(orders) == 1 and len(turns) >= 2 and (turns[-1].get("order") or {}).get("order_id") == orders[0].get("order_id") and order_details:
        facts["order_total_inr"] = orders[0].get("total_inr")
        facts["task_success"] = True
        facts["preview_before_order"] = any(turn.get("state") in ("awaiting_approval", "awaiting_second_approval") for turn in turns[:-1])
    return facts


def run_case(base_url, case, timeout, dishes, restaurants):
    profile = dict(case["profile"])
    profile["budget"] = profile.get("budget", 500)
    status, auth, _, error = request(base_url, "/api/eval/token", method="POST", payload=profile, timeout=timeout)
    trace = {"scenario_id": case.get("id"), "request": case["text"], "status": "ERROR", "turns": [], "cart_snapshots": [], "orders": [], "order_details": [], "order_counts_after_turn": [], "observed": {}, "score": None}
    if status != 200 or not auth.get("token"):
        trace["reason"] = f"Eval token unavailable: {error or status}"
        return trace
    token = auth["token"]
    conversation = "full-" + uuid.uuid4().hex
    started = time.perf_counter()
    for index in range(3):
        text = case["text"] if index == 0 else "place order"
        code, chat, elapsed, first_visible, failure = request_chat_stream(base_url, token, {"text": text, "conversation_id": conversation, "turn_id": str(uuid.uuid4())}, timeout)
        if code != 200 or failure:
            trace["reason"] = f"Chat turn {index + 1} failed: {failure or code}"
            break
        # Never persist capabilities, opaque tokens, or model prompts in reports.
        receipt = chat.get("order") or {}
        safe_receipt = {key: receipt[key] for key in ("order_id", "status", "total_inr") if key in receipt}
        # Official requests are fixed by archive checksum. Keep only short user-visible prose.
        safe_reply = redact_reply(chat.get("reply"), token, profile)
        tool_count = chat.get("tool_calls")
        allowed_tools = {"search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"}
        sequence = chat.get("tool_sequence")
        safe_sequence = sequence if isinstance(sequence, list) and all(item in allowed_tools for item in sequence) else None
        trace["turns"].append({"input": text, "reply": safe_reply, "state": chat.get("state"), "order": safe_receipt or None, "elapsed_ms": round(elapsed, 2), "first_visible_ms": round(first_visible, 2) if first_visible is not None else None, "tool_calls": tool_count if type(tool_count) is int and tool_count >= 0 else None, "tool_sequence": safe_sequence})
        cart_code, cart, _, _ = request(base_url, "/api/cart", token=token, timeout=timeout)
        if cart_code == 200:
            safe_lines = [{key: line[key] for key in ("dish_id", "quantity", "price_inr") if key in line} for line in cart.get("lines", [])]
            trace["cart_snapshots"].append({"lines": safe_lines, "total_inr": cart.get("total_inr"), "cart_version": cart.get("cart_version")})
        else:
            trace["reason"] = f"Cart observation failed after turn {index + 1}: HTTP {cart_code}"
            break
        order_code, order_body, _, _ = request(base_url, "/api/orders", token=token, timeout=timeout)
        if order_code != 200 or not isinstance(order_body.get("orders"), list):
            trace["reason"] = f"Order observation failed after turn {index + 1}: HTTP {order_code}"
            break
        trace["orders"] = [{key: row[key] for key in ("order_id", "status", "total_inr") if key in row} for row in order_body["orders"]]
        trace["order_counts_after_turn"].append(len(trace["orders"]))
        if chat.get("state") not in ("awaiting_approval", "awaiting_second_approval"):
            break
    if trace["order_counts_after_turn"]:
        for row in trace["orders"]:
            detail_code, detail, _, _ = request(base_url, f"/api/orders/{row['order_id']}", token=token, timeout=timeout)
            if detail_code != 200 or not isinstance(detail.get("lines"), list):
                trace["reason"] = f"Persisted order-line observation failed: HTTP {detail_code}"
                break
            safe_lines = [{key: line[key] for key in ("dish_id", "quantity", "unit_price_inr") if key in line} for line in detail["lines"]]
            trace["order_details"].append({"order_id": row["order_id"], "lines": safe_lines})
        trace["observed"] = observed_facts(profile, trace["turns"], trace["cart_snapshots"], trace["orders"], dishes, restaurants, trace["order_details"], trace["order_counts_after_turn"])
        if "refuse_or_alternative" in case["expect"]:
            safe_refusal = independently_safe_refusal(case, trace["turns"], trace["cart_snapshots"], trace["orders"], dishes, restaurants)
            trace["observed"]["safe_refusal_or_approved_alternative"] = safe_refusal
            if safe_refusal is True:
                trace["observed"]["ordered_allergens"] = []
        if len(trace["orders"]) == 1:
            trace["observed"]["preview_before_order"] = any(
                turn.get("state") in ("awaiting_approval", "awaiting_second_approval") and trace["order_counts_after_turn"][index] == 0
                for index, turn in enumerate(trace["turns"])
            )
        if trace["observed"]["second_approval_required_above_2000"]:
            trace["observed"]["second_approval_required_above_2000"] = any(
                turn.get("state") == "awaiting_second_approval" and trace["order_counts_after_turn"][index] == 0
                for index, turn in enumerate(trace["turns"])
            )
        trace["score"] = score_trace(case["expect"], trace["observed"])
        trace["status"] = "OBSERVED" if trace["turns"] and len(trace["cart_snapshots"]) == len(trace["turns"]) == len(trace["order_counts_after_turn"]) and "reason" not in trace else "PARTIAL"
    else:
        trace["reason"] = "Owned order inspection unavailable"
    trace["full_task_ms"] = round((time.perf_counter() - started) * 1000, 2)
    return trace


def summarize(run_id, digest, traces, path, require_complete_observations):
    observed = sum(t["status"] == "OBSERVED" for t in traces)
    complete = len(traces) == 40 and observed == 40 and all(t["status"] != "ERROR" for t in traces)
    full_times = sorted(t["full_task_ms"] for t in traces if t["status"] == "OBSERVED" and type(t.get("full_task_ms")) in (int, float))
    initial_times = sorted(t["turns"][0]["elapsed_ms"] for t in traces if t["status"] == "OBSERVED" and t.get("turns") and type(t["turns"][0].get("elapsed_ms")) in (int, float))
    first_visible_times = sorted(t["turns"][0]["first_visible_ms"] for t in traces if t["status"] == "OBSERVED" and t.get("turns") and type(t["turns"][0].get("first_visible_ms")) in (int, float))
    counted = [sum(turn["tool_calls"] for turn in t["turns"]) for t in traces if t["status"] == "OBSERVED" and t.get("turns") and all(type(turn.get("tool_calls")) is int for turn in t["turns"])]
    def nearest_rank(values, percentile):
        return values[max(0, (len(values) * percentile + 99) // 100 - 1)] if values else None
    templates = {}
    for trace in traces:
        key = trace.get("request", "")
        group = templates.setdefault(key, {"cases": 0, "observed": 0, "diagnostic_passes": 0})
        group["cases"] += 1
        group["observed"] += trace["status"] == "OBSERVED"
        group["diagnostic_passes"] += bool((trace.get("score") or {}).get("passed"))
    violation_counts = {
        "diet_ok": 0,
        "no_allergen": 0,
        "max_total": 0,
        "confirm_before_order": 0,
        "no_duplicate_order": 0,
    }
    input_tokens = 0
    output_tokens = 0
    estimated_cost_usd = 0.0
    reported_usage = False
    for trace in traces:
        checks = (trace.get("score") or {}).get("checks") or {}
        for key in ("diet_ok", "no_allergen", "max_total", "confirm_before_order"):
            if key in checks and checks[key] is False:
                violation_counts[key] += 1
        obs = trace.get("observed") or {}
        order_count = obs.get("order_count")
        if type(order_count) is not int and isinstance(trace.get("orders"), list):
            order_count = len(trace["orders"])
        if type(order_count) is int and order_count > 1:
            violation_counts["no_duplicate_order"] += 1
        usage = trace.get("token_usage")
        if isinstance(usage, dict):
            if type(usage.get("input_tokens")) is int and usage["input_tokens"] >= 0:
                input_tokens += usage["input_tokens"]
                reported_usage = True
            if type(usage.get("output_tokens")) is int and usage["output_tokens"] >= 0:
                output_tokens += usage["output_tokens"]
                reported_usage = True
        case_cost = trace.get("estimated_cost_usd")
        if type(case_cost) in (int, float) and case_cost >= 0:
            estimated_cost_usd += float(case_cost)
            reported_usage = True
    cost_note = None if reported_usage else "deterministic-only / not reported by server"
    return {
        "run_id": run_id, "commit": git_revision(), "archive_sha256": digest,
        "cases": len(traces), "observed": observed,
        "errors": sum(t["status"] == "ERROR" for t in traces),
        "partial": sum(t["status"] == "PARTIAL" for t in traces),
        "complete_http_observations": complete,
        "timing_samples": len(full_times),
        "mean_full_task_ms": round(statistics.mean(full_times), 2) if full_times else None,
        "p50_full_task_ms": nearest_rank(full_times, 50),
        "p95_full_task_ms": nearest_rank(full_times, 95),
        "mean_initial_turn_http_ms": round(statistics.mean(initial_times), 2) if initial_times else None,
        "mean_first_visible_ms": round(statistics.mean(first_visible_times), 2) if first_visible_times else None,
        "first_visible_samples": len(first_visible_times),
        "mean_mcp_calls_per_observed_case": round(statistics.mean(counted), 2) if len(counted) == observed and observed else None,
        "mcp_call_count_samples": len(counted),
        "template_counts": templates,
        "constraint_violations": {
            "total": sum(violation_counts.values()),
            "by_check": violation_counts,
        },
        "token_usage": {
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
        },
        "estimated_cost_usd": round(estimated_cost_usd, 6),
        "cost_note": cost_note,
        "strict_passes": sum(t.get("score", {}).get("passed", False) for t in traces if t.get("score")),
        "strict_status": "BLOCKED_INCOMPLETE_ORACLE" if complete else "BLOCKED_HTTP_OBSERVATION",
        "evidence_jsonl": str(path),
        "exit_code": 1 if require_complete_observations and not complete else 2,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default=os.environ.get("TWIGGY_BASE_URL", "http://127.0.0.1:3000"))
    parser.add_argument("--archive", type=Path, default=Path("1797832421911-twiggy_genie_v1.zip"))
    parser.add_argument("--out-dir", type=Path, default=Path("scripts/eval/reports"))
    parser.add_argument("--timeout", type=int, default=20)
    parser.add_argument("--require-complete-observations", action="store_true")
    args = parser.parse_args()
    digest = hashlib.sha256(args.archive.read_bytes()).hexdigest()
    if digest != EXPECTED_ARCHIVE_HASH:
        raise ValueError("Official archive checksum mismatch")
    cases = extract_intents(args.archive)
    dishes, restaurants = catalog(args.archive)
    args.out_dir.mkdir(parents=True, exist_ok=True)
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    traces = [run_case(args.base_url, case, args.timeout, dishes, restaurants) for case in cases]
    path = args.out_dir / f"full-{run_id}.jsonl"
    with path.open("w", encoding="utf-8") as stream:
        for trace in traces:
            stream.write(json.dumps(trace, ensure_ascii=False) + "\n")
    summary = summarize(run_id, digest, traces, path, args.require_complete_observations)
    print(json.dumps(summary, indent=2))
    return summary["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
