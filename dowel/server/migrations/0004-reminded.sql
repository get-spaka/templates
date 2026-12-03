-- Who was reminded the day before (server/remind.ts), so that a reminder goes once.
CREATE TABLE reminded (
  registration TEXT PRIMARY KEY,
  at TEXT NOT NULL
);
