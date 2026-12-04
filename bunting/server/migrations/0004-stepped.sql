-- The sign-ups someone stepped out of (server/step-out.ts), each once: the one
-- request that adds its line gives the spot back, even when the button is
-- pressed twice.
CREATE TABLE stepped (
  signup TEXT PRIMARY KEY,
  at TEXT NOT NULL
);
