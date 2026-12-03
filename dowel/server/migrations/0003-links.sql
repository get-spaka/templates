-- The private links (/registration?t=<token>): a token drawn at random for each
-- registration, never kept in a record, since pages read records. `canceled`
-- is set once, by the one request that cancels; `origin` is the site's address
-- the registration came from, for the links in the reminders.
CREATE TABLE links (
  token TEXT PRIMARY KEY,
  registration TEXT NOT NULL UNIQUE,
  created TEXT NOT NULL,
  canceled TEXT,
  origin TEXT
);
