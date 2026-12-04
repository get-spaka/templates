-- Who was reminded the day before (server/remind.ts), so that a reminder goes once.
CREATE TABLE reminded (
  email TEXT PRIMARY KEY,
  at TEXT NOT NULL
);
