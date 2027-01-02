# Security review, 2 January 2027 (T-1197)

Scope: order and reading access, the Stripe webhook, AI cost gating, exposed keys, security headers.
Method: code read of all 7 functions; the real functions run against a stand-in Stripe API, a real
Postgres (PGlite) and a real browser; safe requests to the live site. No real payment was made.

## Result

Nobody could get a paid reading without paying, or open another buyer's order. Four smaller holes were fixed.

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | Medium | The buyer's Stripe session id (it opens the order status page) was sent to Google Analytics in the page address, the referrer and two events | Fixed: `public/ga-init.js`, `ReportDownloadPage.vue`; also hashed in the webhook's purchase event, which is switched off today |
| 2 | Medium | Newsletter signup had no rate limit: a script could make Buttondown mail many addresses | Fixed: 5 per minute per visitor |
| 3 | Low | Checkout had no rate limit: a script could open endless Stripe sessions | Fixed: 10 per minute per visitor |
| 4 | Low | The reading generator accepted direct calls from anyone. It re-checked payment and the attempt cap, so no free reading was possible, but each call cost a Stripe request | Fixed: calls must be signed (`src/lib/readings/server/trigger.ts`) |

## Access paths tested

| Request | Answer | |
|---|---|---|
| Order status without a session id | 400 | pass |
| Order status with a guessed id, `%`, or SQL in the id | 404 | pass |
| Order status with the buyer's own id | 200: state, sign and masked email only | pass |
| Ask for the PDF of a reading | 410, it is only emailed and never stored | pass |
| Order not paid yet | 402, nothing generated | pass |
| Old Blueprint PDF without a token | 403 | pass |
| Old Blueprint PDF with another order's token | 403 | pass |
| Old Blueprint PDF with a changed expiry time | 403 | pass |
| Old Blueprint order over 30 days / over 5 downloads | 410 / 429 | pass |
| Generator called directly, unsigned or with a forged signature | nothing generated, no attempt used, no mail | pass (fixed here) |
| Success page opened with a made-up id | page loads, shows no order data | pass |

## Webhook

- Missing, wrong, tampered and 1-hour-old signatures: 400, no order row written.
- The same event twice at once and again later: one reading, one email.
- Delayed payments: nothing is generated until Stripe reports the money as paid.
- Checkouts of other apps on the same Stripe account are ignored.

## AI calls

There is one path to Claude: the generator. It needs a signed call, a session that Stripe reports as paid, and
an atomic claim in the database (max 3 attempts per order). There are no user accounts on this site, so payment
is the gate, checked on the server.

## Keys and input

- No keys in tracked files, git history or the built site. `.env` was never committed; no source maps are published.
- Error answers hold no internal details.
- Names and gift messages are validated, and escaped in the email and the PDF. The PDF browser may only reach Google Fonts.
- All SQL is parameterized.

## Headers

Checked live on `/`, `/reading`, `/reading/compatibility`, `/report/download`, `/blog` and a 404 page: CSP (no inline
scripts, `frame-ancestors 'none'`), HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` are all present.

## Keep in mind

- Netlify enforces rate limits only while at most 2 functions on the site have one. A test guards this.
- The manual retry command for a failed reading now needs the signature; the alert email contains the full command.
