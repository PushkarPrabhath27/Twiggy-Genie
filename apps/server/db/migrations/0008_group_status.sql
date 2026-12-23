ALTER TABLE group_sessions DROP CONSTRAINT group_sessions_status_check;
ALTER TABLE group_sessions ADD CONSTRAINT group_sessions_status_check CHECK(status IN ('open','closed','completed'));
