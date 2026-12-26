CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password TEXT,
  google_subject TEXT UNIQUE,
  verified INTEGER NOT NULL DEFAULT 0,
  verification_hash TEXT UNIQUE,
  verification_expires INTEGER,
  reset_hash TEXT UNIQUE,
  reset_expires INTEGER,
  session_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL,
  version INTEGER NOT NULL
);
CREATE INDEX sessions_by_user ON sessions(user_id);
CREATE INDEX sessions_by_expiry ON sessions(expires);

CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  summary TEXT NOT NULL CHECK(json_valid(summary)),
  states TEXT NOT NULL CHECK(json_valid(states))
);
CREATE INDEX runs_by_owner ON runs(owner, created_at DESC, id);

CREATE TABLE crops (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop_key TEXT NOT NULL,
  start_date TEXT NOT NULL,
  harvested_at TEXT,
  tasks TEXT NOT NULL CHECK(json_valid(tasks))
);
CREATE UNIQUE INDEX active_crop_by_owner ON crops(owner) WHERE harvested_at IS NULL;

CREATE TABLE quotas (
  scope TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY(scope, bucket)
);
CREATE INDEX quota_expiry ON quotas(bucket);
