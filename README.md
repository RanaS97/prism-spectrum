# Honest Tech Finds

An independent tech guide — tested picks, plain-words reviews and buying guides, with an honest affiliate model. We publish 12 long-form essays and guides across 14 real product categories. There are no product listings yet — products are coming later.

When a page links to a product, that link may earn us a commission if you buy through it. A commission never decides what we recommend. Affiliate programs such as Amazon Associates are named only as examples of established programs — Amazon Associates is not active on this site.

Live site: [https://prism-spectrum-1wd.pages.dev](https://prism-spectrum-1wd.pages.dev)

## Design

All three pages preserve their exact original visual design — no CSS, layout, or Three.js changes. Only the data source has been made dynamic:

| Page | Original File | Dynamic Data Source |
|------|--------------|---------------------|
| Home | `3d_prism_home_about_products_blogs_showcase.html` | Supabase `products` + `blog_posts` |
| Products Catalog | `3d_morphing_particle_bubble_hero_supabase_product_catalog (1).html` | Supabase `products` + `categories` |
| Blogs | `3d_editorial_bookshelf_blog (4).html` | Supabase `blog_posts` + GitHub MDX |

## Architecture

**Hybrid Stack (recommended from the project plan):**

- **Supabase** (PostgreSQL + Storage + RLS): products, categories, blog metadata, ad slots
- **GitHub**: long-form blog article bodies (MDX, version-controlled, CDN-served via raw.githubusercontent.com)
- **Cloudflare Pages**: static hosting, global CDN, edge functions, env vars

## Project Structure

```
prism-spectrum/
├── index.html                  # Home page (Prism 3D, dynamic products + blogs)
├── products.html               # Products catalog (dynamic categories + grid)
├── blogs.html                  # Blogs (dynamic archive + GitHub MDX reader)
├── js/
│   ├── lib/
│   │   ├── supabase-client.js  # Supabase client singleton
│   │   ├── api-helpers.js      # Typed Supabase query wrappers
│   │   ├── github-fetcher.js   # GitHub MDX content fetcher
│   │   └── utils.js            # Formatting, slugify, image helpers
│   ├── home.js                 # Home page data wiring
│   ├── products.js             # Products catalog data wiring
│   └── blogs.js                # Blogs data wiring
├── sql/
│   ├── schema.sql              # Tables, indexes, RLS policies, storage buckets
│   └── seed.sql                # Seed data (14 categories, 12 real blog posts, ad slots — no products; products are added later by the owner)
├── posts/                       # 12 real blog articles (MDX) — e.g. posts/ai-gadget-hangover.mdx
│   └── (see sql/seed.sql for the full list; bodies are fetched from GitHub via raw.githubusercontent.com)
├── .env.example                # Environment variable template
└── README.md                   # This file
```

## Quick Start

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Copy your **Project URL** and **Anon Key** from Settings → API

### 2. Set up the database

Open the Supabase SQL Editor and run:

1. `sql/schema.sql` — creates tables, indexes, RLS policies, storage buckets
2. `sql/seed.sql` — populates initial data

### 3. Configure environment variables

**Option A: Cloudflare Pages (production)**
Set these in your Cloudflare Pages dashboard (Settings → Environment variables):

```
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
GITHUB_OWNER=your-github-username
GITHUB_REPO=prism-spectrum
GITHUB_BRANCH=main
```

**Option B: Local development**
Edit the `<meta>` tags in each HTML file, or set `window.SUPABASE_URL` and `window.SUPABASE_ANON_KEY` before the module scripts load.

Or copy `.env.example` to `.env` and use a local dev server that injects env vars.

### 4. Set up GitHub for blog content (optional)

Create a GitHub repo for your MDX blog posts. Add files like:

```
posts/ai-gadget-hangover.mdx
```

Set `GITHUB_OWNER`, `GITHUB_REPO`, and `GITHUB_BRANCH` env vars. The `github_content_path` column in `blog_posts` maps to file paths in this repo (e.g., `posts/ai-gadget-hangover.mdx`).

> **Products are intentionally empty for now** (owner decision 2026-12-07). The `products` table exists with `code`/`seo_*` columns, but no product rows are seeded — the site shows an honest "products coming soon" empty state until the owner adds real products. To swap a live database from the old test data to the current real data, run `sql/migration-2026-12-07-real-data.sql` once in the SQL Editor (it deletes all products, keeps the 14 categories, and replaces the old test blog posts with the 12 real ones). Expected counts afterwards: products 0, categories 14, blog_categories 5, blog_posts 12.

### 5. Run locally

Serve the static files:

```bash
# Using npx
npx serve prism-spectrum

# Or Python
cd prism-spectrum && python3 -m http.server 8000
```

Open `http://localhost:8000/index.html`. If Supabase isn't configured, the pages render with static seed data (design unchanged).

### 6. Deploy to Cloudflare Pages

1. Push this project to a GitHub repository
2. Connect the repo to Cloudflare Pages
3. Build command: leave blank (static site)
4. Output directory: `/` (root)
5. Add the environment variables from step 3
6. Deploy

## Data Flow

```
Supabase (PostgreSQL)
  ├── products      → Home marquee + Products catalog grid + Detail modal
  ├── categories    → Products filter bubbles
  ├── blog_posts    → Home helix + Blogs archive grid
  └── ad_slots      → Sidebar / inline ad placements
          │
          ▼ (metadata only)
GitHub (raw.githubusercontent.com)
  └── posts/*.mdx   → Long-form article bodies (fetched on demand)
```

## RLS Policy

All tables have public `SELECT` access for `anon` and `authenticated` roles. No public write access — content is managed via the Supabase Dashboard or service role.

## Development Notes

- **Do not modify CSS, class names, or Three.js shaders** — the visual design is locked
- Dynamic data is injected into existing containers using existing CSS classes
- All HTML files include `<meta>` tags for Supabase/GitHub configuration
- Fallback static data ensures the site works without Supabase (offline/demo mode)
- The Supabase client reads config from `window.*`, `<meta>` tags, or environment variables

## License

MIT — build something beautiful.
