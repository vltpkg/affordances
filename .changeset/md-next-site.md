---
'@affordances/md': minor
---

md on Next.js: links name your site, set apart from where md fetches pages.

- **Links:** a twin's `url` and canonical `Link`, and every link in `llms.txt` and `llms-full.txt`. They now name `md({ site })`, then `AFFORDANCES_ORIGIN`, then the request's URL on Vercel only. Otherwise they're relative to the site (`/cart.md`), and the server warns once.
  - Before, they named Next's own `localhost:<port>`, and a forged `X-Forwarded-Proto` changed their scheme.
  - Set `md({ site: 'https://shop.example' })`, or `AFFORDANCES_ORIGIN`, to keep absolute links.
- **`AFFORDANCES_MD_ORIGIN` and the handler's `origin` are the fetch origin only:** they never appear in an answer. By default md fetches Next's own host over `http:` (on Vercel, the request's own URL). So a forged `X-Forwarded-Proto` no longer makes twins and llms-full.txt fail.
- **In development,** a page md can't reach no longer names the fetch origin in its answer, only in the server's log.
