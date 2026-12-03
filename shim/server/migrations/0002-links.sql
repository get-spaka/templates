-- The private links: a token of 24 random bytes opens one appointment, to see,
-- move or cancel it (/appointment?t=<token>). `origin` is the address the
-- booking was made on, which the reminder's link uses.
CREATE TABLE links (
  token TEXT PRIMARY KEY,
  appointment TEXT NOT NULL UNIQUE,
  origin TEXT NOT NULL,
  created TEXT NOT NULL
);
