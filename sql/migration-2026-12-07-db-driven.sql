-- =============================================================================
-- PRISM SPECTRUM — MIGRATION 2026-12-07: everything DB-driven
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- - Products get a real `code` (PCODE, searchable) and categories aligned
--   with the `categories` table (top selection comes from the DB).
-- - New `blog_categories` table: blog category pills come from the DB.
-- - blog_posts gains category / slug / author / trending_rank so trending
--   blogs, categories and blog data are all managed from the DB.
-- - Pictures (image_url / cover_image_url) and reels (reel_url) are links
--   stored in the DB — no code change needed for those.
-- =============================================================================

-- ------------------------------------------------------------
-- PRODUCTS: code column + align category names with categories table
-- ------------------------------------------------------------
alter table public.products add column if not exists code text unique;

insert into public.categories (name, slug, emoji, gradient_from, gradient_to, sort_order) values
  ('Security', 'security', '🛡️', '#f87171', '#2b0d0d', 11),
  ('Network', 'network', '🕸️', '#38bdf8', '#0b1a2c', 12),
  ('DevOps', 'devops', '⚙️', '#fbbf24', '#241907', 13),
  ('Tools', 'tools', '🧰', '#a78bfa', '#1c0d2b', 14)
on conflict (slug) do nothing;

update public.products set code = 'PRD-1001', category = 'Runtime'   where title = 'Runtime';
update public.products set code = 'PRD-1002', category = 'Optics'    where title = 'Optics';
update public.products set code = 'PRD-1003', category = 'Canvas'    where title = 'Canvas';
update public.products set code = 'PRD-1004', category = 'Compute'   where title = 'Compute';
update public.products set code = 'PRD-1005', category = 'Storage'   where title = 'Storage';
update public.products set code = 'PRD-1006', category = 'Shaders'   where title = 'Shaders';
update public.products set code = 'PRD-1007', category = 'Edge'      where title = 'Edge';
update public.products set code = 'PRD-1008', category = 'Vectors'   where title = 'Vectors';
update public.products set code = 'PRD-1009', category = 'Security'  where title = 'Security';
update public.products set code = 'PRD-1010', category = 'Network'   where title = 'Mesh';
update public.products set code = 'PRD-1011', category = 'Storage'   where title = 'Analytics';
update public.products set code = 'PRD-1012', category = 'DevOps'    where title = 'Deploy';
update public.products set code = 'PRD-1013', category = 'Tools'     where title = 'Studio';
update public.products set code = 'PRD-1014', category = 'Storage'   where title = 'Sync';
update public.products set code = 'PRD-1015', category = 'Neural'    where title = 'Neural';
update public.products set code = 'PRD-1016', category = 'Tools'     where title = 'Studio Pro';

create index if not exists idx_products_code on public.products(code);

-- ------------------------------------------------------------
-- BLOG CATEGORIES (new table — drives the blog category pills)
-- ------------------------------------------------------------
create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null,
  emoji text,
  sort_order int default 0,
  is_active boolean default true,
  created_at timestamptz not null default now()
);

insert into public.blog_categories (name, slug, emoji, sort_order) values
  ('Trending', 'trending', '🔥', 1),
  ('AI & Future', 'ai-future', '🤖', 2),
  ('Hidden Stories of Internet', 'hidden-stories-of-internet', '🕵️', 3),
  ('Technology', 'technology', '💻', 4),
  ('Design & Craft', 'design-craft', '🎨', 5)
on conflict (slug) do nothing;

alter table public.blog_categories enable row level security;

create policy "Public read access on blog_categories"
  on public.blog_categories for select to anon, authenticated using (true);

create index if not exists idx_blog_categories_slug on public.blog_categories(slug);
create index if not exists idx_blog_categories_is_active on public.blog_categories(is_active);

-- ------------------------------------------------------------
-- BLOG POSTS: category / slug / author / trending_rank
-- ------------------------------------------------------------
alter table public.blog_posts add column if not exists category text not null default 'ESSAY';
alter table public.blog_posts add column if not exists slug text unique;
alter table public.blog_posts add column if not exists author text not null default 'EDITORIAL DESK';
alter table public.blog_posts add column if not exists trending_rank int not null default 0;

update public.blog_posts set category = 'Technology', slug = 'spectrum-4-2-release', trending_rank = 9 where title = 'SPECTRUM 4.2 RELEASE';
update public.blog_posts set category = 'Technology', slug = '78-percent-faster-cold-starts', trending_rank = 8 where title = '78% FASTER COLD STARTS';
update public.blog_posts set category = 'Trending', slug = 'keynote-recap', trending_rank = 7 where title = 'KEYNOTE RECAP';
update public.blog_posts set category = 'Design & Craft', slug = 'optic-canvas-engine', trending_rank = 6 where title = 'OPTIC CANVAS ENGINE';
update public.blog_posts set category = 'Technology', slug = 'ray-mesh-db-launch', trending_rank = 5 where title = 'RAY MESH DB LAUNCH';
update public.blog_posts set category = 'Technology', slug = 'zero-latency-collab', trending_rank = 4 where title = 'ZERO-LATENCY COLLAB';
update public.blog_posts set category = 'Design & Craft', slug = 'glsl-shader-toolkit', trending_rank = 3 where title = 'GLSL SHADER TOOLKIT';
update public.blog_posts set category = 'Technology', slug = 'enterprise-sla-99-999', trending_rank = 2 where title = 'ENTERPRISE SLA 99.999%';
update public.blog_posts set category = 'AI & Future', slug = 'edge-model-inference', trending_rank = 1 where title = 'EDGE MODEL INFERENCE';
update public.blog_posts set category = 'Hidden Stories of Internet', slug = 'open-source-grants', trending_rank = 0 where title = 'OPEN SOURCE GRANTS';
update public.blog_posts set category = 'Technology', slug = 'next-gen-cli-5-0', trending_rank = 0 where title = 'NEXT-GEN CLI 5.0';
update public.blog_posts set category = 'Design & Craft', slug = 'design-system-tokens', trending_rank = 0 where title = 'DESIGN SYSTEM TOKENS';

create index if not exists idx_blog_posts_category on public.blog_posts(category);
create index if not exists idx_blog_posts_trending_rank on public.blog_posts(trending_rank desc);
create index if not exists idx_blog_posts_slug on public.blog_posts(slug);

-- =============================================================================
-- End of migration. Verify with:
--   select count(*) from public.categories;     -- expect 14
--   select title, code, category from public.products order by code;
--   select count(*) from public.blog_categories; -- expect 5
--   select title, category, slug, is_trending, trending_rank from public.blog_posts order by sort_order;
-- =============================================================================
