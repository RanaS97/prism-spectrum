-- =============================================================================
-- PRISM SPECTRUM — MIGRATION 2026-12-07: REAL DATA SWAP
-- Run ONCE in the Supabase SQL Editor (project honest-tech-finds).
-- Transforms the live database from test/seed data to the real launch data:
--   * products:  DELETE ALL rows (owner decision 2026-12-07 — products come
--     later; the site shows an honest "products coming soon" empty state
--     when Supabase returns zero products).
--   * categories: keep/insert the 14 categories.
--   * blog_categories: keep/insert the 5 categories.
--   * blog_posts: delete the 12 old test posts, insert the 12 new real
--     posts (full MDX bodies live in posts/<slug>.mdx on GitHub).
--   * notifications: delete the 5 old test notifications.
-- Idempotent-safe: re-running is a no-op (deletes are by key/slug, inserts
-- use ON CONFLICT DO NOTHING).
-- Do NOT run this file yourself from the agent — the parent runs it via the
-- Supabase SQL Editor and verifies counts afterwards:
--   products 0, categories 14, blog_categories 5, blog_posts 12.
-- =============================================================================

-- ------------------------------------------------------------
-- 1) PRODUCTS — clear entirely (owner decision 2026-12-07)
-- ------------------------------------------------------------
delete from public.products;

-- ------------------------------------------------------------
-- 2) CATEGORIES — keep/insert the 14 categories
-- ------------------------------------------------------------
insert into public.categories (name, slug, emoji, gradient_from, gradient_to, sort_order) values
  ('Runtime', 'runtime', '⚡', '#38bdf8', '#0b192c', 1),
  ('Optics', 'optics', '🔍', '#818cf8', '#12132e', 2),
  ('Storage', 'storage', '💾', '#fb923c', '#261308', 3),
  ('Shaders', 'shaders', '🎨', '#c084fc', '#1c0d2b', 4),
  ('Edge', 'edge', '🌐', '#2dd4bf', '#081f1e', 5),
  ('Vectors', 'vectors', '📐', '#f43f5e', '#260910', 6),
  ('Neural', 'neural', '🧠', '#60a5fa', '#0c182e', 7),
  ('Streams', 'streams', '🌊', '#34d399', '#082117', 8),
  ('Canvas', 'canvas', '🖼️', '#fbbf24', '#241907', 9),
  ('Compute', 'compute', '🖥️', '#a855f7', '#190b29', 10),
  ('Security', 'security', '🛡️', '#f87171', '#2b0d0d', 11),
  ('Network', 'network', '🕸️', '#38bdf8', '#0b1a2c', 12),
  ('DevOps', 'devops', '⚙️', '#fbbf24', '#241907', 13),
  ('Tools', 'tools', '🧰', '#a78bfa', '#1c0d2b', 14)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 3) BLOG CATEGORIES — keep/insert the 5 categories
-- ------------------------------------------------------------
insert into public.blog_categories (name, slug, emoji, sort_order) values
  ('Trending', 'trending', '🔥', 1),
  ('AI & Future', 'ai-future', '🤖', 2),
  ('Hidden Stories of Internet', 'hidden-stories-of-internet', '🕵️', 3),
  ('Technology', 'technology', '💻', 4),
  ('Design & Craft', 'design-craft', '🎨', 5)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 4) BLOG POSTS — delete the old test posts, insert the 12 real posts
-- ------------------------------------------------------------
delete from public.blog_posts where slug in (
  'spectrum-4-2-release',
  '78-percent-faster-cold-starts',
  'keynote-recap',
  'optic-canvas-engine',
  'ray-mesh-db-launch',
  'zero-latency-collab',
  'glsl-shader-toolkit',
  'enterprise-sla-99-999',
  'edge-model-inference',
  'open-source-grants',
  'next-gen-cli-5-0',
  'design-system-tokens'
);

