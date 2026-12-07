-- =============================================================================
-- PRISM SPECTRUM — MIGRATION 2026-12-07: REAL AFFILIATE CATEGORIES
-- Run ONCE in the Supabase SQL Editor (project honest-tech-finds).
-- Replaces the 14 abstract product categories with real Amazon/affiliate
-- tech categories that real products can be listed under.
--
--   * categories:  DELETE ALL rows, insert the 14 new categories.
--   * products:    NOT touched — stays ZERO (owner decision 2026-12-07).
--   * blog_posts:  NOT deleted. Only two subtitles are corrected to match
--                  the updated seed.sql / site fallback data.
-- Idempotent-safe: re-running deletes and re-inserts the same 14 rows.
-- Do NOT run this file yourself from the agent — the parent runs it via the
-- Supabase SQL Editor and verifies counts afterwards:
--   categories 14, products 0, blog_posts 12.
-- =============================================================================

-- ------------------------------------------------------------
-- 1) CATEGORIES — replace entirely with real affiliate categories
-- ------------------------------------------------------------
delete from public.categories;

insert into public.categories (name, slug, emoji, gradient_from, gradient_to, sort_order) values
  ('Laptops', 'laptops', '💻', '#38bdf8', '#0b192c', 1),
  ('Smartphones', 'smartphones', '📱', '#818cf8', '#12132e', 2),
  ('Audio & Headphones', 'audio-headphones', '🎧', '#f472b6', '#240a18', 3),
  ('Smart Home', 'smart-home', '🏠', '#34d399', '#082117', 4),
  ('Wearables', 'wearables', '⌚', '#2dd4bf', '#081f1e', 5),
  ('Gaming', 'gaming', '🎮', '#a855f7', '#190b29', 6),
  ('Cameras', 'cameras', '📷', '#f97316', '#241106', 7),
  ('Tablets & E-Readers', 'tablets-e-readers', '📖', '#c084fc', '#1c0d2b', 8),
  ('Computer Accessories', 'computer-accessories', '🖱️', '#60a5fa', '#0c182e', 9),
  ('Networking & Wi-Fi', 'networking-wifi', '📶', '#22d3ee', '#071d24', 10),
  ('Monitors & Displays', 'monitors-displays', '🖥️', '#4ade80', '#092112', 11),
  ('Storage & Memory', 'storage-memory', '💾', '#fb923c', '#261308', 12),
  ('Keyboards & Mice', 'keyboards-mice', '⌨️', '#f43f5e', '#260910', 13),
  ('Chargers & Cables', 'chargers-cables', '🔌', '#eab308', '#241907', 14)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 2) BLOG POSTS — subtitles only (no deletes, no new posts)
-- ------------------------------------------------------------
update public.blog_posts set subtitle = 'AI CHIPS'
  where slug = 'laptop-npu-explained';
update public.blog_posts set subtitle = 'HOME WI-FI'
  where slug = 'wifi-7-router-buying-guide';

-- ------------------------------------------------------------
-- Verify (run separately in the SQL Editor):
--   select 'categories', count(*) from public.categories
--   union all select 'products', count(*) from public.products
--   union all select 'blog_posts', count(*) from public.blog_posts;
-- Expected: categories 14, products 0, blog_posts 12.
--   select name, slug from public.categories order by sort_order;
-- =============================================================================
