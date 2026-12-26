import { randomBytes, createHash } from "node:crypto";
import { evaluateDish, haversineKm, quoteCart, travelMinutes } from "../../../packages/policy/src/policy.mjs";

const DESSERT_TERMS = ["dessert", "gulab jamun", "chocolate brownie"];
export function matchesQuery(dish, restaurant, rawQuery) {
  if (rawQuery === undefined) return true;
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (dish.dish_id.toLowerCase() === q || restaurant.id.toLowerCase() === q) return true;
  const dishName = dish.name.toLowerCase();
  const restName = restaurant.name.toLowerCase();
  if (q === "dessert" || q === "desserts") return DESSERT_TERMS.some((term) => dishName.includes(term));
  return dishName.includes(q) || restName.includes(q);
}
const cityLocations = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 }, Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 }, Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 }, Pune: { lat: 18.5204, lng: 73.8567 },
};
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
const error = (code, message) => Object.assign(new Error(message), { code });
const digest = (value) => createHash("sha256").update(value).digest();
const capability = () => randomBytes(32).toString("base64url");
const dietPermissions = Object.freeze({ veg: ["veg"], jain: ["veg"], eggetarian: ["veg", "egg"], nonveg: ["veg", "egg", "nonveg"] });
export function intersectDiet(profileDiet, requestDiet) {
  if (!requestDiet) return profileDiet;
  const profileAllowed = dietPermissions[profileDiet];
  const requestedAllowed = dietPermissions[requestDiet];
  if (!profileAllowed || !requestedAllowed) return null;
  const intersection = profileAllowed.filter((type) => requestedAllowed.includes(type));
  if (!intersection.length) return null;
  if (profileDiet === "jain" || requestDiet === "jain") return "jain";
  if (intersection.includes("nonveg")) return "nonveg";
  if (intersection.includes("egg")) return "eggetarian";
  return "veg";
}
export function canonicalSnapshot(value) {
  if (Array.isArray(value)) return value.map(canonicalSnapshot);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalSnapshot(value[key])]));
  }
  return value;
}
export const snapshotFingerprint = (value) => createHash("sha256").update(JSON.stringify(canonicalSnapshot(value))).digest("hex");

