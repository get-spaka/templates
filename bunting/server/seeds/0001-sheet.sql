-- Examples for the preview, never published: a week before the party, 22 of
-- the 37 spots taken and four rows of eleven full. The first names on the
-- sheet are the test records of .spaka/test-records/signups/, which agree
-- with these counts; Theo and Jon have a private link each.
INSERT INTO takes (need, taken, cap) VALUES
  ('lemonade-2pm', 2, 2),
  ('lemonade-3pm', 1, 2),
  ('lemonade-4pm', 0, 2),
  ('lemonade-5pm', 2, 2),
  ('kids-corner', 1, 2),
  ('dessert', 4, 6),
  ('salad', 6, 6),
  ('ice', 1, 4),
  ('folding-table', 3, 3),
  ('set-up', 2, 4),
  ('clean-up', 0, 4);

INSERT INTO links (token, email, created) VALUES
  ('seed-theo-5b1e', 'theo.banks@example.com', '2027-04-20T19:02:11Z'),
  ('seed-jon-a7c4', 'jon.alvarez@example.com', '2027-04-21T22:41:05Z');
