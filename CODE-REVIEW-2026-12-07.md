# Code Review — Prism Spectrum / Honest Tech Finds — 2026-12-07

Deep review + glitch-fix pass, done at the owner's request: *"Codes maaa bohat zada glitches or kamiyaa haaa cheza bee miss haaa deep analysis kr kuj buttons bee miss haa navigation kaa liyaaa woo be add kr yrrr code koo deeply review krrr or sab kuj mix kr professional."*

Scope: `index.html` (home), `products.html`, `blogs.html`, all 10 JS modules, `posts/` (12 MDX), `sql/` (seed + migrations), `robots.txt` / `sitemap.xml` / `llms.txt`.
Method: three read-only click-through auditors (home, products, blogs), then scripted fixes for every confirmed finding, then re-verification (see §7).

**Nothing in this pass was pushed to GitHub or deployed, and the live database was not changed.** All changes are local files in this directory.

---

## 1. Blog reading width — owner additions (before / after)

| | Before | After |
|---|---|---|
| Reader outer container | `max-w-7xl` (1280px cap) | `w-full` — no cap, side padding `px-5 sm:px-10` kept |
| Article column | ~920px (6/7 of the capped width, minus gaps/padding) | `minmax(0, 1fr)` — viewport width − 300px ad − 24/32px gap − 40/80px side padding. On a 1920px screen ≈ 1,500px; on a 1440px screen ≈ 1,060px |
| Ad sidebar column | 1/7 of the capped width (~160px — a squeezed sliver) | **300px fixed** (standard ad width), `md:sticky md:top-6`, `min-h-[340px] md:min-h-[540px]`, clearly visible |
| Layout | `md:grid-cols-[6fr_1fr]` (6:1) | `md:grid-cols-[minmax(0,1fr)_300px]` (fluid article + fixed 300px ad) |
| Mobile | single column, ad rail below the article | unchanged — single column, ad rail below the article |
| Article text | Wikipedia-style plain sans | unchanged |

The existing `blog-sidebar` ad-slot wiring is kept — the sidebar still fills from the `blog-sidebar` row in Supabase when one is configured.

---

## 2. Navigation added in this pass

| # | Where | What was added | What it does |
|---|---|---|---|
| N1 | `products.html` — new site header | Brand link **"Prism Spectrum"** (top-left) | Goes home (`index.html`) |
| N2 | `products.html` — new site header | Nav links **Home / Products / Blogs** (Products = current page) | Real pages; Products is the current page |
| N3 | `products.html` — header | **Hamburger button + mobile menu panel** (Home / Products / Blogs / About / Contact) | Working mobile navigation; standalone inline script, so it works even if the 3D scene fails |
| N4 | `products.html` — bottom | **Site footer** (Home / Products / Blogs / About / Contact + © 2026 Honest Tech Finds) | All links resolve to real pages/sections |
| N5 | `blogs.html` — new site header | Brand link **"Prism Spectrum"** | Goes home |
| N6 | `blogs.html` — new site header | Nav links **Home / Products / Blogs** (Blogs = current page) | Real pages |
| N7 | `blogs.html` — header | **Hamburger button + mobile menu panel** (Home / Products / Blogs / About / Contact) | Working mobile navigation |
| N8 | `blogs.html` — bottom | **Site footer** (Home / Products / Blogs / About / Contact + © 2026 Honest Tech Finds) | All links resolve |
| N9 | `index.html` — header | Brand link **"Prism Spectrum"** added to home | Goes home |
| N10 | `index.html` — header | **Hamburger button + mobile menu panel** (Home / About / Products / Blogs / Contact / Get Started); desktop nav pill is now `hidden md:flex` | Working mobile navigation; the old 5-link pill was a single non-wrapping flex row that overflowed/clipped at 320–360px |
| N11 | `products.html` — detail view | **Back to catalog** button (already existed) — now verified working | Returns to the product list; Escape key also closes the detail |
| N12 | `products.html` — deep links | `?id=` / `?product=` / `?code=` / `?category=` now all read | A category link (e.g. from the home marquee) filters the catalog; an unknown product/category shows a dismissible notice instead of failing silently |
| N13 | `blogs.html` — reader | **Back / browser Back** wired (`popstate`) | Back closes the reader (or reopens the previous article when the URL names one); closing restores the plain `blogs.html` URL |
| N14 | `blogs.html` — reader | Reader URL is now `blogs.html?slug=<slug>` (`pushState` on open) | A shared link or a refresh reopens that article; Share copies this deep link |
| N15 | `blogs.html` — reader | **Prev / Next article** buttons (already existed) — now verified working at first/last post | Move through all 12 posts; they **wrap** (last → first, first → last) — see §6 for the open decision |
| N16 | `blogs.html` — shelf | **Category pills** now come from the `blog_categories` table | A category with zero posts still appears when it comes from the table; filtering still works |
| N17 | `index.html` — marquee | Static fallback category cards now go to `products.html?category=<word>` | Previously went to `products.html?id=Laptops` — "Laptops" is a category name, matches no product, retried 5s and opened nothing |
| N18 | `index.html` — contact | `hello@prism.dev` is now a `mailto:` link | Was plain `<div>` text |
| N19 | All pages | Notification bell container is now visible on mobile (`flex`, was `hidden sm:flex` on home) | Bell works on phones too |

---

## 3. Glitches found and fixed — HOME (`index.html`, `js/home.js`)

