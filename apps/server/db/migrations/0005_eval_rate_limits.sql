CREATE TABLE IF NOT EXISTS eval_rate_limits (
  key_hash bytea NOT NULL,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (key_hash, window_start)
);
CREATE INDEX IF NOT EXISTS eval_rate_limits_window_idx ON eval_rate_limits(window_start);
