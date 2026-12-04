-- The private links (/mine?t=<token>): one per e-mail, for all of that
-- person's rows, drawn at random and never kept in a record, since pages read
-- records. `origin` is the site's address the first sign-up came from, for the
-- link in the reminder.
CREATE TABLE links (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created TEXT NOT NULL,
  origin TEXT
);
