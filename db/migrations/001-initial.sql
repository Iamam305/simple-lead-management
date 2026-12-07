CREATE TABLE IF NOT EXISTS auth_owner (
  id INTEGER PRIMARY KEY CHECK (id = 1), email TEXT NOT NULL, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_attempts (
  action TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS imports (
  id TEXT PRIMARY KEY, source TEXT NOT NULL, digest TEXT NOT NULL, row_count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY, import_id TEXT, name TEXT NOT NULL, website TEXT NOT NULL,
  contact TEXT NOT NULL, level TEXT NOT NULL DEFAULT '', working INTEGER NOT NULL DEFAULT 0,
  fields TEXT NOT NULL, search_text TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leads_recent ON leads(updated_at DESC, id);
CREATE INDEX IF NOT EXISTS leads_by_set ON leads(working, updated_at DESC, id);
CREATE TABLE IF NOT EXISTS manual_lead_requests (
  request_id TEXT PRIMARY KEY, lead_id INTEGER NOT NULL REFERENCES leads(id)
);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY, lead_id INTEGER NOT NULL, date TEXT NOT NULL, body TEXT NOT NULL,
  request_id TEXT NOT NULL UNIQUE, FOREIGN KEY (lead_id) REFERENCES leads(id)
);
CREATE INDEX IF NOT EXISTS activity_by_lead ON activity(lead_id, date DESC, id DESC);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
