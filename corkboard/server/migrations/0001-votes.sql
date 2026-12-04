-- One vote per idea from each browser: the voter is an id the browser drew
-- once (scripts/voter.js). The key makes a second vote from the same browser
-- change nothing, and two votes at once both count.
CREATE TABLE votes (
  idea TEXT NOT NULL,
  voter TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (idea, voter)
);