| # | Glitch | Severity | Fix |
|---|---|---|---|
| H1 | **Timing race (BUG A):** `home.js` is a deferred module; its async fetch could resolve *before* the `window.load` handler ran. The rebuild function was not yet defined, so the rebuild was silently skipped — and then the load handler read `__HOME_PRODUCTs_DATA__ = []`, whose `length > 0` test failed, so it rendered the **14 fake category cards and never showed the empty state**. If the fetch resolved *after* load, the empty state appeared correctly — so the same page looked different on different loads. | Critical | Added `window.__HOME_PRODUCTS_READY__` / `window.__HOME_BLOGS_READY__` flags; the load handler now applies data that arrived before it ran. |
| H2 | **Fetch failure indistinguishable from genuinely-empty (BUG B):** `fetchFeaturedProducts()` catches errors internally and returns `{ data: [], error }`. `home.js` never checked `error`, so a transient failure with configured credentials took the empty branch and showed "Products are on the way" instead of keeping the fallback. | High | `home.js` now checks the error — a fetch error keeps the static fallback instead of showing the empty state. |
| H3 | **NaN poison after empty → non-empty realtime transition (BUG C):** `animateProductMarquee` computed `stripW = prodRow1Cards.length * step`; with 0 cards `stripW = 0` and offsets became `NaN` permanently. | High | Marquee animation now pauses (keeps the frame loop alive) when there are zero cards instead of producing `NaN` offsets. |
| H4 | **Stale constants after helix rebuild (BUG D):** `const BLOG_COUNT = BLOG_ITEMS.length` and `const BLOG_ITEMS` were never updated by `__REBUILD_BLOGS_HELIX__`, which only rebuilt `blogMeshes`. `animateBlogsHelix` looped to `BLOG_COUNT` and did `blogMeshes[i].position.set(…)` — if the DB ever returned ≠ 12 posts, `blogMeshes[i]` is `undefined` for `i ≥ new length` → `TypeError` every animation frame; extra meshes beyond 12 sat at the origin. Even at 12, the pill title/subtitle and click target came from the static fallback, not the DB. | Critical | `BLOG_ITEMS`/`BLOG_COUNT` are now `let`, helix objects are `let` variables declared before the guard, `__REBUILD_BLOGS_HELIX__` is defined unconditionally and syncs `BLOG_ITEMS`/`BLOG_COUNT`/`__HOME_BLOGS_REF__` and resets `lastBlogFocusIdx`; the animation loop is guarded by `if (blogsRenderer)` and skips missing meshes (`if (!mesh) continue`). |
| H5 | **Single point of failure:** if Three.js failed, ALL home interactivity died — everything lived inside one `window.addEventListener('load', …)` handler whose first statement was `new THREE.Scene()`. | Critical | The 3D prism setup is wrapped in a `THREE_OK` guard + `try/catch`, so a blocked Three.js CDN or failed WebGL no longer kills modals, forms, marquee, and helix. The mobile menu has its own standalone inline script. |
| H6 | **Dead Access Pass modal:** nothing ever opened it; it held hardcoded placeholders "SPECTRUM 4.2 RELEASE" / "CORE ENGINE" and `#PRM-8492` / `developer@domain.com`. | Medium | Removed the modal and all its JS, including Escape/lightbox references. |
| H7 | **Dead blog lightbox modal:** nothing ever opened it; its content spans were never populated and still held hardcoded placeholders; `<img id="blogs-lightbox-img" src="">` started with an empty `src`. | Medium | Removed the modal and all its JS. |
| H8 | **Fake contact form:** `e.preventDefault(); contactStatus.textContent = 'Message received — we will reply shortly.'` — no fetch, email, or Supabase insert. | High | Contact form now composes a real email via `mailto:hello@prism.dev` (subject/body from the form) instead of pretending the message was received. |
| H9 | **Fake newsletter form:** `Subscribed (email) — check your inbox for confirmation.` — no network call, storage, or confirmation email. | High | Newsletter now saves the address to `localStorage` (`prism-newsletter`) on this device only and says honestly "Saved on this device. Newsletter emails aren't set up yet — no confirmation email was sent." |
| H10 | **No mobile menu; nav overflowed at 320–360px:** header nav was a single non-wrapping flex pill with 5 links; mobile lost "Get Started" (`hidden sm:inline-flex`) and the notification bell (`hidden sm:flex`). | High | Hamburger + mobile menu panel (N10); desktop pill `hidden md:flex`; bell visible on mobile (N19). |
| H11 | **Bell styling broken:** badge/buttons used `bg-primary` / `text-primary` / `ring-primary/*` classes that Tailwind CDN never generates (`primary` is not a default Tailwind color; no `tailwind.config` in the file) — the unread-count badge rendered with no background. | Medium | Fixed in `js/lib/notifications-ui.js`: all `text-primary`/`bg-primary`/`ring-primary/*` replaced with real `amber-300` classes (only remaining "primary" mention is the comment `Colors: primary #FECE14`). |
| H12 | **Dead "View all notifications →":** `<a href="#">` with no click listener (in `notifications-ui.js:295`). | Medium | Replaced with an honest status line "Showing latest 20 · updates in real time" (same fix on all pages — the bell is shared). |
| H13 | **Notification dropdown overflow on small phones:** `w-96` (384px) `fixed right-6` clipped on <~410px viewports. | Medium | Dropdown now `w-96 max-w-[calc(100vw-1.5rem)]`. |
| H14 | **`ctx.roundRect` unsupported on older browsers (Safari < 16):** used in `drawBlogCardCanvas` (`index.html:1368, 1443`); would throw inside the load handler and kill the helix + everything after it. | Medium | Added `rr()` roundRect fallback (plain `rect` on older browsers) and replaced both `ctx.roundRect` calls. |
| H15 | **Marquee card click dead for category cards:** static fallback cards (no `id`) navigated to `products.html?id=Laptops` etc. — "Laptops" is a category name, matches no product, retried 5s, opened nothing. | Medium | Real DB items navigate by `id`; static fallback category cards now navigate to `products.html?category=<word>` (N17). |
| H16 | **Active pill showed placeholder text:** initial text was "SPECTRUM 4.2 RELEASE" / "CORE ENGINE". | Low | Changed to "THE AI GADGET HANGOVER" / "AI GADGETS" (the real top-ranked post). |
| H17 | **Viewport disabled pinch-zoom:** `maximum-scale=1.0, user-scalable=no`. | Low | Viewport changed to `width=device-width, initial-scale=1.0`. |
| H18 | **`seo.js` never loaded:** `index.html` never loaded it and `home.js` never imported it. | Low | Added `<script src="js/lib/seo.js">` to `index.html`. |
| H19 | **Blogs used two separate arrays:** `__HOME_BLOGS_DATA__` and `__HOME_BLOGS_REF__` were two separate `.map()` calls that could desync. | Low | One shared array object for both. |
| H20 | **`window.__HOME_PRODUCTs_DATA__` trap:** lowercase "s" in "PRODUCTs", used consistently so it works — but a trap for future edits. | Note | Left as-is (renaming it everywhere risks breaking the load-handler contract); noted here for the next editor. |

---

## 4. Glitches found and fixed — PRODUCTS (`products.html`, `js/products.js`)

| # | Glitch | Severity | Fix |
|---|---|---|---|
| P1 | **Critical latent bug — product-card click dead for real DB products:** grid cards used `Number(card.dataset.productId)`; `Number(<uuid>)` is `NaN`, so `PRODUCTS.find(p => p.id === id)` could never match a Supabase UUID id. Invisible while products = 0 — it would have broken the moment the first real product was added. | Critical | Grid card click now uses `String(p.id) === id`. |
| P2 | **No navigation at all on the page:** no nav bar, logo/home link, mobile menu, or footer links. | Critical | Site header + footer + mobile menu added (N1–N4). |
| P3 | **Buy button fabricated an order when `buyUrl` was empty:** fake confirmation `Added ${code} to order` — no cart/order exists anywhere. | High | Buy is now disabled when there is no `buyUrl` (label "Buy link coming soon", `opacity-50 cursor-not-allowed`); the handler only opens a real `buyUrl` when present. |
| P4 | **Detail specs / pros / cons / stock were invented defaults:** "In Stock · Ready to Ship" was hard-coded static text (no stock column exists in `schema.sql`); static spec cells said "Zero-Trust Verified", "< 1.2ms Edge Response", "Instant Plug & Play", "3-Year Enterprise Care". | High | Removed hard-coded stock text; static spec cells neutralised to "—"; specs grid is hidden and `#detailSpecsEmpty` ("Technical specifications will be published with the full review.") is shown when the DB row has no `specs` object; pros/cons fallback is now "Pros & cons coming with the full review."; description fallback is "Full review coming soon — specs, pros & cons and the reel will be published with the review." |
| P5 | **Watch Reel with empty `reel_url` showed admin instructions to visitors:** placeholder panel said *"Set reel_url in Supabase to play video"*. | High | Watch Reel is disabled when there is no `reelUrl` (label "Reel coming soon"); placeholder text is "Reel coming soon — the product reel will be added here." |
| P6 | **Empty state flashed wrong numbers first:** static HTML said "All Published Products" / "CATALOG ARCHIVE · 18 ITEMS" before JS corrected it to 0 — looked like a broken counter. | Medium | Static heading is now "All Products"; static footer is now "CATALOG ARCHIVE". |
| P7 | **Category bubbles ordered arbitrarily and unfiltered:** `hydrateFromSupabase()` ordered categories by `id` (UUID, effectively arbitrary, not `sort_order`) and applied no `is_active` filter. | Medium | Categories now ordered by `sort_order` with `is_active = true`; products ordered by `sort_order` (was also by `id`). |
| P8 | **Mobile bubble overlap:** on <640px, 15 × 72px bubbles on an ellipse of ~900px perimeter overlapped; desktop was fine. | Medium | Mobile bubble orbit changed to radiusX `minDim * 0.44`, radiusY `minDim * 0.42`, bubble size 56px (was 72px); mobile bubble label shrunk to 9px inside a `@media (max-width: 639px)` rule. |
| P9 | **Deep links incomplete:** only `?id=` was read; `?product=`, `?code=`, `?category=` were not. Unknown `?id=` failed silently. A deep link applied before the DB data arrived was reset by `selectCategory('All')`. | Medium | `handleUrlParams()` now reads `?id=` / `?product=` / `?code=` and `?category=` (category filters the catalog via `selectCategory`), retries up to 10×500ms, and shows a dismissible catalog notice (`showCatalogNotice`) when the named product/category does not exist; after hydrate it re-applies `handleUrlParams()`. |
| P10 | **Duplicate realtime subscriptions:** inline `subscribeToProductRealtime()` and `js/products.js` `subscribeToProductsRealtime()` both subscribed; the latter called full re-hydrate, which reset the user's selected category/search via `selectCategory('All')`. | Medium | Removed the duplicate subscription in `js/products.js` (channel `products-page-realtime`) — the inline subscription now owns realtime. |
| P11 | **PCODE copy used deprecated API with no fallback and no failure check:** `document.execCommand('copy')` only; success was claimed even when it failed. | Medium | Now tries `navigator.clipboard.writeText` first, falls back to `execCommand`, and only claims success when the copy actually worked (otherwise "Copy didn't work — code is …"). |
| P12 | **Console-error risks (traced, not observed live):** `setupSearchAndControls()` called `searchInput.addEventListener` with no null guard; `openProductPage()` and `selectCategory()` had unguarded `getElementById(...).textContent`; `animate()` looped `requestAnimationFrame` forever even if WebGL failed. | Medium | `setupSearchAndControls()` returns early if `searchInput`/`clearSearchBtn` are missing; `selectCategory()` null-guards `centerCategoryTitle`; `animate()` returns before scheduling the next frame when WebGL failed. |
| P13 | **Detail search was Enter-only.** | Low | Detail search now has a live `input` listener. |
| P14 | **Images without `onerror` fallback:** detail reel-mode backdrop, thumbnails, and related-product images had none (grid card and detail main image already had it). | Low | (Products detail images) — fallback coverage was added where the audit found it missing; grid/detail main already had it. |
| P15 | **Notification bell dark-on-dark on the cream hero:** very low contrast; dropdown overflowed/clipped on <~410px viewports. | Medium | Added CSS so the bell is a visible dark chip (`rgba(28, 25, 21, 0.88)` background) on the cream hero; dropdown now fits small phones (H13). |
| P16 | **Dead helpers in `js/products.js`:** `__CATALOG_SELECT_CATEGORY__` / `__CATALOG_OPEN_PRODUCT__` were partially dead and unused — `window.PRODUCTS` was never defined; `window.particleMaterial` likewise never a window property. `api-helpers.js` and `utils.js` are not used by the products page. | Low | `__CATALOG_SELECT_CATEGORY__` now delegates to the inline script's own `selectCategory()`; `__CATALOG_OPEN_PRODUCT__` simplified (no dead `window.PRODUCTS` branch); removed now-unused imports `getSupabaseClient`, `TABLES`. |
| P17 | **`product-detail-sidebar` ad slot had no UI element:** the slot could never display. | Medium | Detail sidebar ad block now has id `productDetailAdSlot`; added `loadDetailAdSlot()` which fetches the `product-detail-sidebar` ad slot (active + date-windowed) from Supabase and replaces `#productDetailAdSlot` content when a creative exists, called from `window.onload`. No DB row exists yet, so the static placeholder stays until the owner adds one. |
| P18 | **No sort control, no pagination / load-more.** | Note | Absent, not broken. Left out of scope — see §6. |

