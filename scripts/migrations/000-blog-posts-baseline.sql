-- NOT RUN. Records the live blog_posts table, which had no file in this repo.
-- Copied from the live structure on 2027-01-01 (columns, defaults, keys, indexes; no rows).
-- Needed to rebuild the database from scratch. On the live database it changes nothing:
-- everything is IF NOT EXISTS.
-- (idx_blog_posts_slug duplicates the unique key on slug, see 005; left out here.)

CREATE TABLE IF NOT EXISTS blog_posts (
  id VARCHAR(36) PRIMARY KEY,
  slug VARCHAR(255) NOT NULL UNIQUE,
  title VARCHAR(500) NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  cover_image VARCHAR(500),
  author_name VARCHAR(100) NOT NULL,
  tags TEXT[] DEFAULT '{}'::text[],
  read_time INTEGER DEFAULT 5,
  is_published BOOLEAN DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts (is_published, published_at DESC);
