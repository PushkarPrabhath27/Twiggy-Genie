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
      for (const id of users) await pool.query("DELETE FROM carts WHERE user_id=$1", [id]);
      for (const id of users) await pool.query("DELETE FROM users WHERE id=$1", [id]);
    } finally { await pool.end(); }
  });
  const dish = (await pool.query(`SELECT d.id,d.price_inr,r.lat,r.lng FROM dishes d
    JOIN restaurants r ON r.id=d.restaurant_id
    WHERE r.city='Bengaluru' AND r.is_open=true AND d.veg_type='veg' AND d.allergens='{}'
    ORDER BY d.price_inr,d.id LIMIT 1`)).rows[0];
  assert.ok(dish, "seeded catalogue must contain one unrestricted open Bengaluru dish");
  async function user(budget) {
    const id = (await pool.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0].id;
    users.push(id);
    await pool.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,'Bengaluru',$2,$3,'veg','{}',$4)", [id, dish.lat, dish.lng, budget]);
    return id;
  }
  const host = await user(0);
  const member = await user(10000);
  const outsider = await user(10000);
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
  const accepted = await groups.accept(host, created.group_id, proposal.id);
  assert.equal(accepted.status, "accepted");
  assert.equal(accepted.cart.lines[0].dish_id, dish.id);
  assert.equal(accepted.cart.lines[0].quantity, 1);
  assert.equal((await groups.get(host, created.group_id)).proposals[0].status, "accepted");
  await assert.rejects(groups.accept(host, created.group_id, proposal.id), { code: "GROUP_PROPOSAL_USED" });
  assert.equal((await commerce.viewCart(member)).lines.length, 0, "member never owns the host cart");
  await groups.close(host, created.group_id);
  await assert.rejects(groups.suggest(member, created.group_id, { dish_id: dish.id }), { code: "GROUP_CLOSED" });
});
