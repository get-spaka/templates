-- The spots of each row of the sheet (server/lib/sheet.ts): its cap, from the
-- row's record, how many are taken, and how many were given back by someone
-- stepping out and not taken again yet ("1 spot open again"). A spot is taken
-- with `UPDATE takes SET taken = taken + 1 WHERE need = ? AND taken < cap`:
-- none changed means full, so two people never both get the last spot.
CREATE TABLE takes (
  need TEXT PRIMARY KEY,
  taken INTEGER NOT NULL DEFAULT 0,
  cap INTEGER NOT NULL,
  reopened INTEGER NOT NULL DEFAULT 0
);