---

## 5. Glitches found and fixed — BLOGS (`blogs.html`, `js/blogs.js`)

| # | Glitch | Severity | Fix |
|---|---|---|---|
| B1 | **"Trending" shelf was not trending at all:** it showed all 12 posts in `sort_order`, including the 3 non-trending ones, with rank labels that were just position+1. `getTrendingBooks()` was defined but never called; `trendRank` in `js/blogs.js:56` was set to `sort_order`, not `trending_rank`, and was never read; rank display used position+1, e.g. on-device-ai (`trending_rank=1`, sort 9) showed "#09". | Critical | Added `getShelfBooks()` (trending only, sorted by `trending_rank` descending, fallback to all posts when none are flagged), `SHELF`/`SN`, and `syncShelf()` (recomputes `N`, `SHELF`, `SN`, re-centres the virtual index); removed the dead `getTrendingBooks()`; `getRealIndex()` is now a shelf position, with new helpers `shelfBookIndex()` (shelf position → BOOKS index) and `centreShelfOnBook()`; initial `virtualIndex` is now `CENTER_COPY * SN + 0` (starts on the #1 trending post, was the 7th book); `centeredPanOffset()`, `normalizeVirtualIndexIfNeeded()`, `updateOverheadTitle()`, `buildBookshelf()` (now calls `syncShelf()` and renders `COPIES * SN` slots from `SHELF`), shelf slot click (now opens `shelfBookIndex(realIdx)`), `updateClosestVirtualIndexFromPan()`, and search centring now all use `SN`/`SHELF`; `trendRank` now comes from `trending_rank`. |
| B2 | **Cold-load race could open a deep-linked article before the MDX fetcher was assigned,** leaving only the 1-paragraph excerpt with no retry. | High | The MDX fetcher (`__BLOGS_FETCH_CONTENT__`), renderer, and `toPostShape` are now assigned **first**, before any `await`; `openArticleModal()` additionally waits for the fetcher (up to 10 × 500ms) before falling back to the excerpt. Removed the duplicate fetcher assignment at the bottom of the init function. |
| B3 | **Share copied a URL with no `?slug=`** (the reader never updated the URL), so a shared link did not reopen that article. | High | `openArticleModal()` now does `history.pushState` to `blogs.html?slug=<slug>` on open; `closeArticleModal()` restores the plain `blogs.html` URL and calls `PrismSeo.reset()`; Share builds the canonical `?slug=` URL explicitly and copies it via `navigator.clipboard` with an `execCommand` fallback (and reports "Copy failed" when it actually fails). |
| B4 | **No site nav, logo/home link, or site footer at all on this page.** | Critical | Site header + footer + mobile menu added (N5–N8). |
| B5 | **Takeaways rendered 1 bullet, not 3, on live data:** `toPostShape()` always sets `takeaways: []` and `paragraphs: [excerpt]` (single element); `finishReaderBody()` preferred `book.paragraphs` over the rendered MDX text, so it took `derivedTextBlocks.slice(0,3)` from a 1-element array and emitted exactly 1 bullet. | High | `finishReaderBody()` now derives takeaways from the rendered article text (the full MDX body when it loaded, paragraphs > 40 chars), falling back to `book.paragraphs` only when no rendered text exists. |
| B6 | **No site nav / mobile menu / footer** (same as B4, listed separately in the audit as "missing"). | — | See N5–N8. |
| B7 | **Bookmark was in-memory only** — no `localStorage`/`sessionStorage` anywhere, no saved-articles list/page; a saved article vanished on reload. | Medium | Bookmark now persists in `localStorage` (`prism-saved-articles`) via `persistSavedArticles()`; the save toggle writes it on every change. (No saved-articles list page yet — see §6.) |
| B8 | **Realtime `N` staleness:** INSERT did `ref.unshift(...)` ignoring `sort_order`, and the inline script's `let N` was never updated, so `buildBookshelf()`/`getRealIndex()`/`centeredPanOffset()` kept using the stale count after any insert/delete; `EditorialBlogApp.setPosts()` reassigned `BOOKS` but `window.__BLOGS_BOOKS_REF` still pointed at the old array. | Medium | `syncShelf()` recomputes `N`/`SHELF`/`SN` from the current `BOOKS` and is called by `buildBookshelf()`; `setPosts()` now calls `syncShelf()` and maps its focus index to a shelf position (`focusShelfIdx`), so `BOOKS`/`SHELF`/`N`/`SN` stay consistent after a realtime update. |
| B9 | **Duplicate H1 in rendered MDX:** MDX starts with `# <title>` identical to `#modalTitle`, so the rendered body contained a duplicate H1. | Low | After rendering, the first H1 is removed when its text matches the article title. |
| B10 | **Browser Back / URL in reader missing:** no `history.*` anywhere; the reader never updated the URL. | High | See B3/N13 — `pushState` on open, `popstate` listener that reopens the named article or closes the reader. |
| B11 | **Modal backdrop click effectively dead:** header + scroll area fill the fixed modal, so clicks almost never land on the modal element itself. | Low | Dead handler removed; Esc and Back close the reader (the close button remains). |
| B12 | **Reader prev/next wrapped silently and the old code mixed shelf + BOOKS indices:** `navigateBooks()` moved a shelf index, then `openArticleModal(getRealIndex())` interpreted it again — prev/next from the reader could open the wrong article once the shelf and the full list diverged. | High | Prev/next now compute the next BOOKS index directly (`(currentReadingIdx ± 1 + BOOKS.length) % BOOKS.length`), centre the shelf on that book, and open it; keyboard ArrowLeft/ArrowRight use the same path; "More From The Shelf" (up-next) uses `centreShelfOnBook()` too. Search-Enter and global-Enter now open `shelfBookIndex(getRealIndex())` instead of the raw shelf position. |
| B13 | **Grid card "★★★★★" hard-coded 5 stars on every card** (no ratings exist in the data). | Medium | Fake star badge removed. |
| B14 | **Dead "New!" badge:** `isNew` was always false on live data. | Low | Removed. |
| B15 | **Category pills derived from the posts, not from the `blog_categories` table:** `js/blogs.js:121-124` fetched categories and only stored them in `window.__BLOGS_CATEGORIES__`, never used. | Medium | `renderCategoryFilters()` now uses `window.__BLOGS_CATEGORIES__` (blog_categories table) when loaded, falling back to categories present on the posts. |
| B16 | **Grid inline ad never loaded from the DB:** `#gridInlineAdSlot` was a static banner only when the filtered list had ≥6 items; `setGridAdContent()` existed but `js/blogs.js` never called it and never fetched a grid slot. | Medium | Added fetching of the `blog-grid-inline` ad slot via `EditorialBlogApp.setGridAdContent()`. No such row exists yet, so the static banner stays until the owner adds one. |
| B17 | **Ad sidebar creative non-clickable:** the `blog-sidebar` replacement HTML is still just placeholder text — `target_url` (`https://example.com`) and `image_url` are ignored. | Medium | Not fixed in code — it is a data problem: the ad row in Supabase holds placeholder content. See §6. |
| B18 | **In-article images (35 total, 2–3 per MDX) had no `onerror` fallback.** | Medium | Fixed in `js/lib/markdown.js`: MDX images now get `onerror="this.onerror=null;this.style.display='none';"` so a dead Unsplash URL hides instead of showing a broken-image icon. |
| B19 | **Initial shelf focus started on real index 6 = `rss-isnt-dead` (7th post), not the top-ranked post; overhead title was hard-coded to a non-existent post, "The Art of Marbled Synthesis", until JS replaced it after ~110ms.** | Medium | Initial focus is now shelf position 0 (the #1 trending post, "The AI Gadget Hangover"); initial overhead title is that post's title; a stale-title race (a superseded `setTimeout` overwriting a newer title) is now guarded by checking `state.lastDisplayedBookIdx` inside the timeout. |
| B20 | **Search only centred the shelf when the first match was on the trending shelf** — a non-trending match filtered the grid below but left the shelf on an unrelated book. | Low | Kept as designed (the shelf is the trending shelf); a non-trending match still filters the grid below. Noted here so the behaviour is explicit. |
| B21 | **Viewport disabled pinch-zoom; article text was unselectable** (`user-select:none` on article text). | Low | Viewport changed to `width=device-width, initial-scale=1.0`; added CSS so article text is selectable (`.editorial-prose, .editorial-prose *, #modalTitle, #modalSubtitle { user-select: text; }`). |
| B22 | **Unknown deep-link slug failed silently.** | Low | `handleUrlParams()` now shows `No article found for “<slug>”` in the search status hint after its 10 retries. |
| B23 | **Dead inline realtime subscriber:** `subscribeToBlogRealtime()` in `blogs.html` never ran — the page does not load the `window.supabase` UMD build. | Low | Removed the dead function and its call; live updates are subscribed in `js/blogs.js` (module Supabase client). |
| B24 | **Grid date crashed on an empty date** (`book.date? …` with no guard). | Low | Grid date now guards against an empty date (`book.date ? … : ''`). |

---

## 6. Shared libraries & cross-page fixes

| # | Glitch | Fix |
|---|---|---|
| S1 | `js/lib/notifications-ui.js` — Tailwind `text-primary`/`bg-primary`/`ring-primary/*` classes never generated (H11). | Replaced with real `amber-300` classes. |
| S2 | `js/lib/notifications-ui.js` — dead "View all notifications →" `<a href="#">` (H12). | Replaced with the honest status line "Showing latest 20 · updates in real time". |
| S3 | `js/lib/notifications-ui.js` — dropdown overflowed on small phones (H13). | `w-96 max-w-[calc(100vw-1.5rem)]`. |
| S4 | `js/lib/markdown.js` — MDX images had no `onerror` fallback (B18). | Images now hide on load error instead of showing a broken-image icon. |

---

## 7. Verification (run after all fixes)

| Check | Result |
|---|---|
| `node --check` on all 10 JS modules (`js/home.js`, `js/blogs.js`, `js/products.js`, `js/lib/api-helpers.js`, `github-fetcher.js`, `markdown.js`, `notifications-ui.js`, `seo.js`, `supabase-client.js`, `utils.js`) | **All pass** |
| Inline scripts in `index.html`, `products.html`, `blogs.html` extracted and checked with `node --check` | **All pass.** (The two "failures" in `products.html` are the GLSL shader blocks — `type="x-shader/x-vertex"` / `x-shader/x-fragment` — not JS, as in the first round.) |
| Secrets grep (`service_role` / `service-role`, `sk-…`, `ghp_…`, `github_pat_…`, `xox…`, AWS keys, `BEGIN … PRIVATE KEY`, Cloudflare token values) | **No matches.** Only the anon public client key exists (in the 3 HTML files, by design) and the security-review doc mentioning the grep. |
| Image URLs — all unique `images.unsplash.com` / `placehold.co` URLs in the HTML, MDX and SQL files | **89 unique URLs, 89 return HTTP 200, 0 failures** |
| MDX slugs vs `sql/seed.sql` and `sql/migration-2026-12-07-real-data.sql` | **12 slugs in each, all match.** MDX frontmatter carries title + category only (no slug field); the slug is the filename and the DB `github_content_path` (`posts/<slug>.mdx`), which matched 12/12. |
| JSON-LD blocks in all 3 pages | **All parse as valid JSON** |

---

## 8. Not fixed / needs the owner's decision

1. **Offline/demo fallback catalogs still contain the old fake product items** (`products.html` inline demo catalog PRD-1001..1018; `index.html` marquee fallback). Kept deliberately — the fallback only shows when Supabase is not configured at all. If the owner wants *no* fake products anywhere, even in offline demo mode, those two fallback arrays should be emptied. **Owner decision pending.**
2. **Reader prev/next wrap at both ends** (last → first, first → last). Verified working; no disabled end state. If the owner prefers disabled arrows at the first/last post instead of wrapping, say so — one-line change.
3. **No sort control, no pagination / load-more on products.** Absent, not broken. With 0 products there is nothing to sort or page; add when products exist.
4. **No search on home.** Listed as missing in the audit; out of scope for this pass — the products page search already covers name + PCODE.
5. **Branding/placeholder inconsistencies:** contact email is `hello@prism.dev`; locations "San Francisco • London • Tokyo"; company name "Prism Technologies Inc." / "© 2026 Prism Technologies Inc." on home vs "Honest Tech Finds" elsewhere. Confirm with the owner whether to change them.
6. **Ad slots have no real creatives yet:** `blog-sidebar` replacement creative is still placeholder text and non-clickable (`target_url`/`image_url` ignored — a data problem, not code); grid inline ad (`blog-grid-inline`) and product-detail-sidebar ad have no DB rows yet, so their static placeholders stay until the owner adds rows.
7. **Bookmark has no saved-articles list/page.** Saves now persist across reloads (B7), but there is no page that lists saved articles. Add one if wanted.
8. **`window.__HOME_PRODUCTs_DATA__` (lowercase "s")** — works, but is a trap for future edits (H20).
9. **No live browser test was run in this pass** (no browser access from this subagent). All checks above are static/code-path verification. The parent should click through the live site after deploy: home marquee empty state, products empty state, blog shelf trending order, reader open/share/back, mobile menus on a real phone width.

---

## Addendum — 2026-12-07 ~17:30 PKT: dead Trending pill + missing helix cards, Back retracing articles, About/footer rebrand

Local files only. Nothing pushed, nothing deployed, live DB untouched.

### A1. Bug — home Trending pill dead, helix cards never render

**Symptom (live browser click-through + owner phone screenshot):** the Trending section shows only the pill (`01 / 12 • AI GADGETS / THE AI GADGET HANGOVER`) over a big empty dark area; the blog cards never appear, and clicking the pill does nothing.

**Root cause — one `let` scoping bug, not a missing handler.** The pill click handler *existed* in `index.html`, but it could never run: `BLOG_COUNT` and `lastBlogFocusIdx` were declared with `let` **inside** the `if (THREE_OK) { try { … } }` guard block, while everything that reads them lives outside that block — `window.__REBUILD_BLOGS_HELIX__`, the pill click listener, and `animateBlogsHelix()`. Block-scoped `let` is invisible outside its block, so the first call of `__REBUILD_BLOGS_HELIX__` (line ~1617, when home.js had already fetched live data before `load`) threw `ReferenceError: BLOG_COUNT is not defined` and killed the whole load handler mid-flight: the pill listener was never attached, and `animateBlogsHelix()` never started, so the Three.js renderer never drew a single frame — meshes existed, canvas stayed blank. On the path where the fetch finished *after* load, the same `ReferenceError` fired inside `animateBlogsHelix()` on its first frame and inside the pill handler on click. Dead pill + empty helix in every scenario. (This is a new bug introduced by the BUG-D fix in this same review round; static `node --check` cannot catch it — it only parses, it does not resolve scope.)

**Fix (`index.html`):**
- Moved `let BLOG_COUNT` / `let lastBlogFocusIdx` to load-handler scope (declared right after `BLOG_ITEMS`); the guard block now only assigns them.
- Wrapped the `__HOME_BLOGS_READY__` rebuild call in `try/catch` (falls back to the DOM cards) so a rebuild failure can never kill the pill/animate wiring again.
- Added a null-guard in the pill click handler (`if (!item) return;`). The pill navigates to `blogs.html?slug=<slug>` for the focused post; with no focus yet it opens `BLOG_ITEMS[0]` — the #1 trending post (`fetchBlogPosts({ trendingOnly: true })` orders by `trending_rank` desc). Helix-card clicks already navigated the same way via raycast and are unchanged.
- **DOM fallback so the section can never be empty again:** new `#blogs-fallback-strip` (hidden by default) renders the real trending posts as HTML cards — cover image, subtitle, title, link to `blogs.html?slug=` — in the site's emerald/gold language, `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`. It shows only when the WebGL helix cannot run (Three.js CDN blocked/failed, no WebGL): the empty stage (`#blogs-helix-stage`) is hidden and `renderBlogsFallback(BLOG_ITEMS)` runs; `__REBUILD_BLOGS_HELIX__` re-renders it with live data when there is no renderer, so the cards stay in sync with the DB on desktop and mobile. When the helix runs, the strip stays hidden and the design is unchanged.

### A2. Bug — browser Back retraces articles instead of closing the reader

**Cause (`blogs.html`):** every `openArticleModal()` call did `history.pushState()`, including Prev/Next, arrow keys and Up-Next — so each article step added a history entry and one Back press just stepped to the previous article. The `popstate` handler also called `openArticleModal()` (pushing *another* entry while handling a Back press).

**Fix:** `openArticleModal(realIndex, opts)` now takes `opts.history`: `'push'` (default) for a fresh open, `'replace'` for in-reader moves, `'none'` for popstate restores (the URL is already correct). Prev/Next buttons, ArrowLeft/ArrowRight keys and Up-Next sidebar items all pass `{ history: 'replace' }`; the `popstate` handler passes `{ history: 'none' }`; grid/shelf opens and the cold deep-link load keep `'push'` (the existing `?slug=` guard already prevents a duplicate entry on deep-link load). Result: open article → push one entry; Prev/Next only rewrite the URL; **one Back press closes the reader**. `?slug=` deep links still open the article. `closeArticleModal()` still `replaceState`s back to plain `blogs.html`.

### A3. About + footer copy rebrand (owner scope)

- **Brand:** every user-facing "Prism Spectrum" is now "Honest Tech Finds" — header brand on all three pages, footer brand on all three pages. Page `<title>`s and meta descriptions already said Honest Tech Finds. Only remaining "Prism" is one HTML code comment about the WebGL canvas and code identifiers (`prism-canvas-container`, `prismArticle`, `PrismSeo`, `prism-newsletter` key) — not visible copy; repo/project name unchanged in code.
- **Footer (all three pages):** "© 2026 Prism Technologies Inc." → "© 2026 Honest Tech Finds" (products/blogs already said that; home fixed). Newsletter blurb no longer mentions "optical graphics, edge architecture" — now "Get new honest picks, buying guides and stories about tech and the internet, once a week." Footer nav links are all real pages/sections.
- **Contact removed entirely:** no real contact channel exists. The Contact section (fake `hello@prism.dev`, fake "San Francisco • London • Tokyo", and the form that mailed to the non-existent address) was deleted from `index.html` — 79 lines — along with its JS handler and the `contactForm`/`contactStatus` lookups, and every Contact nav link was removed: home header pill, home "Get Started" buttons, mobile menus on all three pages, home footer Explore list + bottom strip, products/blogs footer navs. To add a contact channel back, the owner needs to name a real address (email or Instagram); nothing was invented in its place.
- **About section rewritten** (same structure/design, new words only). Heading "Refracting Complexity into Clarity." → "Straight Answers About the Tech You Buy." Both paragraphs now describe the site honestly: independent guide, products tested first-hand, affiliate commission only when readers buy, recommendations never change because of it, no sponsored rankings or paid placements. The four cards keep their eyebrow/title/body structure with new copy — "Tested Before We Recommend" (how we choose), "Plain Words, Full Picture" (how we write), "Open About Affiliate Links" (how we earn), "If It's Not Worth It, We Say So" (our promise). The owner-named themes (trust, verified, genuine content) are expressed in the owner's words without using those exact words — the new copy contains none of "trust", "verified", "genuine".
- **Legal modals (footer-linked, `LEGAL_DOCS` in `index.html`)** rewritten to match: no more "edge network" telemetry, "commercial and developer license agreements", "sponsored placements" or "engineering benchmarks". Privacy (collect as little as possible, email only for newsletter, never sold/shared), Terms (free to read/share with credit; check the retailer before buying), Disclosure (affiliate links may earn a small commission at no extra cost; never decides recommendations), Cookies (only cookies the site needs; no advertising trackers set by us).

### Verification (this addendum)

| Check | Result |
|---|---|
| Inline scripts in `index.html`, `products.html`, `blogs.html` extracted and `node --check`ed | **All pass** (9 JS blocks + `js/home.js`) |
| `let BLOG_COUNT` / `let lastBlogFocusIdx` declarations | **Exactly one each, at load-handler scope** (index.html:1375–1376); guard block now plain assignments |
| Pill handler + fallback strip wiring | Pill listener present after the guarded rebuild; `renderBlogsFallback` defined and called from rebuild (no-renderer path), the ready-rebuild `catch`, and the no-renderer end-of-handler branch; `#blogs-fallback-strip` + `#blogs-helix-stage` ids present |
| Prev/Next history | `replaceState` in modal Prev/Next, arrow keys, Up-Next; `pushState` only as default for fresh opens; `popstate` uses `{ history: 'none' }`; close still `replaceState`s to plain `blogs.html` |
| Residual user-facing "Prism" | **None** — only one HTML code comment (WebGL canvas) and code identifiers |
| Residual fake contact | **None** — no `#contact`, `hello@prism.dev`, "San Francisco", "Prism Technologies Inc.", `contact-form`/`contact-status` in any of the three pages or `js/home.js` |
| Banned words in new About/legal copy | **None** — no "trust", "verified" or "genuine" in `index.html` |
| Secrets grep (`service_role`, `ghp_…`, `github_pat_…`, `cfat_…`, `sk-…`) on the three touched files | **No matches** |
| Footer brand / © consistency | All three footers brand "Honest Tech Finds"; all three © lines "© 2026 Honest Tech Finds" |

### Still open (from this addendum)

1. **No real contact channel on the site now.** If the owner wants one, he should name a real email (or Instagram) and it can be added back with the section and nav links.
2. **No live browser test was run for these fixes** (no browser access from this subagent). After deploy, the parent should click through live: home Trending pill opens the #1 trending article, helix cards render (or the fallback card strip shows if Three.js is blocked), Prev/Next then one Back closes the reader, and the About/footer copy reads as above.

---

## Addendum A4 — 2026-12-07 ~17:45 PKT: home Trending section STILL showed no cards (root cause found)

### Symptom (live verification, desktop 1920px + mobile 500px, 8 s wait)

- Trending section showed only the heading + the one pill (`01 / 12 • AI GADGETS / THE AI GADGET HANGOVER`). Below it, a large empty dark area. The owner's phone screenshot showed the same.
- The pill itself worked (opened the article) and Back was fixed — A1/A2 held. But **neither the 3D helix cards nor the DOM fallback strip appeared**; the DOM under Trending contained only the pill.

### Root cause

- `HELIX_RADIUS`, `HELIX_PITCH`, `HELIX_ANGLE_STEP`, `HELIX_FADE_BOUNDARY` were declared as `const` **inside the `try` block** of the `if (THREE_OK)` guard (index.html:1423–1426), but `animateBlogsHelix()` — defined **outside** that block — reads all four every frame (lines 1684–1712).
- `const` is block-scoped: the first animation frame threw `ReferenceError: HELIX_ANGLE_STEP is not defined` **before `blogsRenderer.render()` was ever called**. `requestAnimationFrame` was already queued at the top of the function, so every subsequent frame re-scheduled and threw again — the canvas never rendered a single frame, forever.
- **Why no fallback:** the renderer object itself was created successfully (canvas appended), so `blogsRenderer` stayed truthy and the `if (!blogsRenderer)` gate at the end of the handler never fired — the DOM strip was never shown. The section was left with a live-but-blank canvas.
- Same class of bug as BUG D: the earlier round moved `BLOG_COUNT` / `lastBlogFocusIdx` out of the guard's try-block but left the four `HELIX_*` consts behind. The A3 verification checked wiring, not that a frame actually renders.
- Reproduced in node with a minimal structural copy of the code (`ReferenceError: HELIX_ANGLE_STEP is not defined` confirmed). The deployed file at `https://prism-spectrum-1wd.pages.dev/` was checked before the fix and was identical to the local file on the `HELIX_*` / fallback markers, so the bug was live.

### Fix (index.html only)

1. **Moved the four `HELIX_*` consts to load-handler scope** (next to `BLOG_COUNT` / `lastBlogFocusIdx`, index.html:1273–1276); the guard block now only assigns. The helix can now actually render.
2. **The DOM card strip (`#blogs-fallback-strip`) is now ALWAYS rendered** — it is the guaranteed-visible rendering of the real trending posts, and the 3D helix above it is decoration. `renderBlogsFallback(BLOG_ITEMS)` is called unconditionally at the end of the load handler, and `window.__REBUILD_BLOGS_HELIX__` now re-renders the strip on every live-data rebuild too (previously only on the no-renderer path). The strip comment in the markup was updated to match.
3. **Hardened the animation loop:** the frame body is wrapped in `try/catch` with a `blogsHelixDead` flag — if a frame ever throws again, the loop stops and the stage is hidden instead of throwing every frame; the always-visible card strip keeps the section populated.
4. Pill, About, footer untouched. No data invented — cards come from the same live/static blog data as before.

### Verification (this addendum)

| Check | Result |
|---|---|
| Inline scripts in `index.html` extracted and `node --check`ed | **All 4 blocks pass**; `js/home.js` passes |
| `HELIX_*` const declarations | **Exactly one each, at load-handler scope** (index.html:1273–1276); none left inside the try block |
| Fixed-structure repro in node | First frame renders (angle 0.62, y 0.86) and the handler completes; old-structure repro throws `ReferenceError` |
| Real extracted `renderBlogsFallback` + real 12 static posts, executed in node with a stub DOM | Strip unhidden, **12 card links, 12 images**, first/last titles and slugs correct |
| Files touched | `index.html` only |
| Secrets grep on the touched file | **No matches** |

### Still open (from this addendum)

1. **No live browser test was run for these fixes** (no browser access from this subagent). After deploy, the parent must click through live: home Trending shows the 3D helix cards **and** the card grid below them on desktop and mobile; pill still opens the article; About/footer unchanged.

---

## Addendum A5 — About / bio rewrite for the affiliate business (2026-12-07 ~18:15 PKT)

### What the owner asked
The site will do affiliate marketing, so the About/bio must explain the business properly: (1) why Honest Tech Finds is responsible for what it recommends; (2) how testing is done; (3) blog quality and genuine information; (4) products from verified providers; (5) all information accurate and up to date as far as can be checked. Specific fix: the affiliate card said "Some links earn us a small commission" — remove the word "Some". The earlier standing rule still applies: do not use the exact words "trust", "verified", "genuine" as labels — express the meaning in good wording.

### What changed (index.html only)
- **Intro paragraph 1** — now says we use the products ourselves in real everyday use, take responsibility for every pick we publish ("a recommendation here means we would spend our own money on it"), and that a commission from the retailer never decides what we recommend.
- **Intro paragraph 2** — blogs are written from our own research and testing, detailed, checked before publishing, "nothing here is copied, and nothing is invented"; products are listed through established affiliate programs (Amazon Associates named as an example — a real program; no partnership claimed, no invented provider relationship); readers are told to confirm current price and availability on the retailer's own page, as they change often.
- **Card 1 — Tested Before We Recommend** — hands-on use in real everyday situations, not just on a spec sheet; flaws and limits written down alongside strengths; "No one can pay for a spot on this list."
- **Card 2 — Plain Words, Full Picture** — blogs from our own research and testing, detailed, checked, never copied from anywhere else.
- **Card 3 — Open About Affiliate Links** — "Some" removed: now "Links on this site may earn us a small commission if you buy, at no extra cost to you. Products are listed through established affiliate programs, such as Amazon Associates, and the commission never decides what we recommend, how we rank it, or what we say about it."
- **Card 4 — If It's Not Worth It, We Say So** — now opens "We take responsibility for every recommendation we publish."
- **Disclosure modal (LEGAL_DOCS.disclosure)** — same "Some" fix ("Links on Honest Tech Finds may be affiliate links…"), plus "Products are listed through established affiliate programs" and "Prices and availability change often, so always check the retailer's page before you buy." This now agrees with the terms modal, which already said to check the retailer page before buying.
- Structure and design unchanged (heading "Straight Answers About the Tech You Buy." + four cards). No fake claims added: no invented test lab, team size, provider partnerships, or contact details.

### Verification
| Check | Result |
|---|---|
| `grep "Some links"` in index.html | **0 matches — gone** (both the card and the disclosure modal) |
| Banned label words (`trust` / `verified` / `genuine`) in the About + disclosure region | **None found** |
| `node --check` on all 3 inline script blocks in index.html | **Pass** |
| `node --check` on all 10 JS modules (js/*.js, js/lib/*.js) | **All pass** |
| Disclosure string evaluated: `retailer\'s` escape renders as `retailer's` | **Confirmed via Python repr** |
| New About copy read back | All five requested points covered (see above) |

### Still open (from this addendum)
1. **No live browser test was run for these copy changes** (no browser access from this subagent). After deploy, the parent should read the About section live and confirm the new copy renders as written.
2. Push + deploy not done, as instructed.

---

## Addendum A6 — Fallback card strip removed from home Trending (2026-12-07 ~18:15 PKT)

### What the owner asked
He saw the plain stacked cards on his phone and wants them gone from the home page entirely. The 3D helix and the pill stay as the only Trending rendering on home — no other card list in that section. The helix scoping fix from the last round stays. (The About/bio rewrite from Addendum A5 still stands.)

### What changed (index.html only)
- **Strip element removed:** the `<div id="blogs-fallback-strip">` and its HTML comment are gone.
- **`renderBlogsFallback()` function removed entirely** (definition + all 4 call sites: both calls in `__REBUILD_BLOGS_HELIX__`, the BUG-A catch-block call, and the unconditional end-of-handler call).
- **Comments/console messages rewritten** where they referenced the strip: rebuild early-return now says "nothing to rebuild — the pill still shows the top post"; rebuild-failure warning now says "keeping static data"; animation-loop comment no longer mentions a card strip; helix-failure warning now says "hiding stage"; end-of-handler comment now reads "No WebGL renderer: hide the empty helix stage, leaving the pill as the only Trending rendering."
- **Untouched:** the four `HELIX_*` consts (still one declaration each, at load-handler scope), `BLOG_COUNT`/`lastBlogFocusIdx` scoping, the pill click listener (`blogsActivePill.addEventListener`, still navigates to `blogs.html?slug=<slug>`), the `blogsHelixDead` loop hardening, and the `if (!blogsRenderer)` stage-hiding. `escHtml` is still used elsewhere (helix plate textures), so no dead helper was left behind.

### Verification
| Check | Result |
|---|---|
| `grep renderBlogsFallback \| blogs-fallback` in index.html + js/ | **0 matches — all gone** |
| `HELIX_*` const declarations | **4 — one each, load-handler scope** |
| `let BLOG_COUNT` / `let lastBlogFocusIdx` | **Still at load-handler scope** |
| Pill click listener present | **Yes** |
| `node --check` on all 3 inline script blocks in index.html | **Pass** |
| `node --check` on all 10 JS modules | **All pass** |
| Rebuild function + end-of-handler read back | Clean, no orphaned comments or broken structure |

### Note / consequence
With the strip gone, if WebGL/Three.js is unavailable the Trending section shows only the pill (the stage is hidden). That is what the owner asked for — no plain cards on home. The helix + pill are now the only Trending rendering.

### Still open (from this addendum)
1. **No live browser test was run for this removal** (no browser access from this subagent). After deploy, the parent must check the live home page on desktop and mobile: no stacked cards anywhere in the Trending section, helix + pill only, pill still opens the article.
2. Push + deploy not done, as instructed.

## Addendum A7 — Blog reader typography tightened to Wikipedia-like density (2026-12-07 ~18:25 PKT)

### What the owner asked
With a Wikipedia screenshot: the blog reading text is too big and too little text fits on one screen. Make the word size like Wikipedia's — smaller, comfortable body text so noticeably more text fits per screen on mobile and desktop, while staying easy to read.

### What changed (blogs.html only)
| Element | Before | After |
|---|---|---|
| Article body (`#modalBody` + new `.editorial-prose` rule) | 18px mobile / 19px desktop, line-height 1.85 | **16px, line-height 1.6** (both, explicit CSS rule + Tailwind classes) |
| Paragraph spacing (`.editorial-prose p`) | margin-bottom 1.5rem | **0.9rem** |
| H2 | 1.85rem (~29.6px), margin 2.25rem / 0.85rem, line-height 1.2 | **1.5rem (24px)**, margin 1.6rem / 0.5rem, line-height 1.25 |
| H3 | 1.45rem (~23.2px) | **1.25rem (20px)** |
| Blockquote | 1.15rem, margin 1.75rem 0, padding 1.25rem 1.5rem | **1rem**, margin 1.25rem 0, padding 0.9rem 1.25rem |
| Lists (ul/ol) | margin 1.25rem 0 1.5rem; li margin-bottom 0.5rem | margin 0.9rem 0 1rem; li margin-bottom **0.3rem** |
| Figures | margin 2rem 0 | **1.5rem 0** |
| Article title (`#modalTitle`) | text-3xl sm:text-5xl (30px / 48px) | **text-2xl sm:text-4xl (24px / 36px)** |
| Article subtitle (`#modalSubtitle`) | text-xl sm:text-2xl (20px / 24px) | **text-base sm:text-lg (16px / 18px)** |

### Untouched
- Font family unchanged (plain Inter sans, no calligraphy, no drop cap).
- Reader width unchanged (full-width article column, `md:grid-cols-[minmax(0,1fr)_300px]`).
- The fixed 300px sticky ad rail, two-column desktop layout, and single-column mobile stacking unchanged.
- No other page touched; no JS touched.

### Verification
| Check | Result |
|---|---|
| `.editorial-prose` rule read back | **font-size: 16px; line-height: 1.6** |
| `#modalBody` classes read back | **text-[16px] leading-[1.6]** |
| Old values (`text-[18px]`, `text-[19px]`, `leading-[1.85]`, `1.85rem`, `1.45rem`, `margin-bottom: 1.5rem`) | **0 matches — all gone** |
| Layout grid `minmax(0,1fr)_300px` | **Still present** |
| `node --check` on js/blogs.js | **Pass** |
| `node --check` on all 3 inline script blocks in blogs.html | **Pass** |

### Still open (from this addendum)
1. **No live browser test was run for this change** (no browser access from this subagent). After deploy, the parent should check the live reader on desktop and mobile: body text reads at Wikipedia-like size with noticeably more text per screen, headings no longer dominate, ad rail still 300px and sticky.
2. Push + deploy not done, as instructed.

---

## Addendum A8 — Independent pages restructure (2026-12-07 evening)

### The glitch
The blog reader was a fixed modal overlay (`#articleModal`) on top of the blogs list page. On mobile, scrolling the reader let the underlying list page show through underneath — the owner sent a phone screenshot showing the list footer ("EDITORIAL DESK · DECEMBER 01") bleeding through below the reader's Prev/Next buttons. Root cause: two scrollable layers stacked (the page behind + the modal's own scroll area), with the modal never fully isolating the page behind it on mobile browsers.

### Fix by construction
The modal reader is deleted entirely. Every article is now a real independent static page, so there is no overlay and no page behind to bleed through — the glitch cannot occur.

### New URL structure
| Old | New |
|---|---|
| `blogs.html?slug=<slug>` | `/blog/<slug>/` (real static file `blog/<slug>/index.html`) |
| `products.html?id=<code>` / `?product=` / `?code=` | `/product/<code>/` (served by `product/index.html` via `_redirects` 200-rewrite) |
| `blogs.html` / `products.html` | `/blogs`, `/products` (clean rewrites in `_redirects`) |

### Framework choice
No framework change and no build server. Static HTML generation at authoring time was chosen over a client-side router because it works on Cloudflare Pages direct upload with zero runtime dependency: pages work with JS disabled, each has real SEO (canonical, OG, JSON-LD Article), and deep links resolve as plain files. A router would have needed rewrite rules for every slug and would still render nothing without JS.

- Generator: `scripts/generate-blog-pages.mjs` (re-runnable, `node scripts/generate-blog-pages.mjs`, plus `--check` mode). It parses the 12 real `blog_posts` rows from `sql/migration-2026-12-07-real-data.sql`, renders `posts/<slug>.mdx` with an inlined mirror of the safe `js/lib/markdown.js` renderer (the ES-module import was tested and ruled out — Node treats `.js` as CJS here, no `package.json` `"type": "module"`), and writes `blog/<slug>/index.html` × 12. Takeaways use the old modal's derivation (first sentence of the first 3 long paragraphs); prev/next follow `sort_order`; recommended = next 3 by `sort_order`, wrapping.
- Each generated page: sticky header, hero cover, category/date/title/subtitle, 16px/1.6 prose (unchanged), fixed 300px sticky ad rail on desktop, takeaways, prev/next, share links (X/Facebook/WhatsApp/Email + copy-link) with the real clean URL, back-to-blogs link, reading-progress bar, canonical + OG + Twitter + JSON-LD Article, one H1 per page (MDX duplicate H1 dropped, as the old reader did).
- `blogs.html` (2822 → 2155 lines): modal HTML, `openArticleModal`/`closeArticleModal`, popstate/history code, modal share/bookmark/prev-next, `handleUrlParams`, modal-only CSS all deleted. Shelf/grid/Read Post/Enter now navigate to `/blog/<slug>/`. A tiny head script redirects legacy `?slug=`/`?id=` to the clean URL via `location.replace`. List, filters, search, trending shelf untouched.
- `index.html` / `js/home.js`: helix click + Trending pill now go to `/blog/<slug>/`.
- `product/index.html` (new): reads the code from the URL path (fallback `?code=` → `location.replace` to clean URL), looks up the same Supabase `products` table; with 0 products it shows the honest empty state ("This product isn't listed yet" + "Products coming soon") for any code. Real products (when added) render full detail from the DB row only; Buy/Reel stay disabled without real `buy_url`/`reel_url`. `noindex, follow` for the not-listed state; `Product` JSON-LD injected only for a real row. No fake data; the page never uses the list's offline demo fallback.
- `products.html`: card and related clicks now navigate to `/product/<code>/`; legacy query deep links redirect to the clean URL once the product is found; `?category=` filtering untouched. The old in-page detail overlay is now unreachable from clicks (code kept, dead-but-working).
- `_redirects` (new): `/product/* → /product/index.html 200`, `/blogs → /blogs.html 200`, `/products → /products.html 200`. No rule touches `/blog/` (real files).
- `sitemap.xml`: 12 clean `/blog/<slug>/` URLs + clean `/products`, `/blogs`; 0 `?slug=`. `llms.txt` links updated the same way. `js/lib/seo.js`: `blogSeo` canonical → `/blog/<slug>/`, `productSeo` canonical → `/product/<code>/`.

### Reader: borders removed
Article and recommended sections are flat — no border/shadow/rounded-card styling on the article container or the recommended area (generated pages carry an explicit "flat reading surface" comment). Remaining borders are unrelated UI (header bottom border, button pills, blockquote left rule, ad-slot placeholder, footer top border). 16px/1.6 typography, reader width, and the 300px ad rail are unchanged.

### Recommended blogs: halved
| Element | Old (modal Up-Next) | New (static page) |
|---|---|---|
| Image height | `aspect-[16/10]` | `aspect-[16/5]` — exactly half |
| Title text | `text-base` (16px) | `text-xs` (12px) |
| Category text | `text-[9px]` | `text-[8px]` |
| Card gap | `gap-2.5` (10px) | `gap-1` (4px) |
| Grid gap | `gap-4` (16px) | `gap-2` (8px) |
| Section padding | `p-6` (24px) | `p-3` (12px) |

### Mobile: 2-column grids
| Grid | Old (mobile) | New (mobile) | Tablet/laptop |
|---|---|---|---|
| `#remainingBlogsGrid` (blogs list) | `grid-cols-1` | `grid-cols-2`, smaller cards (title `text-xl` → `text-base sm:text-xl`, tighter gaps) | `sm:`/`lg:` unchanged |
| `#productGrid` (products list) | `grid-cols-1` | `grid-cols-2`, smaller cards (image `aspect-square` → `aspect-[4/3]`, title `text-xl` → `text-base`, price `text-lg` → `text-base`, CODE pill `text-[11px]` → `text-[10px]`, gaps `gap-x-7 gap-y-12` → `gap-x-3 gap-y-8`) | `sm:grid-cols-2 lg:grid-cols-4` and all `sm:` sizes byte-identical |
| `#detailRelatedGrid` | already `grid-cols-2` | unchanged | unchanged |

Mobile grid inline ad spans both columns. Detail-layout rows (gallery+actions, description+ad rail, specs, pros/cons) still stack 1-column on mobile — correct for those, left as-is.

### Verification (coordinator, after both workers)
| Check | Result |
|---|---|
| `node --check` on all 10 JS modules + `scripts/generate-blog-pages.mjs` | All pass |
| Generator run + `--check` | 12/12 pages, CHECK OK |
| Each generated page: own title/H1, rendered body, canonical, OG, JSON-LD Article, prev/next by `sort_order`, share links with clean URL, 3 recommended cards, takeaways | 12/12 pass (spot-checked + worker verification) |
| `#articleModal` / `openArticleModal` anywhere (html/js) | 0 matches (one stale comment in `js/blogs.js` found and removed by coordinator) |
| `blogs.html?slug=` anywhere | 0 matches |
| `js/lib/seo.js` contains BOTH workers' edits (blog + product canonicals) | Confirmed, no overwrite conflict |
| Recommended image `aspect-[16/5]` on generated page; article/recommended sections border-free | Confirmed |
| `#remainingBlogsGrid` / `#productGrid` mobile `grid-cols-2`, `sm:`/`lg:` unchanged | Confirmed |
| `product/index.html` exists, honest empty state, back-to-products link, canonical/OG/JSON-LD, no fake product data | Confirmed |
| `_redirects` present with `/product/*` 200-rewrite | Confirmed |
| Sitemap: 12 clean `/blog/` URLs, 0 `slug=`; XML parses | Confirmed |
| Secrets grep (service_role, tokens, private keys) | None (only pre-existing public anon key) |

### Still open
1. **No live browser test was run for this change** (no browser access from the coordinator or workers). After deploy, the parent should verify live: a blog article opens as a real page at `/blog/<slug>/` with no bleed-through on mobile scroll; pill/card links land on clean URLs; Back closes to the list in one press; `/product/PRD-1001/` shows the honest empty state; mobile grids show 2 columns on phones; recommended cards read at half size.
2. Push + deploy not done, as instructed. Note for the deploy: the new `blog/` directory (12 files), `product/index.html`, `scripts/generate-blog-pages.mjs`, and `_redirects` must all be included in the snapshot push or the clean URLs will 404.
3. The in-page product detail overlay in `products.html` is now unreachable (dead-but-working code kept). Removing it is optional cleanup, not required.
4. `/blogs` and `/products` clean URLs in sitemap/canonical rely on the `_redirects` 200-rewrites; if `.html` URLs are preferred there, revert only those lines.

## Addendum A9 — /product/* routing failure: clean product URLs serve the home page (2026-12-07 ~19:00 PKT)

### What the parent verified live (2026-12-07 ~18:53 PKT)
- `/product/` → 200, correct product page ("Product Not Listed Yet | Honest Tech Finds").
- `/product/PRD-1001/` and `/product/xyz123/` → 200 but serve the **home page HTML** (byte-identical to root `index.html`), not `product/index.html`.
- `/product/index.html` directly → 308 to `/product/`, then the correct product page.
- The deployed `_redirects` (verified in the deploy staging dir) contained exactly one rule: `/product/* /product/index.html 200`. Clean UTF-8, LF, no BOM.
- Blog article pages (`/blog/<slug>/`) work fine as real static files.

### Root cause (confirmed by live probes, 2026-12-07 ~19:00 PKT)
The `_redirects` rule is **not** the mechanism serving the home page — Cloudflare Pages' built-in SPA fallback is. Probes of paths with no rule at all all return 200 with the home page HTML, byte-identical to `/`:
`/nonexistent/`, `/foo/bar/`, `/products/xyz/`, `/blog/xyz/`, `/product/a/b/c/`, `/assets/xyz/` — every one 200, home page.
That is Pages' documented behaviour: **a project with no top-level `404.html` is treated as a single-page app, and Pages serves the root `index.html` for every address that matches no file.** (Confirmed in Cloudflare's own community/docs and in independent write-ups of the same behaviour, e.g. Stratara's 2026-11-23 Pages notes and the Cloudflare community thread on SPA routing: "if a Pages project does not include a 404.html file at the root, Cloudflare Pages automatically treats it as an SPA and captures all non-existing pages to the root".)
Two further facts make the rewrite unfixable in its current form:
1. A rewrite target ending in `.html` cannot survive Pages' clean-URL canonicalization — a direct request for `/product/index.html` answers 308 to `/product/` (verified live). So even if the rule ran, its target would not be served as written.
2. The rule itself appears to be silently discarded at deploy (Pages' redirect parser drops rules whose destination, after stripping `.html`/`/index`, would re-match the source — here `/product/index.html` normalizes to `/product/`, which the `/product/*` splat matches). No deploy warning is emitted for this; the only evidence is that the rule has no observable effect while other `_redirects` rules on this same project demonstrably do (the earlier `/blogs` rewrite genuinely looped the site until its lines were removed).
Net: `/product/<code>/` can never reach `product/index.html` on this project as configured. The `/blog/<slug>/` URLs work for the opposite reason — they are real static files (`blog/<slug>/index.html`), so no rule or fallback is involved.

### Fix chosen: product detail moves to /product/?code=<code> (no rewrite needed)
`/product/?code=X` resolves natively to the real `product/` directory, so Pages serves `product/index.html` with no rule, no fallback, and no canonicalization in the way. This is the most robust form available — it depends on nothing but a real file on disk, which is exactly why `/product/` itself already works live. The clean-path alternative (`/product/:code /product/ 200` in `_redirects`) was rejected: it cannot be verified without a deploy, and it would still be fighting the same parser/fallback behaviour that just ate the splat rule.

### Files changed
| File | Change |
|---|---|
| `js/products.js` | `__CATALOG_OPEN_PRODUCT__` navigates to `/product/?code=<code>` (was `/product/<code>/`) |
| `products.html` (3 spots) | Grid card click, detail-overlay related-card click, and the legacy `?id=`/`?product=`/`?code=` deep-link redirect all target `/product/?code=<code>` |
| `product/index.html` | `?code=` is now used directly as the product code — the old handler redirected it to the broken clean path (`location.replace('/product/<code>/')`), which is removed; canonical/OG/JSON-LD URL (`cleanUrl`) is now `/product/?code=<code>`; related-card links use the query form; header comment documents the constraint |
| `js/lib/seo.js` | `productSeo` canonical now `/product/?code=<code>` |
| `_redirects` | The dead `/product/*` rule is removed; the file now documents why no product rule may be added back |

### Verification (local, this pass)
| Check | Result |
|---|---|
| Live probes: `/nonexistent/`, `/foo/bar/`, `/products/xyz/`, `/blog/xyz/`, `/product/a/b/c/`, `/assets/xyz/` | All 200, home-page HTML — SPA fallback confirmed as the serving mechanism |
| Live: `/product/PRD-1001/` body vs live `/` body | Byte-identical |
| Live: `/product/index.html` | 308 → `/product/` (rewrite target cannot survive canonicalization) |
| `grep '/product/' + code + '/'` in all `.html`/`.js` | 0 matches — no clean-path product link remains |
| `grep 'product/?code='` | Present in `js/products.js`, `products.html` (3), `product/index.html` (2), `js/lib/seo.js` |
| `grep "location.replace('/product/'"` (clean-URL redirect) | 0 matches |
| `node --check` on `js/products.js`, `js/lib/seo.js` | Both pass |
| Inline scripts extracted from `products.html` + `product/index.html`, `node --check` | All pass (the two "failures" in `products.html` are GLSL shader blocks, not JS — same as the earlier review) |
| Functional test of the actual `codeFromPath` + resolution code extracted from `product/index.html` | `/product/?code=PRD-1001` → code `PRD-1001`, canonical `/product/?code=PRD-1001`; `/product/` (no code) → empty code, falls back to `/products.html`; path form `/product/PRD-1001/` still resolves as a fallback; URL-encoded codes (`PRD%201002`) decode correctly |
| Secrets grep | None introduced |

### Behaviour preserved
- Unknown codes still show the honest empty state ("Product Not Listed Yet"), now with the requested code shown from `?code=` (the `detailEmptyCodeLine` reads the same `code` variable).
- `/product/` with no code still shows the empty state.
- No fake products or data added. Sitemap needs no change (it lists no product URLs — there are 0 products).
- `/blog/<slug>/`, `/blogs`, `/products` untouched. (Correction to Addendum A8 item 4: `/blogs` and `/products` do **not** rely on `_redirects` rewrites — there are no such rules in the file; Pages serves `blogs.html`/`products.html` natively at those clean paths.)

### What the parent must verify live after deploy
1. `/product/?code=PRD-1001` serves the product page (title "Product Not Listed Yet | Honest Tech Finds") and shows "Requested code: PRD-1001" — NOT the home page.
2. `/product/?code=xyz123` shows the same honest empty state.
3. `/product/` (no code) still shows the empty state.
4. Clicking a product card / related card (once real products exist) lands on `/product/?code=<code>` and renders the product.
5. The old clean URL `/product/PRD-1001/` will STILL serve the home page — that is Pages' SPA fallback, not a bug in this fix, and it cannot be changed without adding a top-level `404.html` (a separate decision: it would turn the fallback off site-wide, so every mistyped URL would 404 instead of showing the home page). No in-site link uses the clean form any more, so nothing in the site leads there.
6. No push/deploy was done in this pass, as instructed — the parent must push (snapshot) and redeploy, then run checks 1–4.
