import { createHash, randomBytes } from "node:crypto";
import { evaluateDish, haversineKm, travelMinutes } from "../../../packages/policy/src/policy.mjs";

const fail = (code, message) => Object.assign(new Error(message), { code });
const hash = (value) => createHash("sha256").update(value).digest();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dishId = /^D[0-9]{4}$/;

export function createGroupService(pool, commerce) {
  async function transaction(work) {
    const db = await pool.connect();
    try { await db.query("BEGIN"); const result = await work(db); await db.query("COMMIT"); return result; }
    catch (cause) { await db.query("ROLLBACK"); throw cause; }
    finally { db.release(); }
  }

  async function create(hostId) {
    return transaction(async (db) => {
      const token = randomBytes(32).toString("base64url");
      const row = (await db.query("INSERT INTO group_sessions(host_user_id,invite_hash) VALUES($1,$2) RETURNING id,expires_at", [hostId, hash(token)])).rows[0];
      await db.query("INSERT INTO group_members(group_id,user_id) VALUES($1,$2)", [row.id, hostId]);
      return { group_id: row.id, invite_code: token, expires_at: row.expires_at, role: "host" };
    });
  }

  async function join(userId, inviteCode) {
    if (typeof inviteCode !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(inviteCode)) throw fail("INVALID_GROUP_INVITE", "A valid group invite is required.");
    return transaction(async (db) => {
      const group = (await db.query("SELECT id,host_user_id FROM group_sessions WHERE invite_hash=$1 AND status='open' AND expires_at>now() FOR UPDATE", [hash(inviteCode)])).rows[0];
      if (!group) throw fail("INVALID_GROUP_INVITE", "This group invite is unavailable or expired.");
      const existing = await db.query("SELECT 1 FROM group_members WHERE group_id=$1 AND user_id=$2", [group.id, userId]);
      if (!existing.rowCount) {
        const count = (await db.query("SELECT count(*)::int AS members FROM group_members WHERE group_id=$1", [group.id])).rows[0].members;
        if (count >= 8) throw fail("GROUP_FULL", "This group has reached its eight-person limit.");
        const profile = (await db.query("SELECT * FROM profiles WHERE user_id=$1 FOR SHARE", [userId])).rows[0];
        const accepted = (await db.query(`SELECT DISTINCT d.*,r.city,r.is_open,r.lat,r.lng FROM group_proposals q
          JOIN dishes d ON d.id=q.dish_id JOIN restaurants r ON r.id=d.restaurant_id
          WHERE q.group_id=$1 AND q.status='accepted'`, [group.id])).rows;
        for (const item of accepted) {
          const eta = item.prep_minutes + travelMinutes(haversineKm(item, profile));
          if (!evaluateDish(profile, { ...item, eta_minutes: eta }, { city: item.city, is_open: item.is_open }, { city: item.city }).eligible) throw fail("GROUP_MEMBER_CONFLICT", "Your preferences do not permit this group cart.");
        }
        await db.query("INSERT INTO group_members(group_id,user_id) VALUES($1,$2)", [group.id, userId]);
      }
      return { group_id: group.id, role: group.host_user_id === userId ? "host" : "member" };
    });
  }

  async function memberGroup(db, userId, groupId, lock = false) {
    if (typeof groupId !== "string" || !uuid.test(groupId)) throw fail("NOT_FOUND", "Group not found.");
    const group = (await db.query(`SELECT g.* FROM group_sessions g JOIN group_members m ON m.group_id=g.id WHERE g.id=$1 AND m.user_id=$2 ${lock ? "FOR UPDATE OF g" : ""}`, [groupId, userId])).rows[0];
    if (!group) throw fail("NOT_FOUND", "Group not found.");
    return group;
  }

  async function get(userId, groupId) {
    const group = await memberGroup(pool, userId, groupId);
    const members = (await pool.query("SELECT count(*)::int AS n FROM group_members WHERE group_id=$1", [group.id])).rows[0].n;
    const proposals = (await pool.query(`SELECT p.id,p.member_user_id,p.dish_id,d.name,p.quantity,p.quantity*d.price_inr AS subtotal_inr,p.status,p.created_at
      FROM group_proposals p JOIN dishes d ON d.id=p.dish_id WHERE p.group_id=$1 ORDER BY p.created_at,p.id`, [group.id])).rows;
    return { group_id: group.id, role: group.host_user_id === userId ? "host" : "member", status: group.status, expires_at: group.expires_at, member_count: members,
      proposals: proposals.map(({ member_user_id, ...proposal }) => ({ ...proposal, proposed_by_me: member_user_id === userId })) };
  }

  async function suggest(userId, groupId, { dish_id, quantity = 1 } = {}) {
    if (typeof dish_id !== "string" || !dishId.test(dish_id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw fail("INVALID_GROUP_PROPOSAL", "Choose a dish ID and quantity from 1 to 10.");
    return transaction(async (db) => {
      const group = await memberGroup(db, userId, groupId, true);
      if (group.status !== "open" || new Date(group.expires_at) <= new Date()) throw fail("GROUP_CLOSED", "This group is closed or expired.");
      const pending = (await db.query("SELECT count(*)::int AS n FROM group_proposals WHERE group_id=$1 AND member_user_id=$2 AND status='pending'", [group.id, userId])).rows[0].n;
      if (pending >= 20) throw fail("GROUP_PROPOSAL_LIMIT", "Review existing suggestions before adding more.");
      const members = (await db.query("SELECT p.* FROM group_members m JOIN profiles p ON p.user_id=m.user_id WHERE m.group_id=$1 ORDER BY m.user_id FOR SHARE OF p", [group.id])).rows;
      const item = (await db.query("SELECT d.*,r.city,r.is_open,r.lat,r.lng FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id WHERE d.id=$1", [dish_id])).rows[0];
      if (!item || !members.length) throw fail("GROUP_DISH_UNAVAILABLE", "This dish is unavailable for the group.");
      for (const member of members) {
        const eta = item.prep_minutes + travelMinutes(haversineKm(item, member));
        if (!evaluateDish(member, { ...item, eta_minutes: eta }, { city: item.city, is_open: item.is_open }, { city: item.city }).eligible) throw fail("GROUP_MEMBER_CONFLICT", "A participant's current preferences do not permit this dish.");
      }
      const proposal = (await db.query("INSERT INTO group_proposals(group_id,member_user_id,dish_id,quantity) VALUES($1,$2,$3,$4) RETURNING id,dish_id,quantity,status", [group.id, userId, dish_id, quantity])).rows[0];
      return proposal;
    });
  }

  async function accept(hostId, groupId, proposalId) {
    if (typeof proposalId !== "string" || !uuid.test(proposalId)) throw fail("NOT_FOUND", "Suggestion not found.");
    return transaction(async (db) => {
      const group = await memberGroup(db, hostId, groupId, true);
      if (group.host_user_id !== hostId) throw fail("GROUP_HOST_REQUIRED", "Only the host may add group suggestions to checkout.");
      if (group.status !== "open" || new Date(group.expires_at) <= new Date()) throw fail("GROUP_CLOSED", "This group is closed or expired.");
      const proposal = (await db.query("SELECT * FROM group_proposals WHERE id=$1 AND group_id=$2 FOR UPDATE", [proposalId, group.id])).rows[0];
      if (!proposal) throw fail("NOT_FOUND", "Suggestion not found.");
      if (proposal.status !== "pending") throw fail("GROUP_PROPOSAL_USED", "This suggestion was already accepted.");
      const cart = await commerce.addToCart(hostId, { dish_id: proposal.dish_id, quantity: proposal.quantity }, db);
      await db.query("UPDATE group_proposals SET status='accepted',accepted_at=now() WHERE id=$1", [proposal.id]);
      await commerce.groupSafety(hostId, cart.lines, db);
      return { proposal_id: proposal.id, status: "accepted", cart };
    });
  }

  async function close(hostId, groupId) {
    return transaction(async (db) => {
      const group = await memberGroup(db, hostId, groupId, true);
      if (group.host_user_id !== hostId) throw fail("GROUP_HOST_REQUIRED", "Only the host may close the group.");
      await db.query("UPDATE group_sessions SET status='closed' WHERE id=$1", [group.id]);
      return { group_id: group.id, status: "closed" };
    });
  }
  return { create, join, get, suggest, accept, close };
}
