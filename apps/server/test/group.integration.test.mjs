import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { createCommerce } from "../src/commerce.mjs";
import { createGroupService } from "../src/group.mjs";

test("group suggestions preserve host approval, ownership and the previous cart on rejection", { skip: !process.env.DATABASE_URL }, async (t) => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const users = [];
  let groupId;
  t.after(async () => {
    try {
      if (groupId) await pool.query("DELETE FROM group_sessions WHERE id=$1", [groupId]);
      for (const id of users) await pool.query("DELETE FROM previews WHERE user_id=$1", [id]);
      for (const id of users) await pool.query("DELETE FROM carts WHERE user_id=$1", [id]);
      for (const id of users) await pool.query("DELETE FROM users WHERE id=$1", [id]);
    } finally { await pool.end(); }
  });
  const dish = (await pool.query(`SELECT d.id,d.price_inr,r.lat,r.lng FROM dishes d
    JOIN restaurants r ON r.id=d.restaurant_id
    WHERE r.city='Bengaluru' AND r.is_open=true AND d.veg_type='veg' AND d.allergens='{}'
    ORDER BY d.price_inr,d.id LIMIT 1`)).rows[0];
  assert.ok(dish, "seeded catalogue must contain one unrestricted open Bengaluru dish");
  async function user(budget, allergens = []) {
    const id = (await pool.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0].id;
    users.push(id);
    await pool.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,'Bengaluru',$2,$3,'veg',$4,$5)", [id, dish.lat, dish.lng, allergens, budget]);
    return id;
  }
  const host = await user(0);
  const member = await user(10000);
  const outsider = await user(10000);
  const late = await user(10000);
  const commerce = createCommerce(pool);
  const groups = createGroupService(pool, commerce);

  const created = await groups.create(host);
  groupId = created.group_id;
  assert.match(created.invite_code, /^[A-Za-z0-9_-]{43}$/);
  await assert.rejects(groups.join(member, "invalid"), { code: "INVALID_GROUP_INVITE" });
  const joined = await groups.join(member, created.invite_code);
  assert.equal(joined.role, "member");
  await assert.rejects(groups.get(outsider, created.group_id), { code: "NOT_FOUND" });
  const proposal = await groups.suggest(member, created.group_id, { dish_id: dish.id, quantity: 1 });
  assert.equal(proposal.status, "pending");
  await assert.rejects(groups.accept(member, created.group_id, proposal.id), { code: "GROUP_HOST_REQUIRED" });
  await assert.rejects(groups.accept(outsider, created.group_id, proposal.id), { code: "NOT_FOUND" });

  const before = await commerce.viewCart(host);
  assert.equal(before.lines.length, 0);
  await assert.rejects(groups.accept(host, created.group_id, proposal.id), { code: "OVER_BUDGET" });
  const after = await commerce.viewCart(host);
  assert.deepEqual(after, before, "failed proposal acceptance must leave host cart intact");
  assert.equal((await groups.get(host, created.group_id)).proposals[0].status, "pending");

  await pool.query("UPDATE profiles SET budget_inr=10000,version=version+1 WHERE user_id=$1", [host]);
  await commerce.addToCart(host, { dish_id: dish.id });
  const beforeJoin = await commerce.previewOrder(host);
  await groups.join(outsider, created.invite_code);
  await assert.rejects(commerce.placeOrder(host, { confirmation_id: beforeJoin.confirmation_id }), { code: "CART_CHANGED" });
  const accepted = await groups.accept(host, created.group_id, proposal.id);
  assert.equal(accepted.status, "accepted");
  assert.equal(accepted.cart.lines[0].dish_id, dish.id);
  assert.equal(accepted.cart.lines[0].quantity, 2);
  assert.equal((await groups.get(host, created.group_id)).proposals[0].status, "accepted");
  await assert.rejects(groups.accept(host, created.group_id, proposal.id), { code: "GROUP_PROPOSAL_USED" });
  assert.equal((await commerce.viewCart(member)).lines.length, 0, "member never owns the host cart");
  const oldPreview = await commerce.previewOrder(host);
  await groups.join(late, created.invite_code);
  await assert.rejects(commerce.placeOrder(host, { confirmation_id: oldPreview.confirmation_id }), { code: "CART_CHANGED" });
  const newerPreview = await commerce.previewOrder(host);
  assert.notEqual(newerPreview.confirmation_id, oldPreview.confirmation_id);
  await groups.close(host, created.group_id);
  await assert.rejects(commerce.placeOrder(host, { confirmation_id: newerPreview.confirmation_id }), { code: "CART_CHANGED" });
  const closedPreview = await commerce.previewOrder(host);
  assert.equal(closedPreview.total_inr, dish.price_inr * 2);
  await assert.rejects(groups.suggest(member, created.group_id, { dish_id: dish.id }), { code: "GROUP_CLOSED" });
});

