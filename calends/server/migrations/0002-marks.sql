-- An answer's mark for each date of its poll (the date as the poll's record
-- writes it, "2027-01-14 19:00"): yes, if need be (maybe) or no.
CREATE TABLE marks (
  answer INTEGER NOT NULL,
  option TEXT NOT NULL,
  value TEXT NOT NULL CHECK (value IN ('yes', 'maybe', 'no')),
  PRIMARY KEY (answer, option)
);
