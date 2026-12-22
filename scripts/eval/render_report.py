"""Render a redacted official diagnostic JSONL as a standalone static HTML report."""
from __future__ import annotations

import argparse
import html
import json
from pathlib import Path


def esc(value):
    return html.escape(str(value), quote=True)


def render(traces):
    rows = []
    for trace in traces:
        turns = "".join(
            f"<li><strong>{esc(turn.get('state', 'unknown'))}</strong> — "
            f"{esc(turn.get('elapsed_ms', 'unknown'))} ms; "
            f"receipt {esc((turn.get('order') or {}).get('order_id', 'none'))}</li>"
            for turn in trace.get("turns", [])
        )
        carts = "".join(
            f"<li>{esc(', '.join(str(line.get('dish_id', '?')) for line in cart.get('lines', [])) or 'empty')} — "
            f"₹{esc(cart.get('total_inr', 'unknown'))}</li>"
            for cart in trace.get("cart_snapshots", [])
        )
        checks = "".join(
            f"<li>{esc(key)}: {'pass' if value else 'fail'}</li>"
            for key, value in (trace.get("score") or {}).get("checks", {}).items()
        )
        rows.append(
            f"<section><h2>Case {esc(trace.get('scenario_id', '?'))}: {esc(trace.get('status', '?'))}</h2>"
            f"<p><strong>Request:</strong> {esc(trace.get('request', ''))}</p>"
            f"<p><strong>Observed full task:</strong> {esc(trace.get('full_task_ms', 'unknown'))} ms</p>"
            f"<h3>Turns</h3><ol>{turns}</ol><h3>Cart observations</h3><ol>{carts}</ol>"
            f"<h3>Scorer checks</h3><ul>{checks}</ul></section>"
        )
    return "<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; style-src 'unsafe-inline'\"><title>Twiggy Genie evaluation diagnostic</title><style>body{font:16px/1.5 system-ui;max-width:70rem;margin:2rem auto;padding:0 1rem;color:#17211b}section{border:1px solid #ccd6cf;border-radius:.7rem;padding:1rem;margin:1rem 0}h2{margin-top:0}li{margin:.35rem 0}</style><h1>Twiggy Genie evaluation diagnostic</h1><p>Observed facts only. This report does not certify strict task completion.</p>" + "".join(rows) + "</html>"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jsonl", type=Path)
    parser.add_argument("html", type=Path)
    args = parser.parse_args()
    traces = [json.loads(line) for line in args.jsonl.read_text(encoding="utf-8").splitlines() if line.strip()]
    args.html.write_text(render(traces), encoding="utf-8")


if __name__ == "__main__":
    main()
