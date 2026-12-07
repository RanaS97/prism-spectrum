-- =============================================================================
-- PRISM SPECTRUM — SUPABASE DATABASE SCHEMA
-- Hybrid stack: Supabase (PostgreSQL + Storage + RLS) + GitHub (long-form MDX)
--
-- Run this in your Supabase Dashboard → SQL Editor → New Query
-- =============================================================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1. CATEGORIES (powers catalog filter bubbles)
-- ------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,                 -- e.g. "Laptops", "Smartphones"
  slug text unique not null,                 -- e.g. "laptops", "smartphones"
  emoji text,
  gradient_from text,                        -- CSS gradient start
  gradient_to text,                          -- CSS gradient end
  product_count int default 0,
  sort_order int default 0,
  is_active boolean default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 1b. BLOG CATEGORIES (powers blog category filter pills)
-- ------------------------------------------------------------
create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,                 -- e.g. "Trending", "AI & Future"
  slug text unique not null,
  emoji text,
  sort_order int default 0,
  is_active boolean default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. PRODUCTS (powers dual-row marquee + catalog grid + detail)
-- ------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,                       -- card word / product name
  code text unique,                          -- PCODE, e.g. "PRD-1001" (searchable, shown on detail)
  seo_title text,                            -- search title (falls back to title + code)
  seo_description text,                      -- search description (falls back to short_desc)
  category text not null default 'MODULE',   -- badge / category filter value (must match a categories.name)
  description text,                          -- full detail-page description
  short_desc text,                           -- short card blurb
  image_url text,                            -- Supabase Storage public URL or HTTPS image
  gallery_images text[],                     -- array of image URLs for detail gallery
  price numeric(10,2) default 0,             -- buy button price
  buy_url text,                              -- external checkout link
  reel_url text,                             -- YouTube / MP4 / direct video
  specs jsonb default '{}',                  -- {arch, speed, deploy, warranty}
  pros text[],                               -- array of pros
  cons text[],                               -- array of cons
  row_group int not null default 1 check (row_group in (1, 2)),
                                            -- 1 = top row (L→R), 2 = bottom row (R→L)
  sort_order int not null default 0,
  is_active boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3. BLOG POSTS (metadata only; body lives on GitHub as MDX)
-- ------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default 'DISPATCH', -- category tag
  category text not null default 'ESSAY',   -- must match a blog_categories.name
  slug text unique,                          -- e.g. "spectrum-4-2-release" (reader deep link)
  author text not null default 'EDITORIAL DESK',
  trending_rank int not null default 0,      -- higher = more trending (home helix order)
  seo_title text,                            -- search title (falls back to title)
  seo_description text,                      -- search description (falls back to excerpt)
  excerpt text,                              -- short card description
  cover_image_url text,                      -- hero / cover image
  github_content_path text,                  -- path to MDX in GitHub repo
  github_repo text default '',               -- GitHub repo for content
  sort_order int not null default 0,         -- spiral / helix order
  is_trending boolean default false,         -- show in 3D bookshelf hero
  is_published boolean default true,
  published_at timestamptz default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 4. AD SLOTS (dynamic ad management)
-- ------------------------------------------------------------
create table if not exists public.ad_slots (
  id uuid primary key default gen_random_uuid(),
  slot_key text unique not null,             -- e.g. "product-detail-sidebar", "blog-sidebar"
  title text,
  image_url text,
  target_url text,
  html_content text,                         -- custom HTML for complex ads
  is_active boolean default true,
  start_at timestamptz,
  end_at timestamptz,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 5. NOTIFICATIONS (real-time toast notifications)
-- ------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('info', 'success', 'warning', 'error', 'order', 'restock', 'blog_post', 'system')),
  title text not null,
  message text not null,
  target_url text,                           -- optional deep link on click
  image_url text,                            -- optional image/icon
  is_read boolean default false,
  is_dismissed boolean default false,
  priority int default 0,                    -- higher = more urgent
  expires_at timestamptz,                    -- auto-dismiss after expiry
  created_at timestamptz not null default now()
);

-- Indexes for notifications
create index if not exists idx_notifications_is_read on public.notifications(is_read);
create index if not exists idx_notifications_is_dismissed on public.notifications(is_dismissed);
create index if not exists idx_notifications_type on public.notifications(type);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);
create index if not exists idx_notifications_expires_at on public.notifications(expires_at);

-- RLS for notifications
alter table public.notifications enable row level security;

create policy "Public read access on notifications"
  on public.notifications for select to anon, authenticated using (true);

-- ------------------------------------------------------------
-- INDEXES
-- ------------------------------------------------------------
create index if not exists idx_products_category on public.products(category);
create index if not exists idx_products_row_group on public.products(row_group);
create index if not exists idx_products_is_active on public.products(is_active);
create index if not exists idx_products_sort_order on public.products(sort_order);
create index if not exists idx_products_code on public.products(code);

create index if not exists idx_categories_slug on public.categories(slug);
create index if not exists idx_categories_is_active on public.categories(is_active);
create index if not exists idx_categories_sort_order on public.categories(sort_order);

create index if not exists idx_blog_posts_is_published on public.blog_posts(is_published);
create index if not exists idx_blog_posts_is_trending on public.blog_posts(is_trending);
create index if not exists idx_blog_posts_sort_order on public.blog_posts(sort_order);
create index if not exists idx_blog_posts_slug on public.blog_posts(slug);
create index if not exists idx_blog_posts_category on public.blog_posts(category);
create index if not exists idx_blog_posts_trending_rank on public.blog_posts(trending_rank desc);

create index if not exists idx_blog_categories_slug on public.blog_categories(slug);
create index if not exists idx_blog_categories_is_active on public.blog_categories(is_active);
create index if not exists idx_blog_categories_sort_order on public.blog_categories(sort_order);

create index if not exists idx_ad_slots_slot_key on public.ad_slots(slot_key);
create index if not exists idx_ad_slots_is_active on public.ad_slots(is_active);

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY — public read for everyone (anon + authenticated)
-- ------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.blog_categories enable row level security;
alter table public.products enable row level security;
alter table public.blog_posts enable row level security;
alter table public.ad_slots enable row level security;

create policy "Public read access on categories"
  on public.categories for select to anon, authenticated using (true);

create policy "Public read access on products"
  on public.products for select to anon, authenticated using (true);

create policy "Public read access on blog_posts"
  on public.blog_posts for select to anon, authenticated using (true);

create policy "Public read access on blog_categories"
  on public.blog_categories for select to anon, authenticated using (true);

create policy "Public read access on ad_slots"
  on public.ad_slots for select to anon, authenticated using (true);

-- ------------------------------------------------------------
-- STORAGE BUCKETS (public read; admin writes via service role / dashboard)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('blog-covers', 'blog-covers', true),
  ('category-icons', 'category-icons', true)
on conflict (id) do nothing;

create policy "Public read access for product-images"
  on storage.objects for select to public using (bucket_id = 'product-images');

create policy "Public read access for blog-covers"
  on storage.objects for select to public using (bucket_id = 'blog-covers');

create policy "Public read access for category-icons"
  on storage.objects for select to public using (bucket_id = 'category-icons');

-- =============================================================================
-- End of schema. Next: run sql/seed.sql to populate initial data.
-- =============================================================================
