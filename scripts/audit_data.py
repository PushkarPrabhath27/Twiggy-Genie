from __future__ import annotations

import csv
import hashlib
import io
import json
import sys
import zipfile
from collections import Counter
from pathlib import Path

EXPECTED_SHA256 = "c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f"
EXPECTED_MEMBERS = {
    f"twiggy_genie_v1/{name}" for name in
    ("README.md", "restaurants.json", "restaurants.csv", "dishes.json", "dishes.csv", "intents.json")
}
REQUIRED_CITIES = {"Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"}


def fail(message: str) -> None:
    raise SystemExit(f"DATA AUDIT FAILED: {message}")


def load_json(archive: zipfile.ZipFile, name: str):
    return json.loads(archive.read(f"twiggy_genie_v1/{name}").decode("utf-8"))


def norm_allergens(value):
    if isinstance(value, list):
        return sorted(str(item).strip().lower() for item in value)
    if isinstance(value, str):
        return sorted(item.strip().lower() for item in value.split(";") if item.strip())
    return []


def main() -> None:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "1797832421911-twiggy_genie_v1.zip"
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    with zipfile.ZipFile(path) as archive:
        names = {name for name in archive.namelist() if not name.endswith("/")}
        if names != EXPECTED_MEMBERS:
            fail(f"archive member mismatch: {sorted(names ^ EXPECTED_MEMBERS)}")
        if any(info.file_size > 20 * 1024 * 1024 for info in archive.infolist()):
            fail("archive member exceeds size limit")
        restaurants = load_json(archive, "restaurants.json")
        dishes = load_json(archive, "dishes.json")
        intents = load_json(archive, "intents.json")
        restaurant_csv = list(csv.DictReader(io.StringIO(archive.read("twiggy_genie_v1/restaurants.csv").decode("utf-8-sig"))))
        dish_csv = list(csv.DictReader(io.StringIO(archive.read("twiggy_genie_v1/dishes.csv").decode("utf-8-sig"))))

    if not isinstance(restaurants, list) or not isinstance(dishes, list) or not isinstance(intents, list):
        fail("expected top-level JSON arrays")
    restaurant_by_id = {row["id"]: row for row in restaurants}
    if len(restaurant_by_id) != len(restaurants):
        fail("duplicate restaurant IDs")
    dish_by_id = {row["id"]: row for row in dishes}
    if len(dish_by_id) != len(dishes):
        fail("duplicate dish IDs")
    if len(restaurants) != 120 or len(dishes) != 3000 or len(intents) != 40:
        fail(f"row totals: restaurants={len(restaurants)} dishes={len(dishes)} intents={len(intents)}")
    if {row["city"] for row in restaurants} != REQUIRED_CITIES:
        fail("city set does not match the six expected canonical cities")

    per_parent = Counter(row["restaurant_id"] for row in dishes)
    if set(per_parent) != set(restaurant_by_id) or any(count != 25 for count in per_parent.values()):
        fail("each restaurant must have exactly 25 dishes")
    for index, row in enumerate(restaurants, 1):
        if row["id"] != f"R{index:03d}":
            fail(f"unstable restaurant ID at row {index}")
        if not (-90 <= float(row["lat"]) <= 90 and -180 <= float(row["lng"]) <= 180):
            fail(f"invalid coordinates for {row['id']}")
    for index, row in enumerate(dishes, 1):
        if row["id"] != f"D{index:04d}" or row["restaurant_id"] not in restaurant_by_id:
            fail(f"unstable ID or missing parent for dish row {index}")
        if row["veg_type"] not in {"veg", "egg", "nonveg"}:
            fail(f"invalid veg_type on {row['id']}")
        if not isinstance(row["jain_friendly"], bool):
            fail(f"jain_friendly must be JSON boolean on {row['id']}")
        if not (0 <= int(row["spice_level"]) <= 5):
            fail(f"spice out of range on {row['id']}")
        if int(row["price"]) < 0 or int(row["prep_minutes"]) < 0:
            fail(f"negative money or prep duration on {row['id']}")

    rc_by_id = {row["id"]: row for row in restaurant_csv}
    dc_by_id = {row["id"]: row for row in dish_csv}
    if set(rc_by_id) != set(restaurant_by_id) or set(dc_by_id) != set(dish_by_id):
        fail("CSV IDs differ from JSON IDs")
    for item_id, row in restaurant_by_id.items():
        c = rc_by_id[item_id]
        for field in ("name", "city", "cuisine", "description", "open_hours", "price_band"):
            if str(row[field]) != str(c[field]):
                fail(f"restaurant CSV mismatch {item_id}.{field}")
        for field in ("lat", "lng", "rating"):
            if abs(float(row[field]) - float(c[field])) > 1e-8:
                fail(f"restaurant CSV mismatch {item_id}.{field}")
        if bool(row["is_open"]) != (c["is_open"].strip().lower() == "true"):
            fail(f"restaurant CSV mismatch {item_id}.is_open")
    for item_id, row in dish_by_id.items():
        c = dc_by_id[item_id]
        for field in ("restaurant_id", "name", "veg_type", "spice_level", "price", "prep_minutes"):
            if str(row[field]) != str(c[field]):
                fail(f"dish CSV mismatch {item_id}.{field}")
        if bool(row["jain_friendly"]) != (c["jain_friendly"].strip().lower() == "true"):
            fail(f"dish CSV mismatch {item_id}.jain_friendly")
        if norm_allergens(row["allergens"]) != norm_allergens(c["allergens"]):
            fail(f"dish CSV mismatch {item_id}.allergens")
        if abs(float(row["rating"]) - float(c["rating"])) > 1e-8:
            fail(f"dish CSV mismatch {item_id}.rating")

    spice = Counter(int(row["spice_level"]) for row in dishes)
    city_counts = Counter(row["city"] for row in restaurants)
    open_counts = Counter("open" if row["is_open"] else "closed" for row in restaurants)
    name_pairs = len({(row["restaurant_id"], row["name"]) for row in dishes})
    price_triples = len({(row["restaurant_id"], row["name"], row["price"]) for row in dishes})
    templates = Counter(row["text"] for row in intents)
    result = {
        "archive": str(path),
        "sha256": digest,
        "expected_sha256_matches": digest == EXPECTED_SHA256,
        "restaurants": len(restaurants),
        "dishes": len(dishes),
        "intents": len(intents),
        "distinct_intent_templates": len(templates),
        "restaurant_cities": dict(sorted(city_counts.items())),
        "restaurant_open_state": dict(sorted(open_counts.items())),
        "spice_histogram_0_to_5": [spice[i] for i in range(6)],
        "distinct_restaurant_name_pairs": name_pairs,
        "distinct_restaurant_name_price_triples": price_triples,
        "csv_parity": "pass",
        "checks": ["members", "counts", "IDs", "parents", "25-per-parent", "coordinates", "enums", "booleans", "ranges", "CSV parity"],
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))
    if digest != EXPECTED_SHA256:
        print("WARNING: archive differs from the prompt's observed hash; official catalogue observations need re-audit", file=sys.stderr)


if __name__ == "__main__":
    main()