insert into public.blog_posts (title, subtitle, category, slug, excerpt, cover_image_url, github_content_path, sort_order, is_trending, trending_rank, is_published, published_at, seo_title, seo_description) values
  ('THE AI GADGET HANGOVER', 'AI GADGETS', 'Trending', 'ai-gadget-hangover', 'What the Humane Pin and the Rabbit R1 taught us about demos, subscriptions, and the phone that refuses to die.', 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=640&q=85', 'posts/ai-gadget-hangover.mdx', 1, true, 9, true, '2026-12-01T00:00:00Z', 'The AI Gadget Hangover | Honest Tech Finds Blog', 'What Humane and Rabbit taught us about AI gadgets: demos are not products, subscriptions are the real price, and the phone is not dead yet.'),
  ('YOUR NEXT LAPTOP HAS AN NPU', 'NEURAL COMPUTE', 'AI & Future', 'laptop-npu-explained', 'The neural processing unit, explained in plain words: what it does today, what the TOPS number hides, and whether it is worth paying for.', 'https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?auto=format&fit=crop&w=640&q=85', 'posts/laptop-npu-explained.mdx', 2, true, 8, true, '2026-12-03T00:00:00Z', 'Your Next Laptop Has an NPU. Here''s What It Actually Does | Honest Tech Finds Blog', 'The NPU explained in plain English: what it does for video calls, captions and battery life, what TOPS really means, and when it is worth paying for.'),
  ('THE INTERNET''S LOST NEIGHBORHOODS', 'WEB HISTORY', 'Hidden Stories of Internet', 'lost-neighborhoods-small-web', 'Before the feed, there were neighborhoods: forums, webrings, and homepages where the same few hundred people showed up every day.', 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=640&q=85', 'posts/lost-neighborhoods-small-web.mdx', 3, true, 7, true, '2026-12-05T00:00:00Z', 'The Internet''s Lost Neighborhoods: Life Before the Algorithm | Honest Tech Finds Blog', 'Before the feed there were neighborhoods: forums, webrings and homepages. Why they emptied, why the small web never died, and how to visit it again.'),
  ('WI-FI 7 ROUTERS: SHOULD YOU UPGRADE OR WAIT?', 'HOME NETWORKING', 'Technology', 'wifi-7-router-buying-guide', 'Wi-Fi 7 promises faster speeds and lower lag. The honest answer depends on your home, your devices, and your current router.', 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=640&q=85', 'posts/wifi-7-router-buying-guide.mdx', 4, true, 6, true, '2026-12-06T00:00:00Z', 'Wi-Fi 7 Routers: Should You Upgrade or Wait? | Honest Tech Finds Blog', 'Wi-Fi 7 explained honestly: wider channels, multi-link operation, the device problem, and when upgrading actually makes sense for your home.'),
  ('YOUR PHONE BATTERY IS LYING TO YOU', 'SMARTPHONES', 'Trending', 'phone-battery-health-guide', 'The percentage in the corner is a guess, not a gauge. How battery health really works, the habits that help, and when to replace the battery.', 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=640&q=85', 'posts/phone-battery-health-guide.mdx', 5, true, 5, true, '2026-12-07T00:00:00Z', 'Your Phone Battery Is Lying to You. Here''s How to Read It | Honest Tech Finds Blog', 'Why your battery percentage is a guess, what battery health really means, the habits that slow wear, and when a new battery beats a new phone.'),
  ('THE MECHANICAL KEYBOARD RABBIT HOLE', 'KEYBOARDS & CRAFT', 'Design & Craft', 'mechanical-keyboard-rabbit-hole', 'It starts with one board that feels wonderful. Then come the switches, the keycaps, and the midnight stabilizer videos. How to enjoy it — and escape it.', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=640&q=85', 'posts/mechanical-keyboard-rabbit-hole.mdx', 6, true, 4, true, '2026-12-08T00:00:00Z', 'The Mechanical Keyboard Rabbit Hole (And How to Escape It) | Honest Tech Finds Blog', 'Why mechanical keyboards feel different, the three decisions that matter for a first board, and how to enjoy the hobby without falling down the rabbit hole.'),
  ('RSS ISN''T DEAD. IT JUST WENT UNDERGROUND', 'OPEN WEB', 'Hidden Stories of Internet', 'rss-isnt-dead', 'Google Reader died. The timelines won. But RSS never went away — it powers every podcast you listen to, and it is quietly coming back.', 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=640&q=85', 'posts/rss-isnt-dead.mdx', 7, true, 3, true, '2026-12-09T00:00:00Z', 'RSS Isn''t Dead. It Just Went Underground | Honest Tech Finds Blog', 'RSS never died: it powers every podcast and still lets you read the web without an algorithm. What it is, why platforms hid it, and how to start in ten minutes.'),
  ('USB-C FINALLY WON. SO WHY IS YOUR CABLE DRAWER STILL A MESS?', 'CABLES & PORTS', 'Technology', 'usb-c-cable-mess', 'One plug for everything, and a drawer where you still have to remember which cable is the good one. The labels that actually matter.', 'https://images.unsplash.com/photo-1585298723682-7115561c51b7?auto=format&fit=crop&w=640&q=85', 'posts/usb-c-cable-mess.mdx', 8, true, 2, true, '2026-12-10T00:00:00Z', 'USB-C Finally Won. So Why Is Your Cable Drawer Still a Mess? | Honest Tech Finds Blog', 'USB-C is one shape, not one standard. Which wattage and speed labels matter, what the EU law did not fix, and the three cables you actually need.'),
  ('ON-DEVICE AI: WHY YOUR PHONE WANTS TO THINK FOR ITSELF', 'EDGE AI', 'AI & Future', 'on-device-ai-explained', 'Every smart feature used to phone home. Now the thinking is moving into your pocket — faster, more private, and with one honest trade-off.', 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=640&q=85', 'posts/on-device-ai-explained.mdx', 9, true, 1, true, '2026-12-11T00:00:00Z', 'On-Device AI: Why Your Phone Wants to Think for Itself | Honest Tech Finds Blog', 'On-device AI explained: faster, more private, works offline — and the trade-off nobody mentions. How to tell if a phone is really doing local AI.'),
  ('THE DESIGN OF NOTHING', 'INDUSTRIAL DESIGN', 'Design & Craft', 'design-of-nothing', 'The best gadget in your home is the one you never think about. Why boring is the hardest design of all — and what to look for when you buy.', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=640&q=85', 'posts/design-of-nothing.mdx', 10, false, 0, true, '2026-12-12T00:00:00Z', 'The Design of Nothing: Why the Best Gadgets Disappear | Honest Tech Finds Blog', 'The best-designed gadget is the one you never notice. Why boring is hard, how to spot design that ages well, and the test to run before you buy.'),
  ('WHO ACTUALLY INVENTED THE LIKE BUTTON?', 'SOCIAL WEB', 'Hidden Stories of Internet', 'who-invented-the-like-button', 'It is the most-clicked button in history — and no single person invented it. Vimeo, FriendFeed, Facebook, and the consequences nobody predicted.', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=640&q=85', 'posts/who-invented-the-like-button.mdx', 11, false, 0, true, '2026-12-13T00:00:00Z', 'Who Actually Invented the Like Button? | Honest Tech Finds Blog', 'The like button was not invented by one person: Vimeo shipped it first, FriendFeed made it social, Facebook made it universal. The messy, honest history.'),
  ('E-INK TABLETS GREW UP', 'READING & FOCUS', 'Technology', 'e-ink-tablets-2026', 'They are not just for reading anymore. Notebooks, planners, sketchpads, and focus tools — with honest limits you should know before buying.', 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=640&q=85', 'posts/e-ink-tablets-2026.mdx', 12, false, 0, true, '2026-12-14T00:00:00Z', 'E-Ink Tablets Grew Up. They''re Not Just for Reading Anymore | Honest Tech Finds Blog', 'E-ink tablets are now notebooks, planners and focus tools. Why they feel different, what the new ones can do, the honest limits, and who should buy one.')
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 5) NOTIFICATIONS — delete the old test notifications
-- ------------------------------------------------------------
delete from public.notifications where title in (
  'Order Confirmed',
  'Runtime Back in Stock',
  'New Blog: SPECTRUM 4.2 Release',
  'System Maintenance',
  'Storage Quota'
);

-- ------------------------------------------------------------
-- Verify (run separately in the SQL Editor):
--   select 'products', count(*) from public.products
--   union all select 'categories', count(*) from public.categories
--   union all select 'blog_categories', count(*) from public.blog_categories
--   union all select 'blog_posts', count(*) from public.blog_posts;
-- Expected: products 0, categories 14, blog_categories 5, blog_posts 12.
-- =============================================================================
