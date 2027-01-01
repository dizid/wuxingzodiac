# Database review, 1 January 2027 (T-1174)

Read-only review. No migration was run and no data was changed. Live checks read structure, settings and row counts only, no order contents.

## Engine and hosting

Neon Postgres 17, project `still-resonance-44574632` (`wuxingzodiac`), AWS us-east-2, Free plan, one branch (`main`), database `neondb`.

| Evidence | Shows |
|---|---|
| `src/lib/db.ts`, `netlify/functions/blog-posts.ts`, `stripe-webhook.ts`, `download-report.ts`, `reading-sweeper.ts`, `src/lib/readings/server/orders.ts` | `neon(process.env.DATABASE_URL)` from `@neondatabase/serverless` |
| `CLAUDE.md`, "Deployment" | project, branch, database and login name |
| Neon project settings | Postgres version, region, plan, restore window |

The live structure matches `scripts/migrations/001` and `002`. `blog_posts` had no migration file; `000-blog-posts-baseline.sql` now records it.

## Tables

There is **no readings table**. A reading is written, emailed and discarded; its inputs (name, birth date) are in Stripe's session metadata. `report_orders` holds the order and its delivery state.

- `report_orders` (18 columns): `id`, `stripe_session_id`, `stripe_payment_intent`, `customer_email`, `sign_slug`, `amount_cents`, `currency`, `status`, `download_count`, `max_downloads`, `created_at`, `fulfilled_at`, `expires_at`, `reading_status`, `reading_attempts`, `reading_updated_at`, `reading_error`, `delivered_at`
- `blog_posts` (12 columns): `id`, `slug`, `title`, `excerpt`, `content`, `cover_image`, `author_name`, `tags`, `read_time`, `is_published`, `published_at`, `created_at`

The code never reads `max_downloads` and `expires_at`; the limits it uses are constants in `download-report.ts`.

## Access rules

Browsers can't reach the database: the connection string exists only on the server, the Neon Data API is off, and no key-like text or connection string was found in this repo's git history. Row level security (RLS) is off and there are no policies. All functions share one login, the table owner.

| Operation | `report_orders`: who can do it through the site | `blog_posts` |
|---|---|---|
| Select | `download-report`: anyone with the order's Stripe session id (long and random) sees the delivery status, sign and a masked email. `reading-sweeper`: scheduled, server only | Anyone, published posts only |
| Insert | `stripe-webhook`, after Stripe's signature is verified | Nobody |
| Update | `stripe-webhook` (a paid order is never downgraded); `generate-reading-background` (payment checked again at Stripe, one run at a time, 3 attempts at most); `download-report` (download counter, old orders only) | Nobody |
| Delete | Nobody | Nobody |

Every query is parameterized. Buyers have no accounts, so rows can't be scoped to a user; the session id is the key to one order.

**Gap:** the shared login is the table owner. It may do far more than the code needs: delete orders, change amounts, drop tables. Nothing in the code does this; the risk is a future bug or a leaked connection string. Proposed fix: `004-app-role.sql`.

## Lookup columns

| Column | Used by | Indexed |
|---|---|---|
| `report_orders.stripe_session_id` | webhook, generator, sweeper, status page | yes, unique (plus one duplicate index) |
| `report_orders.id` | download counter | yes, primary key |
| `report_orders.customer_email` | no query in the code; useful for support | yes |
| `report_orders.status`, `reading_status`, `reading_attempts`, `reading_updated_at` | extra conditions after the session id lookup | no, not needed |
| `report_orders.sign_slug`, `created_at` | never searched | no, not needed |
| `blog_posts.slug` | single post | yes, unique (plus one duplicate index) |
| `blog_posts.is_published`, `published_at` | post list | yes |

**No index is missing.** Two are exact duplicates; `005` removes them.

## Backups

- Neon can restore to any moment in the last **6 hours** (the Free plan maximum). There are no snapshots and no snapshot schedule.
- The Free plan allows 1 manual snapshot; scheduled ones need a paid plan ([Neon docs](https://neon.com/docs/guides/backup-restore)).
- No export job for this database was found in the repo or in the owner's scheduled jobs.
- After a loss older than 6 hours, orders could be rebuilt from Stripe (email, amount, sign, reading details), but not their delivery state. The blog posts stored in the database could be recovered from the published pages.
- A restore has not been tested.

## Proposed migrations (not run)

| File | What | Risk |
|---|---|---|
| `000-blog-posts-baseline.sql` | Records the existing blog table | None; changes nothing on the live database |
| `004-app-role.sql` | A login limited to what the code does, plus RLS | No effect until `DATABASE_URL` uses the new login |
| `005-order-checks-and-indexes.sql` | Refuses unknown order states, removes the wrong default amount and two duplicate indexes | Low; a new order state must be added to the rule before the code uses it |

`003` is used by PR #16. All three files were run on a local in-memory Postgres (PGlite), followed by the functions' order and blog queries under the new login. Not tested on Neon itself.

Before running `004` or `005`: make a manual snapshot, and try them on a Neon branch first.

## Open questions for Marc

1. May `004` be run and the site moved to the limited login (live database and Netlify env change)?
2. May `005` be run (live database change)?
3. Is a 6-hour restore window enough, or should there be a regular export?
