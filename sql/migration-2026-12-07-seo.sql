-- =============================================================================
-- PRISM SPECTRUM — MIGRATION 2026-12-07 (2): SEO fields
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- Run AFTER sql/migration-2026-12-07-db-driven.sql (it needs the products.code column).
-- Adds seo_title / seo_description to products and blog_posts so each
-- product page and article gets its own search title + description.
-- The site falls back to title / short description when these are empty.
-- =============================================================================

alter table public.products add column if not exists seo_title text;
alter table public.products add column if not exists seo_description text;
alter table public.blog_posts add column if not exists seo_title text;
alter table public.blog_posts add column if not exists seo_description text;

update public.products
  set seo_title = title || ' (' || code || ') | Honest Tech Finds',
      seo_description = left(coalesce(short_desc, description, ''), 160)
  where seo_title is null;

update public.blog_posts
  set seo_title = title || ' | Honest Tech Finds Blog',
      seo_description = left(coalesce(excerpt, ''), 160)
  where seo_title is null;

-- Verify with:
--   select title, code, seo_title from public.products order by code limit 3;
--   select title, slug, seo_title from public.blog_posts order by sort_order limit 3;
