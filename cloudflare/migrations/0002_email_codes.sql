CREATE TABLE email_codes (
  challenge_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  intent TEXT NOT NULL CHECK(intent IN ('login','signup')),
  code_mac TEXT NOT NULL,
  expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX email_codes_by_expiry ON email_codes(expires);
