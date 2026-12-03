-- Examples for the preview, never published: December 12 with one place left
-- to bring something and every fixer's place taken, two fixers waiting;
-- January 9 well under way; November 14 already held. The registrations they
-- point to are the test records of .spaka/test-records/registrations/.
INSERT INTO places (session, kind, total, taken) VALUES
  ('november-14', 'bringing', 24, 21),
  ('november-14', 'fixing', 8, 7),
  ('december-12', 'bringing', 24, 23),
  ('december-12', 'fixing', 8, 8),
  ('january-9', 'bringing', 24, 9),
  ('january-9', 'fixing', 8, 3);

INSERT INTO waitlist (registration, session, kind, joined) VALUES
  ('2026-12-01-0817-w6cq', 'december-12', 'fixing', '2026-12-01T13:17:22Z'),
  ('2026-12-02-2041-b5mf', 'december-12', 'fixing', '2026-12-03T01:41:09Z');

INSERT INTO links (token, registration, created, canceled) VALUES
  ('seed-grace-0d4c', '2026-11-10-1630-n4ge', '2026-11-10T21:30:12Z', NULL),
  ('seed-dana-7b21', '2026-11-20-0912-k3vm', '2026-11-20T14:12:40Z', NULL),
  ('seed-marcus-58e0', '2026-11-22-1438-p8ra', '2026-11-22T19:38:05Z', NULL),
  ('seed-lena-c3f9', '2026-11-25-1906-t2hz', '2026-11-26T00:06:51Z', NULL),
  ('seed-tom-91aa', '2026-11-28-1122-x9dj', '2026-11-28T16:22:30Z', '2026-11-30T15:02:11Z'),
  ('seed-sam-4e67', '2026-12-01-0817-w6cq', '2026-12-01T13:17:22Z', NULL),
  ('seed-priya-a2d8', '2026-12-02-2041-b5mf', '2026-12-03T01:41:09Z', NULL);
