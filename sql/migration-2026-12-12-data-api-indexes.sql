-- Honest Tech Finds — composite indexes for the edge-cached data API
-- Prepared 2026-12-12. NOT run live by Muse.
-- Run once in Supabase Dashboard -> SQL Editor when approved.
--
-- sql/schema.sql already has single-column indexes for category, row_group,
-- is_active, sort_order, code, slug, trending_rank, slot_key, etc. Those are
-- deliberately not duplicated here. These composites match the actual
-- filter + order shapes in functions/api/data.js. ad_slots needs no new
-- index: slot_key is unique. Primary keys cover product-by-id.

-- Complete catalog (original query has no is_active filter) and stable paging
create index if not exists idx_products_sort_id
  on public.products (sort_order, id);

-- Home marquee: active, row 1 then row 2, exactly 16 rows
create index if not exists idx_products_active_row_sort
  on public.products (row_group, sort_order, id)
  where is_active = true;

-- Category-filtered product reads
create index if not exists idx_products_category_sort
  on public.products (category, sort_order, id);

create index if not exists idx_categories_active_sort
  on public.categories (sort_order, id)
  where is_active = true;

-- Complete published archive and stable paging
create index if not exists idx_blog_posts_published_sort
  on public.blog_posts (sort_order, id)
  where is_published = true;

-- Home trending showcase
create index if not exists idx_blog_posts_trending_order
  on public.blog_posts (trending_rank desc, published_at desc, id)
  where is_published = true and is_trending = true;

-- Category-filtered published posts
create index if not exists idx_blog_posts_category_sort
  on public.blog_posts (category, sort_order, id)
  where is_published = true;

create index if not exists idx_blog_categories_active_sort
  on public.blog_categories (sort_order, id)
  where is_active = true;

-- Latest visible notifications
create index if not exists idx_notifications_visible_created
  on public.notifications (created_at desc, id)
  where is_dismissed = false;

-- Refresh planner statistics after adding the indexes.
analyze public.products;
analyze public.categories;
analyze public.blog_posts;
analyze public.blog_categories;
analyze public.notifications;
