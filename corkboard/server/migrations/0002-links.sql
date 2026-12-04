-- The private links (/mine?t=<token>): a token drawn at random for each idea
-- proposed, beside the record it opens. The author's e-mail is kept here and
-- never in the record, so no page can show it; the title and details as sent
-- show while the idea waits to be read, when no page can read its record yet.
CREATE TABLE links (
  token TEXT PRIMARY KEY,
  idea TEXT NOT NULL UNIQUE,
  email TEXT,
  title TEXT NOT NULL,
  details TEXT,
  created TEXT NOT NULL
);
