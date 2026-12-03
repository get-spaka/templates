-- The appointments already reminded the day before (server/remind.ts), so a
-- reminder never goes twice. A move takes its appointment out of it.
CREATE TABLE reminded (
  appointment TEXT PRIMARY KEY,
  at TEXT NOT NULL
);
