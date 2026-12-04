-- Examples for the preview, never published: seven answers to the December
-- poll, whose date was chosen (Thursday, December 10) and not yet announced.
-- Two left an e-mail, which server/announce.ts uses once to tell them the
-- date, then forgets.
INSERT INTO answers (id, poll, name, note, email, token, created) VALUES
  (20, 'december-meeting', 'June', NULL, 'june@example.com', 'seed-dec-june-71c', '2026-11-10T18:00:00Z'),
  (21, 'december-meeting', 'Ana', NULL, NULL, 'seed-dec-ana-745', '2026-11-11T18:00:00Z'),
  (22, 'december-meeting', 'Bev', NULL, NULL, 'seed-dec-bev-76e', '2026-11-12T18:00:00Z'),
  (23, 'december-meeting', 'Carlos', NULL, 'carlos@example.com', 'seed-dec-carlos-797', '2026-11-13T18:00:00Z'),
  (24, 'december-meeting', 'Dee', NULL, NULL, 'seed-dec-dee-7c0', '2026-11-14T18:00:00Z'),
  (25, 'december-meeting', 'Hana', NULL, NULL, 'seed-dec-hana-7e9', '2026-11-15T18:00:00Z'),
  (26, 'december-meeting', 'Ike', NULL, NULL, 'seed-dec-ike-812', '2026-11-16T18:00:00Z');

INSERT INTO marks (answer, option, value) VALUES
  (20, '2026-12-03 19:00', 'no'),
  (20, '2026-12-10 19:00', 'yes'),
  (20, '2026-12-12 16:00', 'maybe'),
  (21, '2026-12-03 19:00', 'yes'),
  (21, '2026-12-10 19:00', 'yes'),
  (21, '2026-12-12 16:00', 'no'),
  (22, '2026-12-03 19:00', 'no'),
  (22, '2026-12-10 19:00', 'yes'),
  (22, '2026-12-12 16:00', 'yes'),
  (23, '2026-12-03 19:00', 'maybe'),
  (23, '2026-12-10 19:00', 'yes'),
  (23, '2026-12-12 16:00', 'no'),
  (24, '2026-12-03 19:00', 'yes'),
  (24, '2026-12-10 19:00', 'maybe'),
  (24, '2026-12-12 16:00', 'no'),
  (25, '2026-12-03 19:00', 'no'),
  (25, '2026-12-10 19:00', 'yes'),
  (25, '2026-12-12 16:00', 'yes'),
  (26, '2026-12-03 19:00', 'yes'),
  (26, '2026-12-10 19:00', 'no'),
  (26, '2026-12-12 16:00', 'yes');
