-- Examples for the preview, never published: seven fittings over the coming
-- week, so the rulers open with times already taken. Each falls on the next
-- day of its weekday after today ('+1 day', 'weekday 2' is the next Tuesday),
-- at the studio's time (Mountain Time, roughly: '-7 hours'), whichever day
-- the preview's database is made. A fitting holds its length and the 15
-- minutes after it, a row per quarter hour.
WITH RECURSIVE
  fittings (appointment, day, start, quarters) AS (
    VALUES
      ('example-1', date('now', '-7 hours', '+1 day', 'weekday 2'), 600, 9),
      ('example-2', date('now', '-7 hours', '+1 day', 'weekday 2'), 840, 4),
      ('example-3', date('now', '-7 hours', '+1 day', 'weekday 3'), 540, 4),
      ('example-4', date('now', '-7 hours', '+1 day', 'weekday 3'), 900, 9),
      ('example-5', date('now', '-7 hours', '+1 day', 'weekday 4'), 630, 5),
      ('example-6', date('now', '-7 hours', '+1 day', 'weekday 5'), 810, 9),
      ('example-7', date('now', '-7 hours', '+1 day', 'weekday 6'), 480, 3)
  ),
  quarters (appointment, day, minute, left) AS (
    SELECT appointment, day, start, quarters FROM fittings
    UNION ALL
    SELECT appointment, day, minute + 15, left - 1 FROM quarters WHERE left > 1
  )
INSERT INTO holds (quarter, appointment)
SELECT day || 'T' || printf('%02d:%02d', minute / 60, minute % 60), appointment FROM quarters;

-- A fitting starting in about three hours, with its private link: one that can
-- no longer be moved or canceled online (12 hours before), which the
-- template's tests try. It has no record, so its link opens nothing more.
INSERT INTO holds (quarter, appointment)
VALUES (strftime('%Y-%m-%dT%H:00', 'now', '-7 hours', '+3 hours'), 'example-soon');
INSERT INTO links (token, appointment, origin, created)
VALUES ('example-soon-link', 'example-soon', 'http://localhost', datetime('now'));
