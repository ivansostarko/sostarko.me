-- Seed data for sostarko.me
-- Idempotent: clears categories/links and re-inserts them. Does NOT touch
-- settings (admin password) or sessions.
-- Apply with: make seed-local   (or make seed-remote)

DELETE FROM links;
DELETE FROM categories;
DELETE FROM sqlite_sequence WHERE name IN ('links', 'categories');

INSERT INTO categories (id, name, slug, description, kind, sort_order) VALUES
  (1, 'Official website & portfolio', 'official-website-portfolio', 'Who I am, what I do and how to reach me.', 'list', 10),
  (2, 'Open-source projects', 'open-source-projects', 'Tools, libraries and web apps — free to use, fork and improve.', 'list', 20),
  (3, 'Open-source games', 'open-source-games', 'Simulators and strategy games built on real-world maps.', 'list', 30),
  (4, 'GitHub', 'github', 'Source code for everything on this page.', 'social', 40),
  (5, 'LinkedIn', 'linkedin', 'Professional profile and experience.', 'social', 50);

-- 1. Official website & portfolio
INSERT INTO links (category_id, title, url, description, github_url, icon, tags, sort_order) VALUES
  (1, 'Portfolio website', 'https://ivan.sostarko.me',
   'My official website and portfolio — background in technology leadership, operations and digital transformation, selected work, experience and contact details.',
   '', 'user', 'Profile,Experience,Contact', 10);

-- 2. Open-source projects
INSERT INTO links (category_id, title, url, description, github_url, icon, tags, sort_order) VALUES
  (2, 'Chords & Tabs', 'https://chords.sostarko.me/',
   'A clean, fast songbook for guitar and ukulele. Browse songs by category and read chords and tabs in a layout made for playing — on your phone, tablet or desktop.',
   'https://github.com/ivansostarko/chords-app', 'music', 'Guitar,Ukulele,Cloudflare D1', 10),
  (2, 'PostScript Examples', 'https://ivansostarko.github.io/postscript-examples/',
   'A collection of example scripts demonstrating what the PostScript language can do — from basic shapes and typography to programmatic graphics.',
   'https://github.com/ivansostarko/postscript-examples', 'code', 'PostScript,Graphics', 20),
  (2, 'OTTO Crypt', 'https://ivansostarko.github.io/projects/otto-crypt/',
   'OTTO is a pragmatic, cross-language encryption format and reference implementation designed for secure messaging and large-file protection.',
   'https://github.com/ivansostarko/otto-crypt', 'lock', 'Encryption,Security,Cross-language', 30),
  (2, 'GitHub Portfolio Theme', 'https://ivansostarko.github.io/',
   'A modern, customizable theme for personal GitHub Pages portfolios — drop in your details and publish a polished developer site in minutes.',
   'https://github.com/ivansostarko/IvanSostarko.github.io', 'layout', 'GitHub Pages,Theme', 40);

-- 3. Open-source games
INSERT INTO links (category_id, title, url, description, github_url, icon, tags, sort_order) VALUES
  (3, 'Vantage UAV', 'https://uav.sostarko.me/',
   'A real-world UAV operations platform that runs in your browser. Fly twelve airframes — from camera quadcopters to MALE fixed-wings — over live 3D maps of real cities. Fly missions, race circuits with global leaderboards, survive dogfight waves or share the airspace in multiplayer.',
   'https://github.com/ivansostarko/vantage-uav', 'plane', 'Browser,3D maps,Multiplayer', 10),
  (3, 'Iron Meridian', 'https://iron-meridian.sostarko.me/',
   'A real-terrain operational wargame where force structure, terrain, logistics and combat power decide where the front moves next.',
   'https://github.com/ivansostarko/iron-meridian', 'map', 'Unity,Cesium,Strategy', 20),
  (3, 'AeroTerra — True-Earth Drone Flight Simulator', 'https://aeroterra.sostarko.me/',
   'A Unity 3D drone flight simulator on real-world maps, powered by Cesium for Unity — photorealistic 3D Tiles, world terrain and OSM buildings — with OpenStreetMap / OpenFreeMap map styles.',
   'https://github.com/ivansostarko/aeroterra', 'drone', 'Unity,Cesium,Simulator', 30);

-- 4–5. Social profiles (rendered as icons)
INSERT INTO links (category_id, title, url, description, github_url, icon, tags, sort_order) VALUES
  (4, 'GitHub', 'https://github.com/ivansostarko', 'Source code for my open-source projects and games.', '', 'github', '', 10),
  (5, 'LinkedIn', 'https://www.linkedin.com/in/ivansostarko/', 'Professional profile and experience.', '', 'linkedin', '', 10);
