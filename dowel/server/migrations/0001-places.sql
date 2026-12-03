-- The places of each session's kind (server/lib/places.ts): its total, from the
-- Kinds datasource, and how many are taken. A registration takes one with
-- `UPDATE … SET taken = taken + 1 WHERE … AND taken < total`: one change means
-- registered, none the waiting list, so two people never get the last place.
CREATE TABLE places (
  session TEXT NOT NULL,
  kind TEXT NOT NULL,
  total INTEGER NOT NULL,
  taken INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (session, kind)
);
