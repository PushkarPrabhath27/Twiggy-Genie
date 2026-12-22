import unittest

from run_full import observed_facts


class FullRunnerOracleTests(unittest.TestCase):
    def setUp(self):
        self.profile = {"diet": "veg", "city": "Bengaluru"}
        self.dishes = {"D1": {"restaurant_id": "R1", "veg_type": "veg", "jain_friendly": True, "allergens": []}}
        self.restaurants = {"R1": {"city": "Bengaluru"}}
        self.cart = {"lines": [{"dish_id": "D1", "quantity": 1}]}

    def test_missing_cart_does_not_invent_diet_or_allergen_facts(self):
        self.assertEqual(observed_facts(self.profile, [], [], [], self.dishes, self.restaurants), {"order_count": 0})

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


if __name__ == "__main__":
    unittest.main()
