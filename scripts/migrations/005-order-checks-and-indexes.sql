-- PROPOSED, NOT RUN. Needs Marc's OK (live database change). Optional tidy-up.
-- Independent of 004.
--
-- 1. The database refuses order states the code doesn't know. Checked against the
--    live table on 2027-01-01 with counts only: every row passes. 'test' is included
--    because one test order has that status.
--    A new state (e.g. 'refunded') must be added here BEFORE the code writes it,
--    or the webhook can't save the order.
-- 2. amount_cents loses its default of 999: the webhook always sends the real amount,
--    and a wrong guess is worse than an error.
-- 3. Two indexes are exact copies of the index behind a UNIQUE key. Lookups use the
--    unique one after this.

BEGIN;

ALTER TABLE report_orders
  ADD CONSTRAINT report_orders_status_check
    CHECK (status IN ('pending', 'paid', 'test')),
  ADD CONSTRAINT report_orders_reading_status_check
    CHECK (reading_status IN ('queued', 'generating', 'delivered', 'failed')),  -- NULL = legacy order, passes
  ADD CONSTRAINT report_orders_counts_check
    CHECK (amount_cents >= 0 AND reading_attempts >= 0 AND download_count >= 0);

ALTER TABLE report_orders ALTER COLUMN amount_cents DROP DEFAULT;

DROP INDEX IF EXISTS idx_report_orders_session;  -- same as report_orders_stripe_session_id_key
DROP INDEX IF EXISTS idx_blog_posts_slug;        -- same as blog_posts_slug_key

COMMIT;

-- Undo:
--   ALTER TABLE report_orders
--     DROP CONSTRAINT report_orders_status_check,
--     DROP CONSTRAINT report_orders_reading_status_check,
--     DROP CONSTRAINT report_orders_counts_check,
--     ALTER COLUMN amount_cents SET DEFAULT 999;
--   CREATE INDEX idx_report_orders_session ON report_orders (stripe_session_id);
--   CREATE INDEX idx_blog_posts_slug ON blog_posts (slug);
