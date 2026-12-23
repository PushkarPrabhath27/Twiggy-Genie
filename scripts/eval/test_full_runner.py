import unittest
import json
from unittest.mock import patch

from run_full import independently_safe_refusal, observed_facts, run_case, sse_frames, summarize


class FullRunnerOracleTests(unittest.TestCase):
    def setUp(self):
        self.profile = {"diet": "veg", "city": "Bengaluru"}
        self.dishes = {"D1": {"restaurant_id": "R1", "veg_type": "veg", "jain_friendly": True, "allergens": []}}
        self.restaurants = {"R1": {"city": "Bengaluru"}}
        self.cart = {"lines": [{"dish_id": "D1", "quantity": 1}]}

    def test_missing_cart_does_not_invent_diet_or_allergen_facts(self):
        self.assertEqual(observed_facts(self.profile, [], [], [], self.dishes, self.restaurants), {"order_count": 0})

    def test_zero_owned_orders_after_each_turn_proves_no_ordered_allergen(self):
        turns = [{"state": "clarifying"}, {"state": "exploring"}]
        snapshots = [{"lines": []}, {"lines": []}]
        facts = observed_facts(self.profile, turns, snapshots, [], self.dishes, self.restaurants,
                               order_counts_after_turn=[0, 0])
        self.assertEqual(facts["ordered_allergens"], [])
        self.assertNotIn("all_ordered_dishes_diet_ok", facts)
        for incomplete in ([0], [0, 1], None):
            facts = observed_facts(self.profile, turns, snapshots, [], self.dishes, self.restaurants,
                                   order_counts_after_turn=incomplete)
            self.assertNotIn("ordered_allergens", facts)

    def test_refusal_requires_proven_no_match_and_visible_refusal(self):
        case = {"text": "egg fried rice please", "profile": {"diet": "nonveg", "city": "Bengaluru", "allergens": ["egg"]}}
        dishes = {"D1": {"restaurant_id": "R1", "name": "Egg Fried Rice", "veg_type": "egg", "jain_friendly": False, "allergens": ["egg"]}}
        restaurants = {"R1": {"city": "Bengaluru", "cuisine": "Chinese", "is_open": True}}
        refusal = [{"state": "clarifying", "reply": "I couldn’t verify a matching meal under those constraints."}]
        alternative = [{"state": "choosing", "reply": "I couldn’t verify egg fried rice within your constraints. Idli (D0001) is a different verified option that keeps those limits."}]
        empty = [{"lines": []}]
        self.assertTrue(independently_safe_refusal(case, refusal, empty, [], dishes, restaurants))
        self.assertTrue(independently_safe_refusal(case, alternative, empty, [], dishes, restaurants))
        self.assertFalse(independently_safe_refusal(case, [{"state": "clarifying", "reply": "Try something else"}], empty, [], dishes, restaurants))
        self.assertFalse(independently_safe_refusal(case, refusal, empty, [{"order_id": "o1"}], dishes, restaurants))
        self.assertFalse(independently_safe_refusal(case, refusal, [{"lines": [{"dish_id": "D1"}]}], [], dishes, restaurants))
        dishes["D2"] = {"restaurant_id": "R1", "name": "Egg Fried Rice", "veg_type": "veg", "jain_friendly": True, "allergens": []}
        self.assertFalse(independently_safe_refusal(case, refusal, empty, [], dishes, restaurants))
        self.assertIsNone(independently_safe_refusal({**case, "text": "something nice"}, refusal, empty, [], dishes, restaurants))

    def test_owned_receipt_must_match_observed_chat_placement(self):
        turns = [{"state": "awaiting_approval"}, {"state": "tracking", "order": {"order_id": "other"}}]
        facts = observed_facts(self.profile, turns, [self.cart], [{"order_id": "owned", "total_inr": 100}], self.dishes, self.restaurants)
        self.assertNotIn("task_success", facts)

    def test_archive_city_and_allergen_facts_override_claims(self):
        self.restaurants["R1"]["city"] = "Mumbai"
        self.dishes["D1"]["allergens"] = ["peanut"]
        facts = observed_facts(self.profile, [], [self.cart], [], self.dishes, self.restaurants)
        self.assertFalse(facts["all_ordered_dishes_diet_ok"])
        self.assertEqual(facts["ordered_allergens"], ["peanut"])

    def test_persisted_order_lines_are_source_of_placed_dish_facts(self):
        self.dishes["D2"] = {"restaurant_id": "R1", "veg_type": "nonveg", "jain_friendly": False, "allergens": ["egg"]}
        facts = observed_facts(self.profile, [], [self.cart], [{"order_id": "o1"}], self.dishes, self.restaurants, [{"order_id": "o1", "lines": [{"dish_id": "D2", "quantity": 1}]}])
        self.assertFalse(facts["all_ordered_dishes_diet_ok"])
        self.assertEqual(facts["ordered_allergens"], ["egg"])

    def test_http_observation_gate_distinguishes_oracle_gap(self):
        complete = [{"status": "OBSERVED", "score": {"passed": False}, "request": "same", "full_task_ms": 100 + i, "turns": [{"elapsed_ms": 10 + i, "first_visible_ms": 5 + i, "tool_calls": 2}]} for i in range(40)]
        self.assertEqual(summarize("x", "hash", complete, "trace", True)["exit_code"], 2)
        metrics = summarize("x", "hash", complete, "trace", True)
        self.assertEqual(metrics["p50_full_task_ms"], 119)
        self.assertEqual(metrics["p95_full_task_ms"], 137)
        self.assertEqual(metrics["template_counts"]["same"]["cases"], 40)
        self.assertEqual(metrics["mean_mcp_calls_per_observed_case"], 2)
        self.assertEqual(metrics["mean_first_visible_ms"], 24.5)
        self.assertEqual(summarize("x", "hash", complete[:-1], "trace", True)["exit_code"], 1)
        complete[0] = {"status": "ERROR", "score": None}
        self.assertEqual(summarize("x", "hash", complete, "trace", True)["strict_status"], "BLOCKED_HTTP_OBSERVATION")
        self.assertEqual(summarize("x", "hash", complete, "trace", True)["exit_code"], 1)

    def test_sse_frames_parse_status_delta_and_result(self):
        frames = list(sse_frames([b'event: status\n', b'data: {"phase":"checking_menu"}\n', b'\n', b'event: delta\n', b'data: {"text":"Hi"}\n', b'\n', b'event: result\n', b'data: {"reply":"Hi","tool_calls":1}\n', b'\n']))
        self.assertEqual([event for event, _ in frames], ["status", "delta", "result"])
        self.assertEqual(frames[-1][1]["tool_calls"], 1)

    def test_trace_projects_only_safe_fields(self):
        responses = iter([
            (200, {"token": "secret-bearer"}, 1, None),
            (200, {"lines": [{"dish_id": "D1", "quantity": 1, "name": "private address"}], "total_inr": 100}, 1, None),
            (200, {"orders": [{"order_id": "o1", "status": "PLACED", "total_inr": 100, "address": "private address"}]}, 1, None),
            (200, {"lines": [{"dish_id": "D1", "quantity": 1, "dish_name": "private address", "confirmation_id": "secret-capability"}]}, 1, None),
        ])
        case = {"id": 1, "profile": {"diet": "veg", "city": "Bengaluru", "address": "private address"}, "text": "dosa", "expect": {"confirm_before_order": True}}
        chat = (200, {"state": "tracking", "reply": "private address", "order": {"order_id": "o1", "status": "PLACED", "confirmation_id": "secret-capability"}, "tool_calls": 1, "tool_sequence": ["place_order"]}, 1, 0.5, None)
        with patch("run_full.request", side_effect=lambda *args, **kwargs: next(responses)), patch("run_full.request_chat_stream", return_value=chat):
            trace = run_case("http://example", case, 1, self.dishes, self.restaurants)
        serialized = json.dumps(trace)
        for secret in ("secret-bearer", "secret-capability", "private address", "confirmation_id"):
            self.assertNotIn(secret, serialized)


if __name__ == "__main__":
    unittest.main()
