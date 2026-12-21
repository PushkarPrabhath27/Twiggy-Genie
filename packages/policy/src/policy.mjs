const DIET_TYPES = Object.freeze({
  veg: new Set(["veg"]),
  jain: new Set(["veg"]),
  eggetarian: new Set(["veg", "egg"]),
  nonveg: new Set(["veg", "egg", "nonveg"]),
});

const ALLERGEN_ALIASES = new Map([
  ["peanuts", "peanut"], ["groundnut", "peanut"], ["groundnuts", "peanut"], ["moongphali", "peanut"],
  ["tree nuts", "tree_nut"], ["tree nut", "tree_nut"], ["almond", "tree_nut"], ["cashew", "tree_nut"],
  ["milk", "dairy"], ["lactose", "dairy"], ["wheat", "gluten"], ["soya", "soy"], ["eggs", "egg"],
  ["prawns", "shellfish"], ["shrimp", "shellfish"],
]);
const KNOWN_ALLERGENS = new Set(["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"]);

export function normalizeAllergen(input) {
  const raw = String(input).trim().toLowerCase().replaceAll("-", " ").replaceAll("_", " ");
  const alias = ALLERGEN_ALIASES.get(raw);
  return alias ?? raw.replace(/s$/, "").replaceAll(" ", "_");
}

export function normalizeAllergens(values = []) {
  const result = new Set();
  for (const value of values) {
    const source = String(value).trim().toLowerCase().replaceAll("-", " ").replaceAll("_", " ");
    const normalized = normalizeAllergen(value);
    if (normalized === "nut" || source === "nuts" || source === "no nuts") { result.add("peanut"); result.add("tree_nut"); }
    else result.add(normalized);
  }
  return result;
}

export function evaluateDish(profile, dish, restaurant, request = {}) {
  const reasons = [];
  const requiredDiet = request.diet ?? profile.diet;
  const allowed = DIET_TYPES[requiredDiet];
  const profileAllowed = DIET_TYPES[profile.diet];
  if (!allowed || !profileAllowed) reasons.push("UNKNOWN_DIET");
  else if (!allowed.has(dish.veg_type) || !profileAllowed.has(dish.veg_type) || ((requiredDiet === "jain" || profile.diet === "jain") && dish.jain_friendly !== true)) reasons.push("DIET_CONFLICT");
  if (!restaurant || restaurant.is_open !== true) reasons.push("CLOSED");
  if (!Array.isArray(dish.allergens) || dish.allergens.some((tag) => typeof tag !== "string")) reasons.push("SAFETY_DATA_UNKNOWN");
  const exclusions = normalizeAllergens([...(profile.allergens ?? []), ...(request.allergens ?? [])]);
  const listed = new Set((Array.isArray(dish.allergens) ? dish.allergens : []).map(normalizeAllergen));
  if ([...exclusions, ...listed].some((tag) => !KNOWN_ALLERGENS.has(tag))) reasons.push("SAFETY_DATA_UNKNOWN");
  if ([...exclusions].some((allergen) => listed.has(allergen))) reasons.push("ALLERGEN_CONFLICT");
  if (dish.veg_type === "egg" && exclusions.has("egg")) reasons.push("ALLERGEN_CONFLICT");
  if (request.max_spice_level !== undefined && (dish.spice_level == null || dish.spice_level > request.max_spice_level)) reasons.push("SPICE_LIMIT");
  if (request.max_price_inr !== undefined && dish.price_inr > request.max_price_inr) reasons.push("PRICE_LIMIT");
  if (request.max_eta_minutes !== undefined && dish.eta_minutes > request.max_eta_minutes) reasons.push("ETA_LIMIT");
  if (request.city && restaurant?.city !== request.city) reasons.push("CITY_MISMATCH");
  const uniqueReasons = [...new Set(reasons)];
  return { eligible: uniqueReasons.length === 0, reason_codes: uniqueReasons, evidence: { diet: requiredDiet, listed_allergens: [...listed].sort(), requested_exclusions: [...exclusions].sort(), restaurant_open: restaurant?.is_open === true } };
}

export function quoteCart(lines, request = {}) {
  const totalInr = lines.reduce((sum, line) => sum + line.price_inr * line.quantity, 0);
  const etaMinutes = lines.length === 0 ? 0 : Math.max(...lines.map((line) => line.prep_minutes)) + Math.max(...lines.map((line) => line.travel_minutes));
  const reasons = [];
  if (request.max_total_inr !== undefined && totalInr > request.max_total_inr) reasons.push("OVER_REQUEST_CAP");
  if (request.budget_inr !== undefined && totalInr > request.budget_inr) reasons.push("OVER_BUDGET");
  if (request.max_eta_minutes !== undefined && etaMinutes > request.max_eta_minutes) reasons.push("ETA_LIMIT");
  return { total_inr: totalInr, eta_minutes: etaMinutes, eligible: reasons.length === 0, reason_codes: reasons };
}

export function haversineKm(a, b) {
  const radians = (value) => (value * Math.PI) / 180;
  const lat = radians(b.lat - a.lat);
  const lng = radians(b.lng - a.lng);
  const term = Math.sin(lat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

export function travelMinutes(distanceKm, speedKmh = 25) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || !Number.isFinite(speedKmh) || speedKmh <= 0) throw new RangeError("Distance and speed must be valid non-negative values.");
  return Math.ceil((60 * distanceKm) / speedKmh);
}
