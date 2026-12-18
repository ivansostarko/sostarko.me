-- Migration 0002: default site configuration (managed in Admin → Config)
-- Keys live in the existing `settings` table. Empty value = feature disabled.
--   ga_measurement_id   Google Analytics 4 measurement ID, e.g. G-ABC123XYZ9
--   clarity_project_id  Microsoft Clarity project ID, e.g. abcd1234ef
--   analytics_consent   '1' = show a cookie banner and load analytics only after consent (GDPR), '0' = load immediately

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('ga_measurement_id', ''),
  ('clarity_project_id', ''),
  ('analytics_consent', '1');
