-- One row per person's answer to a poll (a record of Polls, by its id). The
-- answers live here, not in records: each person changes their own, through
-- the private link's token, drawn at random and never shown on a page but
-- theirs. `email` is optional, used once to tell the date, then set to null;
-- `origin` is the site's address the answer came from, for the links in the
-- e-mails a task sends.
CREATE TABLE answers (
  id INTEGER PRIMARY KEY,
  poll TEXT NOT NULL,
  name TEXT NOT NULL,
  note TEXT,
  email TEXT,
  token TEXT NOT NULL UNIQUE,
  origin TEXT,
  created TEXT NOT NULL,
  changed TEXT
);
CREATE INDEX answers_poll ON answers (poll);
