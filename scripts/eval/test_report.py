import unittest

from render_report import render


class ReportTests(unittest.TestCase):
    def test_escapes_request_and_projects_only_safe_fields(self):
        page = render([{
            "scenario_id": 1, "status": "OBSERVED", "request": "<script>alert(1)</script>",
            "token": "secret-bearer", "address": "private address",
            "turns": [{"state": "tracking", "elapsed_ms": 10, "reply": "secret-capability", "order": {"order_id": "o1", "confirmation_id": "secret-capability"}}],
            "cart_snapshots": [{"lines": [{"dish_id": "D1", "name": "secret-capability"}], "total_inr": 100}],
            "score": {"checks": {"diet_ok": False}},
        }])
        self.assertIn("&lt;script&gt;", page)
        self.assertNotIn("<script>", page)
        for secret in ("secret-bearer", "private address", "secret-capability", "confirmation_id"):
            self.assertNotIn(secret, page)
        self.assertIn("D1", page)


if __name__ == "__main__":
    unittest.main()
