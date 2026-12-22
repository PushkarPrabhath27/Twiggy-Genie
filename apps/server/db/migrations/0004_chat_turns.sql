ALTER TABLE conversations ADD COLUMN IF NOT EXISTS client_key text;
CREATE UNIQUE INDEX IF NOT EXISTS conversations_owner_key_idx ON conversations(user_id,client_key) WHERE client_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS conversation_turns (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  turn_id text NOT NULL CHECK(length(turn_id) BETWEEN 8 AND 128),
  request_hash bytea NOT NULL,
  turn_sequence bigint NOT NULL CHECK(turn_sequence > 0),
  status text NOT NULL CHECK(status IN ('pending','completed','failed')),
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY(user_id,conversation_id,turn_id),
  UNIQUE(conversation_id,turn_sequence)
);
CREATE INDEX IF NOT EXISTS conversation_turns_owner_recent_idx ON conversation_turns(user_id,conversation_id,turn_sequence DESC);
