-- =============================================================================
-- PRISM SPECTRUM — SEED DATA
-- Run this AFTER sql/schema.sql in your Supabase SQL Editor.
--
-- Owner decision (2026-12-07): PRODUCTS are intentionally empty for now.
-- The products table exists (with code/seo columns) for later use, but no
-- product rows are seeded — the site shows an honest "coming soon" empty
-- state until the owner adds real products. Only categories + blog posts
-- are seeded below.
-- =============================================================================

-- ------------------------------------------------------------
-- CATEGORIES (14 — product categories; kept even with zero products)
-- ------------------------------------------------------------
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
-- PRODUCTS — intentionally NONE (owner decision 2026-12-07).
-- Do not seed test products here; the site shows "products coming soon"
-- when Supabase returns zero products.
-- ------------------------------------------------------------

-- ------------------------------------------------------------
-- BLOG CATEGORIES
-- ------------------------------------------------------------
insert into public.blog_categories (name, slug, emoji, sort_order) values
  ('Trending', 'trending', '🔥', 1),
  ('AI & Future', 'ai-future', '🤖', 2),
  ('Hidden Stories of Internet', 'hidden-stories-of-internet', '🕵️', 3),
  ('Technology', 'technology', '💻', 4),
  ('Design & Craft', 'design-craft', '🎨', 5)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- BLOG POSTS (metadata — long-form bodies live on GitHub as MDX
-- in posts/<slug>.mdx; cover images are Unsplash, verified HTTP 200)
-- ------------------------------------------------------------
insert into public.blog_posts (title, subtitle, category, slug, excerpt, cover_image_url, github_content_path, sort_order, is_trending, trending_rank, is_published, published_at, seo_title, seo_description) values
  ('THE AI GADGET HANGOVER', 'AI GADGETS', 'Trending', 'ai-gadget-hangover', 'What the Humane Pin and the Rabbit R1 taught us about demos, subscriptions, and the phone that refuses to die.', 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=640&q=85', 'posts/ai-gadget-hangover.mdx', 1, true, 9, true, '2026-12-01T00:00:00Z', 'The AI Gadget Hangover | Honest Tech Finds Blog', 'What Humane and Rabbit taught us about AI gadgets: demos are not products, subscriptions are the real price, and the phone is not dead yet.'),
  ('YOUR NEXT LAPTOP HAS AN NPU', 'AI CHIPS', 'AI & Future', 'laptop-npu-explained', 'The NPU, explained in plain words: what it does today, what the TOPS number hides, and whether it is worth paying for.', 'https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?auto=format&fit=crop&w=640&q=85', 'posts/laptop-npu-explained.mdx', 2, true, 8, true, '2026-12-03T00:00:00Z', 'Your Next Laptop Has an NPU. Here''s What It Actually Does | Honest Tech Finds Blog', 'The NPU explained in plain English: what it does for video calls, captions and battery life, what TOPS really means, and when it is worth paying for.'),
  ('THE INTERNET''S LOST NEIGHBORHOODS', 'WEB HISTORY', 'Hidden Stories of Internet', 'lost-neighborhoods-small-web', 'Before the feed, there were neighborhoods: forums, webrings, and homepages where the same few hundred people showed up every day.', 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=640&q=85', 'posts/lost-neighborhoods-small-web.mdx', 3, true, 7, true, '2026-12-05T00:00:00Z', 'The Internet''s Lost Neighborhoods: Life Before the Algorithm | Honest Tech Finds Blog', 'Before the feed there were neighborhoods: forums, webrings and homepages. Why they emptied, why the small web never died, and how to visit it again.'),
  ('WI-FI 7 ROUTERS: SHOULD YOU UPGRADE OR WAIT?', 'HOME WI-FI', 'Technology', 'wifi-7-router-buying-guide', 'Wi-Fi 7 promises faster speeds and lower lag. The honest answer depends on your home, your devices, and your current router.', 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=640&q=85', 'posts/wifi-7-router-buying-guide.mdx', 4, true, 6, true, '2026-12-06T00:00:00Z', 'Wi-Fi 7 Routers: Should You Upgrade or Wait? | Honest Tech Finds Blog', 'Wi-Fi 7 explained honestly: wider channels, multi-link operation, the device problem, and when upgrading actually makes sense for your home.'),
  ('YOUR PHONE BATTERY IS LYING TO YOU', 'SMARTPHONES', 'Trending', 'phone-battery-health-guide', 'The percentage in the corner is a guess, not a gauge. How battery health really works, the habits that help, and when to replace the battery.', 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=640&q=85', 'posts/phone-battery-health-guide.mdx', 5, true, 5, true, '2026-12-07T00:00:00Z', 'Your Phone Battery Is Lying to You. Here''s How to Read It | Honest Tech Finds Blog', 'Why your battery percentage is a guess, what battery health really means, the habits that slow wear, and when a new battery beats a new phone.'),
  ('THE MECHANICAL KEYBOARD RABBIT HOLE', 'KEYBOARDS & CRAFT', 'Design & Craft', 'mechanical-keyboard-rabbit-hole', 'It starts with one board that feels wonderful. Then come the switches, the keycaps, and the midnight stabilizer videos. How to enjoy it — and escape it.', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=640&q=85', 'posts/mechanical-keyboard-rabbit-hole.mdx', 6, true, 4, true, '2026-12-08T00:00:00Z', 'The Mechanical Keyboard Rabbit Hole (And How to Escape It) | Honest Tech Finds Blog', 'Why mechanical keyboards feel different, the three decisions that matter for a first board, and how to enjoy the hobby without falling down the rabbit hole.'),
  ('RSS ISN''T DEAD. IT JUST WENT UNDERGROUND', 'OPEN WEB', 'Hidden Stories of Internet', 'rss-isnt-dead', 'Google Reader died. The timelines won. But RSS never went away — it powers every podcast you listen to, and it is quietly coming back.', 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=640&q=85', 'posts/rss-isnt-dead.mdx', 7, true, 3, true, '2026-12-09T00:00:00Z', 'RSS Isn''t Dead. It Just Went Underground | Honest Tech Finds Blog', 'RSS never died: it powers every podcast and still lets you read the web without an algorithm. What it is, why platforms hid it, and how to start in ten minutes.'),
  ('USB-C FINALLY WON. SO WHY IS YOUR CABLE DRAWER STILL A MESS?', 'CABLES & PORTS', 'Technology', 'usb-c-cable-mess', 'One plug for everything, and a drawer where you still have to remember which cable is the good one. The labels that actually matter.', 'https://images.unsplash.com/photo-1585298723682-7115561c51b7?auto=format&fit=crop&w=640&q=85', 'posts/usb-c-cable-mess.mdx', 8, true, 2, true, '2026-12-10T00:00:00Z', 'USB-C Finally Won. So Why Is Your Cable Drawer Still a Mess? | Honest Tech Finds Blog', 'USB-C is one shape, not one standard. Which wattage and speed labels matter, what the EU law did not fix, and the three cables you actually need.'),
  ('ON-DEVICE AI: WHY YOUR PHONE WANTS TO THINK FOR ITSELF', 'EDGE AI', 'AI & Future', 'on-device-ai-explained', 'Every smart feature used to phone home. Now the thinking is moving into your pocket — faster, more private, and with one honest trade-off.', 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=640&q=85', 'posts/on-device-ai-explained.mdx', 9, true, 1, true, '2026-12-11T00:00:00Z', 'On-Device AI: Why Your Phone Wants to Think for Itself | Honest Tech Finds Blog', 'On-device AI explained: faster, more private, works offline — and the trade-off nobody mentions. How to tell if a phone is really doing local AI.'),
  ('THE DESIGN OF NOTHING', 'INDUSTRIAL DESIGN', 'Design & Craft', 'design-of-nothing', 'The best gadget in your home is the one you never think about. Why boring is the hardest design of all — and what to look for when you buy.', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=640&q=85', 'posts/design-of-nothing.mdx', 10, false, 0, true, '2026-12-12T00:00:00Z', 'The Design of Nothing: Why the Best Gadgets Disappear | Honest Tech Finds Blog', 'The best-designed gadget is the one you never notice. Why boring is hard, how to spot design that ages well, and the test to run before you buy.'),
  ('WHO ACTUALLY INVENTED THE LIKE BUTTON?', 'SOCIAL WEB', 'Hidden Stories of Internet', 'who-invented-the-like-button', 'It is the most-clicked button in history — and no single person invented it. Vimeo, FriendFeed, Facebook, and the consequences nobody predicted.', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=640&q=85', 'posts/who-invented-the-like-button.mdx', 11, false, 0, true, '2026-12-13T00:00:00Z', 'Who Actually Invented the Like Button? | Honest Tech Finds Blog', 'The like button was not invented by one person: Vimeo shipped it first, FriendFeed made it social, Facebook made it universal. The messy, honest history.'),
  ('E-INK TABLETS GREW UP', 'READING & FOCUS', 'Technology', 'e-ink-tablets-2026', 'They are not just for reading anymore. Notebooks, planners, sketchpads, and focus tools — with honest limits you should know before buying.', 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=640&q=85', 'posts/e-ink-tablets-2026.mdx', 12, false, 0, true, '2026-12-14T00:00:00Z', 'E-Ink Tablets Grew Up. They''re Not Just for Reading Anymore | Honest Tech Finds Blog', 'E-ink tablets are now notebooks, planners and focus tools. Why they feel different, what the new ones can do, the honest limits, and who should buy one.')
on conflict do nothing;

-- ------------------------------------------------------------
-- AD SLOTS
-- ------------------------------------------------------------
insert into public.ad_slots (slot_key, title, image_url, target_url, html_content, is_active) values
  ('product-detail-sidebar', 'Featured Partner', null, 'https://example.com', '<div class="font-mono-editorial text-[10px] uppercase tracking-wider text-[#8a6314] mb-2">Ad · Reserved</div><div class="w-12 h-12 rounded-full bg-[#8a6314]/15 border border-[#8a6314]/30 text-[#8a6314] flex items-center justify-center font-serif-editorial font-bold text-lg mx-auto mb-2">✦</div><h4 class="font-serif-editorial text-xl font-bold text-[#181512] mb-1">Partner Hardware Suite</h4><p class="text-xs text-[#1c1915]/60">Dedicated sponsor placement for hardware and infrastructure partners.</p>', true),
  ('blog-sidebar', 'Editorial Sponsor', null, 'https://example.com', '<div class="font-mono-editorial text-[8px] uppercase tracking-wider text-[#5e574c] mb-2">Ad · Reserved</div><div class="w-10 h-10 rounded-full bg-[#153328]/10 text-[#153328] flex items-center justify-center font-serif-editorial font-bold text-lg mx-auto mb-3">✦</div><h4 class="font-serif-editorial text-lg font-bold text-[#161512] mb-2">Reserved Sponsor Slot</h4><p class="text-[11px] text-[#696257]">Vertical placement reserved for sponsor banners or partner promotions.</p>', true)
on conflict (slot_key) do nothing;

-- ------------------------------------------------------------
-- NOTIFICATIONS — none seeded. The old 5 test notifications were
-- removed (2026-12-07). Real notifications are created by the owner
-- from the Supabase dashboard when needed.
-- ------------------------------------------------------------

-- =============================================================================
-- End of seed data. Expected fresh-setup counts:
--   categories 14, products 0, blog_categories 5, blog_posts 12, ad_slots 2.
-- =============================================================================