export function createCommerce(pool) {
  async function lockHostGroups(userId, db) {
    await db.query("SELECT id FROM group_sessions WHERE host_user_id=$1 AND status<>'completed' ORDER BY id FOR UPDATE", [userId]);
  }

  async function groupSafety(userId, lines, db) {
    const { rows } = await db.query(`SELECT g.id AS group_id,g.status,
      EXISTS (SELECT 1 FROM group_proposals q WHERE q.group_id=g.id AND q.status='accepted') AS has_accepted,
      m.user_id,p.version,p.city,p.lat,p.lng,p.diet,p.allergens,p.budget_inr
      FROM group_sessions g JOIN group_members m ON m.group_id=g.id
      JOIN profiles p ON p.user_id=m.user_id
      WHERE g.host_user_id=$1 AND (g.status='open' OR (g.status='closed' AND
        EXISTS (SELECT 1 FROM group_proposals q WHERE q.group_id=g.id AND q.status='accepted')))
      ORDER BY g.id,m.user_id FOR SHARE OF p`, [userId]);
    for (const member of rows.filter((row) => row.has_accepted)) for (const line of lines) {
      const eligible = evaluateDish(member, line, { city: line.city, is_open: line.is_open }, { city: line.city });
      if (!eligible.eligible) throw error("GROUP_MEMBER_CONFLICT", "A participant's current preferences do not permit this group cart.");
    }
    return snapshotFingerprint(rows.map((row) => [row.group_id, row.status, row.has_accepted, row.user_id, row.version]));
  }
  async function profile(userId, db = pool, lock = false) {
    const { rows } = await db.query(`SELECT * FROM profiles WHERE user_id=$1 ${lock ? "FOR UPDATE" : ""}`, [userId]);
    if (!rows[0]) throw error("UNAUTHORIZED", "Profile not found.");
    return rows[0];
  }

  async function currentCart(userId, db = pool, lock = false) {
    const { rows } = await db.query(`SELECT * FROM carts WHERE user_id=$1 AND status='active' ${lock ? "FOR UPDATE" : ""}`, [userId]);
    if (rows[0]) return rows[0];
    const created = await db.query("INSERT INTO carts(user_id) VALUES($1) ON CONFLICT (user_id) WHERE status='active' DO NOTHING RETURNING *", [userId]);
    if (created.rows[0]) return created.rows[0];
    const existing = await db.query(`SELECT * FROM carts WHERE user_id=$1 AND status='active' ${lock ? "FOR UPDATE" : ""}`, [userId]);
    return existing.rows[0];
  }

  async function linesFor(cartId, userProfile, db = pool) {
    const { rows } = await db.query(`SELECT cl.quantity,d.*,r.name AS restaurant_name,r.city,r.is_open,r.lat,r.lng
      FROM cart_lines cl JOIN dishes d ON d.id=cl.dish_id JOIN restaurants r ON r.id=d.restaurant_id
      WHERE cl.cart_id=$1 ORDER BY d.id`, [cartId]);
    return rows.map((row) => {
      const distance = haversineKm({ lat: row.lat, lng: row.lng }, { lat: userProfile.lat, lng: userProfile.lng });
      const travel = travelMinutes(distance);
      return { dish_id: row.id, name: row.name, restaurant_id: row.restaurant_id,
        restaurant_name: row.restaurant_name, city: row.city, is_open: row.is_open,
        veg_type: row.veg_type, jain_friendly: row.jain_friendly, allergens: row.allergens,
        spice_level: row.spice_level, quantity: row.quantity, price_inr: row.price_inr,
        prep_minutes: row.prep_minutes, travel_minutes: travel, eta_minutes: row.prep_minutes + travel };
    });
  }

  function assessCart(userProfile, cart, lines) {
    const constraints = cart.request_constraints ?? {};
    const quote = quoteCart(lines, { budget_inr: userProfile.budget_inr ?? undefined, max_total_inr: constraints.max_total_inr, max_eta_minutes: constraints.max_eta_minutes });
    const blockers = [...quote.reason_codes];
    const parents = new Set(lines.map((line) => line.restaurant_id));
    if (parents.size > 1) blockers.push("MULTI_RESTAURANT");
    for (const line of lines) {
      const effectiveDiet = intersectDiet(userProfile.diet, constraints.request_diet);
      const assessment = evaluateDish(userProfile, { ...line, veg_type: line.veg_type }, { city: line.city, is_open: line.is_open }, { ...constraints, diet: effectiveDiet, city: userProfile.city });
      blockers.push(...assessment.reason_codes);
    }
    return { cart_version: cart.version, lines, total_inr: quote.total_inr, eta_minutes: quote.eta_minutes, blockers: [...new Set(blockers)] };
  }

  async function viewCart(userId, db = pool) {
    const userProfile = await profile(userId, db);
    const cart = await currentCart(userId, db);
    return assessCart(userProfile, cart, await linesFor(cart.id, userProfile, db));
  }

  async function transaction(callback) {
    const db = await pool.connect();
    try { await db.query("BEGIN"); const result = await callback(db); await db.query("COMMIT"); return result; }
    catch (cause) { await db.query("ROLLBACK"); throw cause; }
    finally { db.release(); }
  }

  async function getMenu(userId, { restaurant_id }) {
    const userProfile = await profile(userId);
    const restaurant = (await pool.query("SELECT * FROM restaurants WHERE id=$1", [restaurant_id])).rows[0];
    if (!restaurant) throw error("NOT_FOUND", "Restaurant not found.");
    const rows = (await pool.query("SELECT * FROM dishes WHERE restaurant_id=$1 ORDER BY id", [restaurant_id])).rows;
    return { restaurant: { id: restaurant.id, name: restaurant.name, city: restaurant.city, cuisine: restaurant.cuisine, rating: Number(restaurant.rating), is_open: restaurant.is_open },
      dishes: rows.map((dish) => {
        const distance = haversineKm(restaurant, userProfile);
        const eta = dish.prep_minutes + travelMinutes(distance);
        return { dish_id: dish.id, name: dish.name, veg_type: dish.veg_type, jain_friendly: dish.jain_friendly,
          allergens: dish.allergens, spice_level: dish.spice_level, price_inr: dish.price_inr,
          prep_minutes: dish.prep_minutes, rating: Number(dish.rating), eta_minutes: eta,
          eligibility: evaluateDish(userProfile, { ...dish, eta_minutes: eta }, restaurant, { city: userProfile.city }) };
      }) };
  }

  async function searchRestaurants(userId, args = {}) {
    const userProfile = await profile(userId);
    if (args.city !== undefined && args.city !== userProfile.city) {
      throw error("CITY_MISMATCH", `Requested city '${args.city}' does not match your saved profile city '${userProfile.city}'.`);
    }
    const city = args.city ?? userProfile.city;
    const { rows } = await pool.query("SELECT id FROM restaurants WHERE city=$1 ORDER BY rating DESC,id LIMIT 120", [city]);
    const results = [];
    for (const row of rows) {
      const menu = await getMenu(userId, { restaurant_id: row.id });
      const matches = menu.dishes.map((dish) => ({ ...dish, request_eligibility: evaluateDish(userProfile, dish, { city: menu.restaurant.city, is_open: menu.restaurant.is_open }, { diet: args.veg, allergens: args.allergens ?? [], city: userProfile.city }) })).filter((dish) => dish.eligibility.eligible && dish.request_eligibility.eligible &&
        (args.cuisine === undefined || menu.restaurant.cuisine.toLowerCase().includes(args.cuisine.toLowerCase())) &&
        (args.min_rating === undefined || menu.restaurant.rating >= args.min_rating) &&
        (args.max_price === undefined || dish.price_inr * (args.quantity ?? 1) <= args.max_price) &&
        (args.max_eta_minutes === undefined || dish.eta_minutes <= args.max_eta_minutes) &&
        matchesQuery(dish, menu.restaurant, args.query) &&
        (args.max_spice_level === undefined || dish.spice_level <= args.max_spice_level) &&
        (args.min_spice_level === undefined || dish.spice_level >= args.min_spice_level)).map((dish) => ({
          ...dish,
          match_evidence: {
            dish_id: dish.dish_id,
            city: menu.restaurant.city,
            restaurant_open: menu.restaurant.is_open,
            requested_diet: args.veg ?? userProfile.diet,
            requested_exclusions: dish.request_eligibility.evidence.requested_exclusions,
            quantity: args.quantity ?? 1,
            total_for_quantity_inr: dish.price_inr * (args.quantity ?? 1),
            max_price_inr: args.max_price ?? null,
            eta_minutes: dish.eta_minutes,
            max_eta_minutes: args.max_eta_minutes ?? null,
            spice_level: dish.spice_level,
            min_spice_level: args.min_spice_level ?? null,
            max_spice_level: args.max_spice_level ?? null,
          },
        }));
      if (matches.length) results.push({ ...menu.restaurant, dishes: matches.slice(0, 5) });
    }
    return { restaurants: results.slice(args.offset ?? 0, (args.offset ?? 0) + (args.limit ?? 20)), count: results.length, city };
  }

  async function addToCart(userId, args, existingDb) {
    const edit = async (db) => {
      if (!existingDb) await lockHostGroups(userId, db);
      const userProfile = await profile(userId, db, true);
      const cart = await currentCart(userId, db, true);
      if (args.expected_cart_version !== undefined && args.expected_cart_version !== cart.version) throw error("CART_CHANGED", "Refresh the cart before editing.");
      if (args.operation === "constraints_only") {
        const old = cart.request_constraints ?? {};
        const next = { ...old };
        if (args.request_diet !== undefined) {
          const permitted = dietPermissions;
          if (!permitted[args.request_diet]) throw error("INVALID_CONSTRAINT", "Unsupported request diet.");
          if (intersectDiet(userProfile.diet, args.request_diet) !== args.request_diet) throw error("CONSTRAINT_RELAXATION", "A request cannot be less restrictive than the saved profile.");
          if (old.request_diet && !permitted[args.request_diet].every((type) => permitted[old.request_diet].includes(type))) throw error("CONSTRAINT_RELAXATION", "Relaxing a diet restriction needs a separate confirmed edit.");
          if (old.request_diet === "jain" && args.request_diet !== "jain") throw error("CONSTRAINT_RELAXATION", "Relaxing Jain requirements needs a separate confirmed edit.");
          next.request_diet = args.request_diet;
        }
        for (const key of ["max_total_inr", "max_eta_minutes"]) {
          if (args[key] !== undefined) {
            if (!Number.isSafeInteger(args[key]) || args[key] < 0) throw error("INVALID_CONSTRAINT", "Constraint must be a non-negative integer.");
            if (old[key] !== undefined && args[key] > old[key]) throw error("CONSTRAINT_RELAXATION", "Relaxing a limit needs a separate confirmed edit.");
            next[key] = args[key];
          }
        }
        const priorAllergens = new Set(old.allergens ?? []);
        for (const allergen of args.excluded_allergens ?? []) priorAllergens.add(allergen);
        next.allergens = [...priorAllergens];
        await db.query("UPDATE carts SET request_constraints=$2,version=version+1,updated_at=now() WHERE id=$1", [cart.id, JSON.stringify(next)]);
        await db.query("UPDATE previews SET consumed_at=now() WHERE cart_id=$1 AND consumed_at IS NULL", [cart.id]);
        const result = await viewCart(userId, db);
        await groupSafety(userId, result.lines, db);
        return result;
      }
      if (args.operation && !["add", "set", "remove"].includes(args.operation)) throw error("UNSUPPORTED_EDIT", "This cart operation is not available.");
      if (!args.dish_id) throw error("INVALID_DISH", "Dish ID is required.");
      const requestedQuantity = args.quantity ?? 1;
      if (!Number.isSafeInteger(requestedQuantity) || requestedQuantity < 0 || requestedQuantity > 99) throw error("INVALID_QUANTITY", "Quantity must be from 0 to 99.");
      const dish = (await db.query(`SELECT d.*,r.city,r.is_open,r.lat,r.lng FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id WHERE d.id=$1`, [args.dish_id])).rows[0];
      if (!dish) throw error("NOT_FOUND", "Dish not found.");
      const current = await linesFor(cart.id, userProfile, db);
      const previousQuantity = current.find((line) => line.dish_id === dish.id)?.quantity ?? 0;
      const quantity = args.operation === "remove" ? 0 : args.operation === "set" ? requestedQuantity : previousQuantity + requestedQuantity;
      if (quantity > 99) throw error("INVALID_QUANTITY", "The cart allows at most 99 of one dish.");
      const sameRestaurant = current.length === 0 || current.every((line) => line.restaurant_id === dish.restaurant_id || line.dish_id === dish.id);
      if (!sameRestaurant) throw error("MULTI_RESTAURANT", "Clear or replace the cart before choosing another restaurant.");
      const travel = travelMinutes(haversineKm(dish, userProfile));
      const candidate = { ...dish, dish_id: dish.id, quantity, travel_minutes: travel, eta_minutes: dish.prep_minutes + travel };
      const proposed = current.filter((line) => line.dish_id !== dish.id);
      if (quantity > 0) proposed.push(candidate);
      const assessed = assessCart(userProfile, cart, proposed);
      if (assessed.blockers.length && args.operation !== "remove") throw error(assessed.blockers[0], `Cart edit blocked: ${assessed.blockers.join(", ")}.`);
      await db.query("DELETE FROM cart_lines WHERE cart_id=$1 AND dish_id=$2", [cart.id, dish.id]);
      if (quantity > 0) await db.query("INSERT INTO cart_lines(cart_id,dish_id,quantity) VALUES($1,$2,$3)", [cart.id, dish.id, quantity]);
      await db.query("UPDATE carts SET version=version+1,updated_at=now() WHERE id=$1", [cart.id]);
      await db.query("UPDATE previews SET consumed_at=now() WHERE cart_id=$1 AND consumed_at IS NULL", [cart.id]);
      const result = await viewCart(userId, db);
      if (args.operation !== "remove") await groupSafety(userId, result.lines, db);
      return result;
    };
    return existingDb ? edit(existingDb) : transaction(edit);
  }

  async function previewOrder(userId) {
    return transaction(async (db) => {
      await lockHostGroups(userId, db);
      const userProfile = await profile(userId, db, true);
      const cart = await currentCart(userId, db, true);
      const quote = assessCart(userProfile, cart, await linesFor(cart.id, userProfile, db));
      if (!quote.lines.length) throw error("EMPTY_CART", "Add a dish before previewing.");
      if (quote.blockers.length) throw error(quote.blockers[0], "Cart needs changes before checkout.");
      const groupFingerprint = await groupSafety(userId, quote.lines, db);
      await db.query("UPDATE previews SET consumed_at=now() WHERE cart_id=$1 AND consumed_at IS NULL", [cart.id]);
      const token = capability();
      await db.query("INSERT INTO previews(id,user_id,cart_id,cart_version,snapshot,expires_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,now()+interval '5 minutes')", [userId, cart.id, cart.version, JSON.stringify({ ...quote, token_hash: digest(token).toString("hex"), profile_version: userProfile.version, group_fingerprint: groupFingerprint })]);
      return { ...quote, confirmation_id: token, expires_at: new Date(Date.now() + 300000).toISOString(), approval_stage: 1 };
    });
  }

  async function placeOrder(userId, { confirmation_id, idempotency_key } = {}) {
    if (typeof confirmation_id !== "string" || confirmation_id.length < 20) throw error("INVALID_CONFIRMATION", "A valid confirmation is required.");
    if (idempotency_key !== undefined && (typeof idempotency_key !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(idempotency_key))) throw error("INVALID_CONSTRAINT", "Idempotency key must be 8–128 URL-safe characters.");
    return transaction(async (db) => {
      const hash = digest(confirmation_id).toString("hex");
      await lockHostGroups(userId, db);
      const userProfile = await profile(userId, db, true);
      // The profile lock serializes same-user redemption and key lookup. Check
      // before creating a fresh active cart after a successful placement.
      if (idempotency_key) {
        const prior = (await db.query("SELECT payload_hash,response FROM idempotency_records WHERE user_id=$1 AND operation='place_order' AND idempotency_key=$2", [userId, idempotency_key])).rows[0];
        if (prior) {
          if (!prior.payload_hash.equals(digest(confirmation_id))) throw error("INVALID_CONSTRAINT", "Idempotency key was used for another confirmation.");
          return prior.response;
        }
      }
      const saveResult = async (response) => {
        if (idempotency_key) await db.query("INSERT INTO idempotency_records(user_id,operation,idempotency_key,payload_hash,response,expires_at) VALUES($1,'place_order',$2,$3,$4,now()+interval '1 day')", [userId, idempotency_key, digest(confirmation_id), JSON.stringify(response)]);
        return response;
      };
      const lookup = await db.query("SELECT cart_id FROM previews WHERE user_id=$1 AND snapshot->>'token_hash'=$2", [userId, hash]);
      if (!lookup.rows[0]) throw error("INVALID_CONFIRMATION", "Confirmation unavailable.");
      const cart = await currentCart(userId, db, true);
      const found = await db.query("SELECT * FROM previews WHERE user_id=$1 AND snapshot->>'token_hash'=$2 FOR UPDATE", [userId, hash]);
      const preview = found.rows[0];
      if (!preview) throw error("INVALID_CONFIRMATION", "Confirmation unavailable.");
      if (preview.consumed_at) throw error("CONFIRMATION_USED", "Confirmation already used.");
      if (new Date(preview.expires_at).getTime() <= Date.now()) throw error("PREVIEW_EXPIRED", "Preview expired.");
      if (cart.id !== preview.cart_id || cart.version !== preview.cart_version || userProfile.version !== preview.snapshot.profile_version) throw error("CART_CHANGED", "Cart or profile changed. Preview again.");
      const current = assessCart(userProfile, cart, await linesFor(cart.id, userProfile, db));
      const groupFingerprint = await groupSafety(userId, current.lines, db);
      if (groupFingerprint !== preview.snapshot.group_fingerprint) throw error("CART_CHANGED", "Group membership or preferences changed. Preview again.");
      const displayed = { cart_version: preview.snapshot.cart_version, lines: preview.snapshot.lines, total_inr: preview.snapshot.total_inr, eta_minutes: preview.snapshot.eta_minutes, blockers: preview.snapshot.blockers };
      if (current.blockers.length || snapshotFingerprint(current) !== snapshotFingerprint(displayed)) throw error("CART_CHANGED", "Order facts changed. Preview again.");
      await db.query("UPDATE previews SET consumed_at=now() WHERE id=$1", [preview.id]);
      if (preview.stage === 1 && current.total_inr > 2000) {
        const second = capability();
        await db.query("INSERT INTO previews(user_id,cart_id,cart_version,snapshot,expires_at,stage) VALUES($1,$2,$3,$4,now()+interval '5 minutes',2)", [userId, cart.id, cart.version, JSON.stringify({ ...preview.snapshot, token_hash: digest(second).toString("hex") })]);
        return saveResult({ code: "SECOND_CONFIRMATION_REQUIRED", confirmation_id: second, total_inr: current.total_inr, approval_stage: 2 });
      }
      const order = (await db.query("INSERT INTO orders(user_id,status,total_inr,address_snapshot) VALUES($1,'PLACED',$2,$3) RETURNING *", [userId, current.total_inr, userProfile.address_label])).rows[0];
      for (const line of current.lines) await db.query("INSERT INTO order_lines(order_id,dish_id,dish_name,restaurant_id,quantity,unit_price_inr) VALUES($1,$2,$3,$4,$5,$6)", [order.id, line.dish_id, line.name, line.restaurant_id, line.quantity, line.price_inr]);
      await db.query("INSERT INTO order_events(order_id,sequence,status) VALUES($1,1,'PLACED')", [order.id]);
      await db.query("UPDATE carts SET status='ordered',version=version+1 WHERE id=$1", [cart.id]);
      await db.query("UPDATE group_sessions SET status='completed' WHERE host_user_id=$1 AND status<>'completed' AND EXISTS (SELECT 1 FROM group_proposals q WHERE q.group_id=group_sessions.id AND q.status='accepted')", [userId]);
      return saveResult({ order_id: order.id, status: order.status, total_inr: order.total_inr });
    });
  }

  async function trackOrder(userId, { order_id } = {}) {
    if (order_id !== undefined && !isUuid(order_id)) throw error("INVALID_ORDER_ID", "Order ID must be a valid UUID.");
    const order = order_id
      ? (await pool.query("SELECT * FROM orders WHERE id=$1 AND user_id=$2", [order_id, userId])).rows[0]
      : (await pool.query("SELECT * FROM orders WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1", [userId])).rows[0];
    if (!order) throw error("NOT_FOUND", "Order not found.");
    const events = (await pool.query("SELECT sequence,status,occurred_at FROM order_events WHERE order_id=$1 ORDER BY sequence", [order.id])).rows;
    const lines = (await pool.query("SELECT dish_id,dish_name,restaurant_id,quantity,unit_price_inr FROM order_lines WHERE order_id=$1 ORDER BY dish_id", [order.id])).rows;
    return { order_id: order.id, status: order.status, total_inr: order.total_inr, events, lines };
  }

  async function listOrders(userId) {
    const { rows } = await pool.query(
      `SELECT o.id, o.status, o.total_inr, o.created_at,
        ol.dish_id, COALESCE(d.name, ol.dish_name) AS dish_name,
        ol.restaurant_id, r.name AS restaurant_name,
        ol.quantity, ol.unit_price_inr
       FROM (
         SELECT id, status, total_inr, created_at
         FROM orders
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100
       ) o
       LEFT JOIN order_lines ol ON ol.order_id = o.id
       LEFT JOIN dishes d ON d.id = ol.dish_id
       LEFT JOIN restaurants r ON r.id = ol.restaurant_id
       ORDER BY o.created_at DESC, o.id DESC, ol.dish_id ASC`,
      [userId],
    );
    const byOrder = new Map();
    for (const row of rows) {
      let entry = byOrder.get(row.id);
      if (!entry) {
        entry = { order_id: row.id, status: row.status, total_inr: row.total_inr, created_at: row.created_at, lines: [] };
        byOrder.set(row.id, entry);
      }
      if (row.dish_id) {
        entry.lines.push({
          dish_id: row.dish_id,
          dish_name: row.dish_name,
          restaurant_id: row.restaurant_id,
          restaurant_name: row.restaurant_name,
          quantity: row.quantity,
          unit_price_inr: row.unit_price_inr,
        });
      }
    }
    return { orders: [...byOrder.values()] };
  }

  async function getOrderPreferences(userId) {
    const { rows } = await pool.query(
      `SELECT ol.dish_id,
        COALESCE(d.name, ol.dish_name) AS dish_name,
        ol.restaurant_id,
        r.name AS restaurant_name,
        COUNT(*)::int AS order_count,
        SUM(ol.quantity)::int AS total_quantity,
        MAX(o.created_at) AS last_ordered_at
       FROM orders o
       JOIN order_lines ol ON ol.order_id = o.id
       LEFT JOIN dishes d ON d.id = ol.dish_id
       LEFT JOIN restaurants r ON r.id = ol.restaurant_id
       WHERE o.user_id = $1 AND o.status <> 'CANCELLED'
       GROUP BY ol.dish_id, COALESCE(d.name, ol.dish_name), ol.restaurant_id, r.name
       ORDER BY order_count DESC, total_quantity DESC, last_ordered_at DESC, ol.dish_id ASC
       LIMIT 50`,
      [userId],
    );
    return {
      preferences: rows.map((row) => ({
        dish_id: row.dish_id,
        dish_name: row.dish_name,
        restaurant_id: row.restaurant_id,
        restaurant_name: row.restaurant_name,
        order_count: row.order_count,
        total_quantity: row.total_quantity,
        last_ordered_at: row.last_ordered_at,
      })),
    };
  }

  async function cancelOrder(userId, { order_id } = {}) {
    if (!isUuid(order_id)) throw error("INVALID_ORDER_ID", "Order ID must be a valid UUID.");
    return transaction(async (db) => {
      const order = (await db.query("SELECT * FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE", [order_id, userId])).rows[0];
      if (!order) throw error("NOT_FOUND", "Order not found.");
      if (order.status === "CANCELLED") return { order_id, status: "CANCELLED" };
      if (!(["PLACED", "ACCEPTED"].includes(order.status))) throw error("CANCELLATION_CLOSED", "This order is already being prepared.");
      await db.query("UPDATE orders SET status='CANCELLED',version=version+1 WHERE id=$1", [order_id]);
      await db.query("INSERT INTO order_events(order_id,sequence,status) SELECT $1,COALESCE(MAX(sequence),0)+1,'CANCELLED' FROM order_events WHERE order_id=$1", [order_id]);
      return { order_id, status: "CANCELLED" };
    });
  }

  return { profile, viewCart, searchRestaurants, getMenu, addToCart, previewOrder, placeOrder, trackOrder, listOrders, getOrderPreferences, cancelOrder, groupSafety };
}
