-- The quarter hours each appointment holds, its time after it kept free
-- included: one row per quarter, "2026-12-08T10:15" at the studio's time. A
-- booking inserts all its quarters in one statement (server/book.ts), and the
-- primary key refuses any quarter another appointment already holds, so two
-- people never get the same time.
CREATE TABLE holds (
  quarter TEXT PRIMARY KEY,
  appointment TEXT NOT NULL
);
CREATE INDEX holds_by_appointment ON holds (appointment);
