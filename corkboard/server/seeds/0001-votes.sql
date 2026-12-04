-- Examples for the preview, never published: the votes of the ideas in
-- .spaka/test-records/ideas/, by made-up voters seed-1, seed-2…, 41 for
-- Sunday hours and so on; and the private link of the idea still waiting
-- to be read.
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 41),
counts(idea, total) AS (
  VALUES
    ('2027-01-12-1015-sund', 41),
    ('2026-11-04-1642-muse', 33),
    ('2026-12-02-0931-seed', 27),
    ('2027-01-05-1120-hots', 24),
    ('2026-12-18-1907-home', 22),
    ('2026-10-21-0845-drop', 21),
    ('2027-01-18-1303-stor', 19),
    ('2027-01-22-1714-book', 17),
    ('2027-01-09-1036-tool', 15),
    ('2026-11-30-1955-late', 14),
    ('2027-01-26-0902-prin', 12),
    ('2027-02-02-1548-larg', 9),
    ('2027-02-08-1121-quie', 6),
    ('2027-01-30-1012-bike', 5),
    ('2027-02-04-0948-knit', 4),
    ('2027-02-06-1405-citi', 3),
    ('2027-02-09-1730-lock', 2)
)
INSERT INTO votes (idea, voter, at)
SELECT counts.idea, 'seed-' || n.i, '2027-02-10T12:00:00Z' FROM counts JOIN n ON n.i <= counts.total;

INSERT INTO links (token, idea, email, title, details, created) VALUES
  ('seed-joan-6f1e', '2027-02-11-1830-puzz', NULL, 'A puzzle swap table', 'Bring a jigsaw puzzle you''ve finished, take one home.', '2027-02-11T23:30:14Z'),
  ('seed-ruth-2b94', '2027-01-12-1015-sund', NULL, 'Sunday afternoon hours', 'Working families can''t come on Saturdays. Even three hours on a Sunday would help a lot.', '2027-01-12T15:15:22Z');