test("a member's peanut allergy blocks an otherwise host-eligible suggestion", { skip: !process.env.DATABASE_URL }, async (t) => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const users = [];
  let groupId;
  t.after(async () => {
    try {
      if (groupId) await pool.query("DELETE FROM group_sessions WHERE id=$1", [groupId]);
      for (const id of users) await pool.query("DELETE FROM previews WHERE user_id=$1", [id]);
      for (const id of users) await pool.query("DELETE FROM carts WHERE user_id=$1", [id]);
      for (const id of users) await pool.query("DELETE FROM users WHERE id=$1", [id]);
    } finally { await pool.end(); }
  });
  const item = (await pool.query(`SELECT d.id,d.restaurant_id,r.lat,r.lng FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id
    WHERE r.city='Bengaluru' AND r.is_open=true AND d.veg_type='veg' AND 'peanut'=ANY(d.allergens) LIMIT 1`)).rows[0];
  assert.ok(item, "seeded catalogue must have an open vegetarian peanut dish");
  for (const allergens of [[], ["peanut"]]) {
    const id = (await pool.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0].id;
    users.push(id);
    await pool.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,'Bengaluru',$2,$3,'veg',$4,10000)", [id, item.lat, item.lng, allergens]);
  }
  const groups = createGroupService(pool, createCommerce(pool));
  const created = await groups.create(users[0]);
  groupId = created.group_id;
  await groups.join(users[1], created.invite_code);
  await assert.rejects(groups.suggest(users[1], groupId, { dish_id: item.id }), { code: "GROUP_MEMBER_CONFLICT" });
  assert.equal((await groups.get(users[0], groupId)).proposals.length, 0);
  await pool.query("UPDATE profiles SET allergens='{}',version=version+1 WHERE user_id=$1", [users[1]]);
  const proposal = await groups.suggest(users[1], groupId, { dish_id: item.id });
  await groups.accept(users[0], groupId, proposal.id);
  const second = (await pool.query("SELECT id FROM dishes WHERE restaurant_id=$1 AND id<>$2 AND veg_type='veg' AND 'peanut'=ANY(allergens) LIMIT 1", [item.restaurant_id, item.id])).rows[0];
  assert.ok(second, "fixture restaurant must have a second peanut dish");
  await createCommerce(pool).addToCart(users[0], { dish_id: second.id });
  const preview = await createCommerce(pool).previewOrder(users[0]);
  await pool.query("UPDATE profiles SET allergens=ARRAY['peanut'],version=version+1 WHERE user_id=$1", [users[1]]);
  await assert.rejects(createCommerce(pool).placeOrder(users[0], { confirmation_id: preview.confirmation_id }), { code: "GROUP_MEMBER_CONFLICT" });
  const beforeEdit = await createCommerce(pool).viewCart(users[0]);
  await assert.rejects(createCommerce(pool).addToCart(users[0], { operation: "set", dish_id: item.id, quantity: 1 }), { code: "GROUP_MEMBER_CONFLICT" });
  assert.deepEqual(await createCommerce(pool).viewCart(users[0]), beforeEdit, "unsafe direct cart edit must roll back");
  const partlyRepaired = await createCommerce(pool).addToCart(users[0], { operation: "remove", dish_id: item.id });
  assert.deepEqual(partlyRepaired.lines.map((line) => line.dish_id), [second.id]);
  await assert.rejects(createCommerce(pool).previewOrder(users[0]), { code: "GROUP_MEMBER_CONFLICT" });
  const repaired = await createCommerce(pool).addToCart(users[0], { operation: "remove", dish_id: second.id });
  assert.equal(repaired.lines.length, 0);
  await assert.rejects(createCommerce(pool).previewOrder(users[0]), { code: "EMPTY_CART" });
});
