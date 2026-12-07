# Security Review — Prism Spectrum (Honest Tech Finds)
**Date:** 2026-12-07
**Scope:** `index.html`, `products.html`, `blogs.html`, all files under `js/` (incl. `js/lib/`), `sql/`, `posts/`, config files. Live Supabase project `honest-tech-finds` (`lsvpaeutmylidfdpcvfb`).

## 1. Secrets scan — PASS
- Grepped the whole project directory for `service_role` / `service-role`, `sk-…`, `ghp_…`, `github_pat_…`, `xox…`, AWS keys, `BEGIN … PRIVATE KEY`, and `password = "…"` patterns: **no matches**.
- The only credential present is the **Supabase anon (public client) key**, embedded in the inline config script of `index.html`, `products.html` and `blogs.html`. This is a public client key by design — it is meant to ship in browser code and is restricted by Row Level Security (see §2). No service-role key exists anywhere in the project, and `.env.example` contains placeholders only.
- The database password is **not** stored in the project (it was entered once in the Supabase dashboard by the owner).

## 2. Row Level Security test (anonymous / anon key) — PASS
Tested 2026-12-07 against `https://lsvpaeutmylidfdpcvfb.supabase.co/rest/v1/` with the anon key:

| Test | Result |
|---|---|
| `SELECT` products | **200** — public read works (intended) |
| `SELECT` blog_categories | **200** — public read works (intended) |
| `INSERT` into `products` | **401, code 42501** — "new row violates row-level security policy" (rejected) |
| `INSERT` into `blog_posts` | **401, code 42501** — rejected |
| `INSERT` into `notifications` | **401, code 42501** — rejected |
| `UPDATE` products (`title=eq.Runtime`, price → 99999) | 204 with **0 rows affected**; re-read confirms price still `0.00`. RLS silently filters the row — no data changed. (PostgREST returns 204/200 with an empty result when RLS denies a write; this is expected, not a success.) |
| `UPDATE` products (`title=eq.Optics`, with `Prefer: return=representation`) | **200, `[]`** — 0 rows affected; price still `0.00` |
| `DELETE` products (non-existent probe row) | 204, 0 rows affected |
| `GET /storage/v1/bucket` | **200, `[]`** — no buckets visible to anon |

**Conclusion:** anonymous users can only read. No anonymous write to any table is possible. Content changes require the Supabase dashboard (owner login) or the service-role key, neither of which is in this project.

## 3. XSS audit — FIXED (see list)
Database and GitHub content is untrusted input wherever it reaches `innerHTML`. Fixed 2026-12-07:

- **`blogs.html`**: added an `escHtml()` helper (escapes `& < > " '`); escaped interpolations in the bookshelf cover markup, spine titles, category pills, archive grid cards, reader cover/caption, fallback paragraphs, inline-image URLs/captions, takeaways, and Up-Next cards.
- **`products.html`**: added `escHtml()`; escaped card category/name/code/price, detail media stage (video/iframe/image/reel link), pros/cons lists, thumbnail strip, and the related-products grid.
- **`index.html`**: marquee card word/category/image are escaped; added `escHtml` helper.
- **`js/lib/notifications-ui.js`**: `escapeHtml` now escapes quotes too (previously an attribute breakout via `href="…"` was possible); mark-read/dismiss are now local-only (cache + badge) because anonymous `UPDATE`s of `notifications` are rejected by RLS (§2) — the old code would have failed silently on every click.
- **`js/lib/markdown.js`** (new, dependency-free): the MDX reader renders through this renderer, never through raw `innerHTML`. It escapes all HTML first, then applies a small allow-list (headings, bold, italic, code, links, images, lists, quotes). Link/image URLs are allow-listed to `http(s)`, `mailto` and site-relative paths; `javascript:` / `data:` / `vbscript:` URLs are dropped. Verified with a probe: `<img onerror=…>`, `<script>`, and `[click](javascript:…)` all render as inert text, never as live markup. (Minor quirk, not a vulnerability: a `javascript:` link with parentheses inside the URL leaves a stray `)` character in the rendered text.)
- **Trust boundary (explicit):** MDX article bodies come only from the owner's own GitHub repo (`RanaS97/prism-spectrum`, `posts/*.mdx`). Only the repo owner can change them, so they are owner-controlled content — but they are still rendered through the escaping renderer above, so even a compromised or mistyped file cannot inject script.
- **Remaining accepted risk:** `contentHtml` (rich HTML supplied via `EditorialBlogApp.setPosts`) is inserted with `innerHTML` unchanged. It is only used when the owner explicitly pushes pre-built HTML through that API; no code path in the shipped site sets it from the database or GitHub. Treat it as owner-supplied HTML only — never feed database/GitHub text into it.
- **Ad slots:** ad HTML (`html_content` from the `ad_slots` table) is inserted with `innerHTML` by design — ad content is owner-entered in the Supabase dashboard. Only the owner (dashboard login) can change it. Do not let untrusted users write to `ad_slots`.

## 4. Other findings fixed in this review
- `normalizePostRecord` in `blogs.html` was accidentally deleted during the seed-post replacement and has been **restored** from the last committed version, with one fix: it now passes `github_content_path` through (the original dropped it, so the MDX reader could never fetch article bodies for database posts).
- Home marquee/helix never rebuilt after the first DB fetch; home now rebuilds both after fetching and shows the honest empty state when Supabase returns zero products.
- Blog reader never fetched MDX bodies; it now fetches via `__BLOGS_FETCH_CONTENT__` and renders via the safe renderer, with excerpt fallback.
- Products page fell back to the fake demo catalog when the DB returned 0 rows; it now trusts a successful DB answer (zero rows = empty state) and uses the demo catalog only when Supabase is not configured.
- Meta-tag env fallback was case-mismatched (`SUPABASE_URL` vs `supabase-url`); fixed in `supabase-client.js`, `github-fetcher.js`, `utils.js`.
- `initNotifications` was never exposed to `window`, so the bell never initialized; now exposed and auto-mounted.
- `blogs.html` inline realtime subscriber could never run (no `window.supabase` UMD build on that page); neutralized — `js/blogs.js` owns the subscription now.
- `handleUrlParams` deep-link retry (blogs + products) now polls up to ~5 s instead of a single 500 ms retry.
- Related-product clicks used `Number(card.dataset.relatedId)` (NaN for UUIDs); fixed to string comparison.
- `js/products.js` realtime log used `payload.new?.name` (products have `title`); fixed.
- Home marquee palettes now come from the `categories` table (they were read from product `specs`, which never contain them); marquee row split now respects `row_group`.
- Ad slots are now actually fetched (`fetchAdSlots` + `setAdContent` for the `blog-sidebar` slot); previously never called. The `product-detail-sidebar` slot still has no UI element — noted as a gap, not a security issue.

## 5. Open items / decisions for the owner
- **Products are empty by owner decision (2026-12-07).** The live DB must end with 0 products after `sql/migration-2026-12-07-real-data.sql` runs. The site shows "products coming soon" until real products are added.
- The inline demo catalogs (fake products in `products.html`, sample posts replaced by the 12 real posts in `blogs.html` / `index.html` fallbacks) render **only** when Supabase is not configured (offline/demo mode). They are not shown when Supabase is configured.
- `contentHtml` / ad-slot HTML are owner-only trust boundaries (see §3). If anyone other than the owner ever gains write access to Supabase, re-audit these two paths first.
