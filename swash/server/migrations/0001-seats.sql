-- The places each lesson has taken, by day: a booking adds its people here,
-- only while the session has places left (server/book.ts).
CREATE TABLE seats (
  day TEXT NOT NULL,
  session TEXT NOT NULL,
  taken INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, session)
);
