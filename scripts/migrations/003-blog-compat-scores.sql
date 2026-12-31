-- T-1131: two blog posts show compatibility scores that differ from the site's own pair pages.
-- NOT RUN. Live database change: needs Marc's OK. Safe to run twice. Redeploy after running
-- so the pre-built pages pick up the new text.
BEGIN;

UPDATE blog_posts SET content = replace(replace(replace(replace(replace(replace(replace(content,
    'Fire Dog (Score: 93%)', 'Fire Dog (Score: 79%)'),
    'Fire Tiger (Score: 93%)', 'Fire Tiger (Score: 80%)'),
    'Wood Tiger (Score: 96%)', 'Wood Tiger (Score: 82%)'),
    'Wood Dog (Score: 96%)', 'Wood Dog (Score: 81%)'),
    'Earth Goat (Score: 93%)', 'Earth Goat (Score: 78%)'),
    'Water Rat (Score: 22%)', 'Water Rat (Score: 30%)'),
    'Metal Rat (Score: 22%)', 'Metal Rat (Score: 27%)')
WHERE slug = 'best-zodiac-matches-2026-fire-horse';

UPDATE blog_posts SET content = replace(replace(replace(replace(replace(replace(replace(content,
    'Wood Tiger (96%)', 'Wood Tiger (82%)'),
    'Earth Goat (93%)', 'Earth Goat (78%)'),
    'Metal Rooster (92%)', 'Metal Rooster (88%)'),
    'Metal Monkey &amp; Water Rat (93%)', 'Metal Monkey &amp; Water Rat (88%)'),
    'Water Rat &amp; Wood Dragon (98%)', 'Water Rat &amp; Wood Dragon (89%)'),
    'Fire Horse &amp; Water Rat (22%)', 'Fire Horse &amp; Water Rat (30%)'),
    'href="/compatibility/fire-horse/fire-goat"', 'href="/compatibility/fire-goat/fire-horse"')
WHERE slug = 'zodiac-compatibility-by-element';

COMMIT;
