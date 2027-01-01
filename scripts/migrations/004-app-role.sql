-- PROPOSED, NOT RUN. Needs Marc's OK (live database change + Netlify env change).
--
-- Why: the website's functions log in as the table owner (neondb_owner), which may
-- also delete orders and drop tables. This adds a login that can do only what the
-- code does:
--   blog_posts     read
--   report_orders  read, add, and update the delivery/payment-state columns
-- It can't delete anything, can't change an order's email, amount, sign or Stripe id,
-- and can't change the table structure.
--
-- Running this file alone changes nothing for the live site: the functions keep using
-- the owner login until DATABASE_URL is changed.
--
-- Rollout, in this order:
--   1. Run this file as neondb_owner.
--   2. Set a strong password for wuxing_app outside this repo (Neon console or a
--      private psql session). Never put it in a file: this repo is public.
--   3. Test on a Neon branch with that login: blog list, one order from
--      webhook to delivered.
--   4. Put the new connection string in Netlify's DATABASE_URL and redeploy.
-- Undo: put the owner connection string back in DATABASE_URL and redeploy.
--
-- After this, a new column that the functions UPDATE needs its own GRANT UPDATE.
-- Migrations and manual order resets keep running as neondb_owner.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wuxing_app') THEN
    CREATE ROLE wuxing_app LOGIN;  -- no password yet: nobody can log in with it
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO wuxing_app;

-- blog-posts.ts
GRANT SELECT ON blog_posts TO wuxing_app;

-- stripe-webhook.ts, orders.ts, reading-sweeper.ts, download-report.ts
GRANT SELECT, INSERT ON report_orders TO wuxing_app;
GRANT UPDATE (
  status,
  fulfilled_at,
  reading_status,
  reading_attempts,
  reading_updated_at,
  reading_error,
  delivered_at,
  download_count
) ON report_orders TO wuxing_app;

-- Row level security: any other login added later (or the Neon Data API, now off)
-- sees no rows unless it gets its own policy. The owner is not affected.
-- Buyers have no accounts, so there is no user to scope rows to; the functions look
-- an order up by its Stripe session id.
ALTER TABLE report_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_select_orders ON report_orders;
CREATE POLICY app_select_orders ON report_orders FOR SELECT TO wuxing_app USING (true);
DROP POLICY IF EXISTS app_insert_orders ON report_orders;
CREATE POLICY app_insert_orders ON report_orders FOR INSERT TO wuxing_app WITH CHECK (true);
DROP POLICY IF EXISTS app_update_orders ON report_orders;
CREATE POLICY app_update_orders ON report_orders FOR UPDATE TO wuxing_app USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_read_published_posts ON blog_posts;
CREATE POLICY app_read_published_posts ON blog_posts FOR SELECT TO wuxing_app USING (is_published = true);

COMMIT;
