import { normalizeAllergens } from "../../../packages/policy/src/policy.mjs";

const locations = Object.freeze({
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
});
const diets = new Set(["veg", "jain", "eggetarian", "nonveg"]);
const fail = (code, message) => Object.assign(new Error(message), { code });

function validatePatch(patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw fail("INVALID_PROFILE", "Profile changes must be an object.");
  const allowed = new Set(["city", "address_label", "lat", "lng", "diet", "allergens", "budget_inr"]);
  for (const key of Object.keys(patch)) if (!allowed.has(key)) throw fail("INVALID_PROFILE", `Unsupported profile field: ${key}.`);
  if (patch.city !== undefined && !Object.hasOwn(locations, patch.city)) throw fail("INVALID_PROFILE", "Choose a supported city.");
  if (patch.address_label !== undefined && (typeof patch.address_label !== "string" || patch.address_label.trim().length < 1 || patch.address_label.length > 160)) throw fail("INVALID_PROFILE", "Address label must be 1 to 160 characters.");
  if (patch.diet !== undefined && !diets.has(patch.diet)) throw fail("INVALID_PROFILE", "Choose a supported diet.");
  if (patch.allergens !== undefined && (!Array.isArray(patch.allergens) || patch.allergens.length > 32 || patch.allergens.some((item) => typeof item !== "string" || item.length > 80))) throw fail("INVALID_PROFILE", "Allergens must be a list of short text values.");
  if (patch.budget_inr !== undefined && patch.budget_inr !== null && (!Number.isSafeInteger(patch.budget_inr) || patch.budget_inr < 0)) throw fail("INVALID_PROFILE", "Budget must be a non-negative whole number or null.");
  const hasLat = Object.hasOwn(patch, "lat");
  const hasLng = Object.hasOwn(patch, "lng");
  if (hasLat !== hasLng) throw fail("INVALID_PROFILE", "Latitude and longitude must be updated together.");
  if (hasLat && (!Number.isFinite(patch.lat) || !Number.isFinite(patch.lng) || patch.lat < -90 || patch.lat > 90 || patch.lng < -180 || patch.lng > 180)) throw fail("INVALID_PROFILE", "Coordinates are outside valid ranges.");
}

/**
 * Applies a user-owned profile edit as one transaction. Preview invalidation
 * shares the profile row lock and commit boundary, so no old quote remains live.
 */
export async function updateProfile(pool, userId, patch) {
  validatePatch(patch);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query("SELECT * FROM profiles WHERE user_id=$1 FOR UPDATE", [userId]);
    if (!locked.rows[0]) throw fail("NOT_FOUND", "Profile not found.");
    const old = locked.rows[0];
    const nextCity = patch.city ?? old.city;
    const nextLocation = locations[nextCity];
    const hasCoordinates = Object.hasOwn(patch, "lat");
    const values = {
      city: nextCity,
      address_label: patch.address_label?.trim() ?? old.address_label,
      lat: hasCoordinates ? patch.lat : patch.city && patch.city !== old.city ? nextLocation.lat : old.lat,
      lng: hasCoordinates ? patch.lng : patch.city && patch.city !== old.city ? nextLocation.lng : old.lng,
      diet: patch.diet ?? old.diet,
      allergens: patch.allergens === undefined ? old.allergens : [...normalizeAllergens(patch.allergens)],
      budget_inr: patch.budget_inr === undefined ? old.budget_inr : patch.budget_inr,
    };
    const updated = await client.query(`UPDATE profiles SET city=$2,address_label=$3,lat=$4,lng=$5,diet=$6,allergens=$7,budget_inr=$8,version=version+1,updated_at=now() WHERE user_id=$1 RETURNING *`, [userId, values.city, values.address_label, values.lat, values.lng, values.diet, values.allergens, values.budget_inr]);
    await client.query("UPDATE previews SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL", [userId]);
    await client.query("UPDATE pending_approvals SET status='invalidated',resolved_at=now() WHERE user_id=$1 AND status='pending'", [userId]);
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}
