CREATE TABLE group_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 host_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 invite_hash bytea NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX group_sessions_host_idx ON group_sessions(host_user_id,created_at DESC);
CREATE TABLE group_members (
 group_id uuid NOT NULL REFERENCES group_sessions(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 joined_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,user_id)
);
CREATE TABLE group_proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 group_id uuid NOT NULL REFERENCES group_sessions(id) ON DELETE CASCADE,
 member_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 dish_id text NOT NULL REFERENCES dishes(id),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 10),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted')),
 created_at timestamptz NOT NULL DEFAULT now(),
 accepted_at timestamptz,
 FOREIGN KEY(group_id,member_user_id) REFERENCES group_members(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX group_proposals_group_idx ON group_proposals(group_id,created_at,id);
