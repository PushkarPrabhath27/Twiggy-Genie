ALTER TABLE orders ADD COLUMN IF NOT EXISTS transition_due_at timestamptz DEFAULT now() + interval '5 seconds';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS orders_due_transition_idx ON orders(transition_due_at,id) WHERE transition_due_at IS NOT NULL AND status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY');

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'exploring' CHECK(state IN ('exploring','clarifying','choosing','editing','awaiting_approval','awaiting_second_approval','submitting','tracking')),
  active_constraints jsonb NOT NULL DEFAULT '{}',
  selected_dish_id text REFERENCES dishes(id),
  last_turn_sequence bigint NOT NULL DEFAULT 0 CHECK(last_turn_sequence >= 0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_owner_updated_idx ON conversations(user_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  turn_sequence bigint NOT NULL CHECK(turn_sequence > 0),
  role text NOT NULL CHECK(role IN ('user','assistant','tool')),
  content text NOT NULL,
  tool_name text,
  tool_summary jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(conversation_id,turn_sequence,role)
);
CREATE INDEX IF NOT EXISTS conversation_messages_turn_idx ON conversation_messages(conversation_id,turn_sequence);

CREATE TABLE IF NOT EXISTS pending_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  preview_id uuid NOT NULL REFERENCES previews(id) ON DELETE CASCADE,
  stage smallint NOT NULL CHECK(stage IN (1,2)),
  display_turn_sequence bigint NOT NULL CHECK(display_turn_sequence > 0),
  approval_turn_sequence bigint,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','expired','invalidated')),
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz,
  UNIQUE(preview_id,stage)
);
CREATE INDEX IF NOT EXISTS pending_approvals_owner_idx ON pending_approvals(user_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS idempotency_records (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  operation text NOT NULL,
  idempotency_key text NOT NULL,
  payload_hash bytea NOT NULL,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(user_id,operation,idempotency_key)
);
CREATE INDEX IF NOT EXISTS idempotency_expiry_idx ON idempotency_records(expires_at);
