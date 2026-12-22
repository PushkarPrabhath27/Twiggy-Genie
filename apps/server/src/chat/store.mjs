import { createHash } from "node:crypto";

const fail = (code, message) => Object.assign(new Error(message), { code });
const digest = (value) => createHash("sha256").update(value).digest();

/** Hold the conversation row through MCP work; reserve pool space for commerce. */
export function createConversationStore(pool, { maxConcurrentTurns = 4 } = {}) {
  let active = 0;
  const waiting = [];
  const enter = async () => {
    if (active < maxConcurrentTurns) { active++; return; }
    await new Promise((resolve) => waiting.push(resolve));
    active++;
  };
  const leave = () => { active--; waiting.shift()?.(); };

  async function executeTurn({ userId, conversationId, turnId, text }, runner) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(conversationId) || !/^[A-Za-z0-9_-]{8,128}$/.test(turnId)) throw fail("INVALID_CONSTRAINT", "Invalid conversation or turn ID.");
    await enter();
    let client;
    try {
      client = await pool.connect();
      await client.query("BEGIN");
      await client.query("INSERT INTO conversations(user_id,client_key) VALUES($1,$2) ON CONFLICT (user_id,client_key) WHERE client_key IS NOT NULL DO NOTHING", [userId, conversationId]);
      const conversation = (await client.query("SELECT id,last_turn_sequence,state FROM conversations WHERE user_id=$1 AND client_key=$2 FOR UPDATE", [userId, conversationId])).rows[0];
      const prior = (await client.query("SELECT request_hash,status,response FROM conversation_turns WHERE user_id=$1 AND conversation_id=$2 AND turn_id=$3", [userId, conversation.id, turnId])).rows[0];
      const requestHash = digest(text);
      if (prior) {
        if (!prior.request_hash.equals(requestHash)) throw fail("TURN_ID_REUSED", "This turn ID was used for another message.");
        if (prior.status !== "completed") throw fail("TURN_IN_PROGRESS", "This turn was already submitted.");
        await client.query("COMMIT");
        return prior.response;
      }
      const sequence = Number(conversation.last_turn_sequence) + 1;
      await client.query("UPDATE conversations SET last_turn_sequence=$2,updated_at=now() WHERE id=$1", [conversation.id, sequence]);
      await client.query("INSERT INTO conversation_turns(user_id,conversation_id,turn_id,request_hash,turn_sequence,status) VALUES($1,$2,$3,$4,$5,'pending')", [userId, conversation.id, turnId, requestHash, sequence]);
      const result = await runner({ sequence, previousState: conversation.state });
      await client.query("UPDATE conversation_turns SET status='completed',response=$4,completed_at=now() WHERE user_id=$1 AND conversation_id=$2 AND turn_id=$3", [userId, conversation.id, turnId, JSON.stringify(result)]);
      await client.query("UPDATE conversations SET state=$2,updated_at=now() WHERE id=$1", [conversation.id, result.state ?? "exploring"]);
      await client.query("COMMIT");
      return result;
    } catch (cause) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      throw cause;
    } finally { client?.release(); leave(); }
  }

  return { executeTurn };
}
