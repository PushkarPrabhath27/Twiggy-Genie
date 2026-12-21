import hashlib, json, sys, zipfile
from pathlib import Path

archive = Path(sys.argv[1] if len(sys.argv) > 1 else "1797832421911-twiggy_genie_v1.zip")
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
expected = "c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f"
if digest != expected:
    raise SystemExit(f"Refusing seed: unexpected archive SHA-256 {digest}")
with zipfile.ZipFile(archive) as z:
    expected_names = {f"twiggy_genie_v1/{name}" for name in ("README.md", "restaurants.json", "restaurants.csv", "dishes.json", "dishes.csv", "intents.json")}
    actual_names = {name for name in z.namelist() if not name.endswith("/")}
    if actual_names != expected_names or any(info.file_size > 20 * 1024 * 1024 for info in z.infolist()):
        raise SystemExit("Refusing seed: invalid archive members or size")
    restaurants = json.loads(z.read("twiggy_genie_v1/restaurants.json"))
    dishes = json.loads(z.read("twiggy_genie_v1/dishes.json"))
if len(restaurants) != 120 or len(dishes) != 3000:
    raise SystemExit("Refusing seed: expected exactly 120 restaurants and 3,000 dishes")
json.dump({"restaurants": restaurants, "dishes": dishes, "sha256": digest}, sys.stdout, ensure_ascii=False)
