-- The polls whose chosen date was announced by e-mail, once each
-- (server/announce.ts): claimed before the e-mails go, so two runs at once
-- announce once.
CREATE TABLE announced (
  poll TEXT PRIMARY KEY,
  option TEXT NOT NULL,
  at TEXT NOT NULL
);
