-- Who is waiting for a place, by session and kind, the first in line first:
-- the rank is the order of `joined`, then of arrival.
CREATE TABLE waitlist (
  registration TEXT PRIMARY KEY,
  session TEXT NOT NULL,
  kind TEXT NOT NULL,
  joined TEXT NOT NULL
);
CREATE INDEX waitlist_line ON waitlist (session, kind, joined);
