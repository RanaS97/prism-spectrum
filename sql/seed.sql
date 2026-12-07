-- =============================================================================
-- PRISM SPECTRUM — SEED DATA
-- Run this AFTER sql/schema.sql in your Supabase SQL Editor.
-- =============================================================================

-- ------------------------------------------------------------
-- CATEGORIES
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
-- PRODUCTS (16 items — 8 for row 1, 8 for row 2 of the dual-row marquee)
-- ------------------------------------------------------------
insert into public.products (title, code, category, description, short_desc, image_url, price, buy_url, reel_url, specs, pros, cons, row_group, sort_order) values
  ('Runtime', 'PRD-1001', 'Runtime', 'Isolate-based compute engine with sub-millisecond cold starts across global edge regions.', 'Edge compute engine', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Zero-Trust Verified Core","speed":"< 1.2ms Edge Response","deploy":"Instant Plug & Play","warranty":"3-Year Enterprise Care"}', ARRAY['Dedicated hardware-isolated security','Ultra-low latency real-time performance','Seamless cloud and edge integration'], ARRAY['Initial policy configuration required','Enterprise telemetry needs license key'], 1, 1),
  ('Optics', 'PRD-1002', 'Optics', 'GPU-accelerated WebGL and shader pipeline for real-time spatial interfaces.', 'WebGL shader pipeline', 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"GPU-Accelerated Pipeline","speed":"120fps Spatial Rendering","deploy":"WebGL Native","warranty":"Standard"}', ARRAY['Hardware-accelerated rendering','Real-time spatial interfaces','Automatic instancing'], ARRAY['WebGL context limits on mobile','Shader compilation overhead'], 1, 2),
  ('Canvas', 'PRD-1003', 'Canvas', 'Infinite 2D and 3D interactive workspace primitives with 120fps physics.', 'Spatial UI primitives', 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Infinite Canvas Engine","speed":"120fps Physics","deploy":"Spatial Native","warranty":"2-Year Care"}', ARRAY['Infinite 2D/3D workspace','120fps physics','Composable primitives'], ARRAY['High memory usage on large canvases','GPU required for 3D'], 2, 1),
  ('Compute', 'PRD-1004', 'Compute', 'Elastic autoscaling worker pools tailored for bursty parallel workloads.', 'Serverless workers', 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Autoscaling Worker Pools","speed":"Sub-millisecond cold start","deploy":"Serverless","warranty":"SLA 99.99%"}', ARRAY['Elastic autoscaling','Burst workload optimization','Global edge distribution'], ARRAY['Cold start on first invocation','Vendor lock-in risk'], 2, 2),
  ('Storage', 'PRD-1005', 'Storage', 'Distributed relational and vector storage with instant copy-on-write database branching.', 'Data fabric storage', 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Copy-on-Write Database","speed":"Instant branching","deploy":"Distributed","warranty":"Data durability SLA"}', ARRAY['Instant copy-on-write branching','Relational + vector storage','Preview deployment DBs'], ARRAY['Vector search index limits','Cross-region replication lag'], 1, 3),
  ('Shaders', 'PRD-1006', 'Shaders', 'Composable noise, dispersion, and volumetric lighting modules for production.', 'Shader toolkit', 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Composable GLSL Modules","speed":"Real-time compilation","deploy":"WebGL","warranty":"Module SLA"}', ARRAY['Noise/dispersion/volumetric modules','Production-ready','GLSL composable'], ARRAY['Shader learning curve','Mobile performance varies'], 1, 4),
  ('Edge', 'PRD-1007', 'Edge', 'Zero-config edge streaming with sub-millisecond state sync across all global nodes.', 'Edge runtime', 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Edge Streaming Network","speed":"Sub-millisecond state sync","deploy":"42+ Edge Regions","warranty":"Uptime SLA"}', ARRAY['Zero-config edge streaming','Sub-millisecond sync','Global node coverage'], ARRAY['Regional data residency','Edge cache invalidation'], 2, 3),
  ('Vectors', 'PRD-1008', 'Vectors', 'Run quantized embedding and vision models directly alongside your API routes.', 'AI inference at edge', 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Quantized Model Runtime","speed":"Zero cold-boot overhead","deploy":"Edge + API","warranty":"Model accuracy SLA"}', ARRAY['Quantized embedding models','Vision models at edge','Zero cold-boot'], ARRAY['Model size limits','Quantization accuracy trade-off'], 2, 4),
  ('Security', 'PRD-1009', 'Security', 'Cryptographically audited infrastructure with automatic multi-region failover.', 'Security suite', 'https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?auto=format&fit=crop&w=600&q=80', 0, null, null, '{"arch":"Zero-Trust Verified","speed":"< 1.2ms Edge Response","deploy":"Multi-region","warranty":"SOC 2 Type II"}', ARRAY['Cryptographic audit logs','Multi-region failover','Zero-trust architecture'], ARRAY['Complex initial setup','Key rotation overhead'], 1, 5),
  ('Mesh', 'PRD-1010', 'Network', 'Hardware-isolated mesh VPN gateway for private networking.', 'Mesh VPN', 'https://images.unsplash.com/photo-1517077304055-6e89abbf09b0?auto=format&fit=crop&w=600&q=80', 390.00, 'https://example.com/buy/mesh-vpn', null, '{"arch":"Hardware-Isolated Gateway","speed":"WireGuard performance","deploy":"Appliance","warranty":"3-Year Hardware"}', ARRAY['Hardware isolation','Private mesh networking','WireGuard performance'], ARRAY['Appliance cost','Physical setup required'], 2, 5),
  ('Analytics', 'PRD-1011', 'Storage', 'Real-time analytics with sub-millisecond query latency.', 'Analytics engine', 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80', 219.00, 'https://example.com/buy/analytics', null, '{"arch":"Columnar Store","speed":"Sub-ms queries","deploy":"Edge","warranty":"Data freshness SLA"}', ARRAY['Sub-millisecond queries','Real-time dashboards','Edge deployment'], ARRAY['Retention cost','Cardinality limits'], 1, 6),
  ('Deploy', 'PRD-1012', 'DevOps', 'One-command rollbacks with instant local tunnel previews.', 'Deployment platform', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80', 134.00, 'https://example.com/buy/deploy', null, '{"arch":"GitOps Pipeline","speed":"Instant rollback","deploy":"CI/CD","warranty":"Deployment SLA"}', ARRAY['One-command rollbacks','Local tunnel previews','CI/CD native'], ARRAY['Build minute limits','Custom domain setup'], 2, 6),
  ('Studio', 'PRD-1013', 'Tools', 'Unified contrast scales, motion curves, and accessible keyboard primitives.', 'Design system', 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=600&q=80', 188.00, 'https://example.com/buy/studio', null, '{"arch":"Token-Based Design","speed":"Compile-time validation","deploy":"CDN","warranty":"Accessibility WCAG AA"}', ARRAY['Unified contrast scales','Kinetic motion curves','Accessible keyboard primitives'], ARRAY['Design system adoption','Token migration effort'], 1, 7),
  ('Sync', 'PRD-1014', 'Storage', 'CRDT-based real-time sync built directly into the runtime layer.', 'Real-time sync', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80', 265.00, 'https://example.com/buy/sync', null, '{"arch":"CRDT Runtime","speed":"Conflict-free replication","deploy":"Edge","warranty":"Data consistency SLA"}', ARRAY['Conflict-free replicated data','Multiplayer editing','Runtime-native sync'], ARRAY['Conflict resolution complexity','Bandwidth for large docs'], 2, 7),
  ('Neural', 'PRD-1015', 'Neural', 'Neural vector indexer for semantic search and retrieval.', 'Vector indexer', 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=600&q=80', 299.00, 'https://example.com/buy/neural', null, '{"arch":"Neural Vector Index","speed":"Sub-ms semantic search","deploy":"Edge","warrancy":"Recall SLA"}', ARRAY['Semantic search','Vector retrieval','Edge-deployable'], ARRAY['Index rebuild cost','Embedding model drift'], 1, 8),
  ('Studio Pro', 'PRD-1016', 'Tools', 'Enterprise design system with team collaboration.', 'Pro design tools', 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=600&q=80', 349.00, 'https://example.com/buy/studiopro', null, '{"arch":"Team Collaboration","speed":"Real-time co-editing","deploy":"Cloud","warranty":"Enterprise SLA"}', ARRAY['Team collaboration','Real-time co-editing','Enterprise features'], ARRAY['Per-seat pricing','SSO setup required'], 2, 8);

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
-- BLOG POSTS (metadata — long-form bodies live on GitHub as MDX)
-- ------------------------------------------------------------
insert into public.blog_posts (title, subtitle, category, slug, excerpt, cover_image_url, github_content_path, sort_order, is_trending, trending_rank, is_published, published_at) values
  ('SPECTRUM 4.2 RELEASE', 'CORE ENGINE', 'Technology', 'spectrum-4-2-release', 'Introducing zero-config edge streaming, sub-millisecond state sync, and native GPU shader pipelines across all global nodes.', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=640&q=85', 'posts/spectrum-4-2.mdx', 1, true, 9, true, '2026-01-14T00:00:00Z'),
  ('78% FASTER COLD STARTS', 'EDGE RUNTIME', 'Technology', '78-percent-faster-cold-starts', 'Architectural deep dive into isolate snapshotting and distributed memory pooling across 42 edge regions.', 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=640&q=85', 'posts/78-percent-faster-cold-starts.mdx', 2, true, 8, true, '2026-02-03T00:00:00Z'),
  ('KEYNOTE RECAP', 'SPECIAL EVENT', 'Trending', 'keynote-recap', 'Highlights from our annual developer showcase featuring live 3D web demos, spatial UI primitives, and community awards.', 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=640&q=85', 'posts/keynote-recap.mdx', 3, true, 7, true, '2026-02-21T00:00:00Z'),
  ('OPTIC CANVAS ENGINE', 'WEBGL GRAPHICS', 'Design & Craft', 'optic-canvas-engine', 'Hardware-accelerated scene graph rendering with automatic instancing and post-processing bloom.', 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=640&q=85', 'posts/optic-canvas-engine.mdx', 4, true, 6, true, '2026-03-11T00:00:00Z'),
  ('RAY MESH DB LAUNCH', 'DATA FABRIC', 'Technology', 'ray-mesh-db-launch', 'Distributed relational and vector storage with instant copy-on-write database branching.', 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=640&q=85', 'posts/ray-mesh-db-launch.mdx', 5, true, 5, true, '2026-04-02T00:00:00Z'),
  ('ZERO-LATENCY COLLAB', 'REAL-TIME SYNC', 'Technology', 'zero-latency-collab', 'Conflict-free replicated data types built directly into the runtime layer.', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=640&q=85', 'posts/zero-latency-collab.mdx', 6, true, 4, true, '2026-04-19T00:00:00Z'),
  ('GLSL SHADER TOOLKIT', 'SHADER STUDIO', 'Design & Craft', 'glsl-shader-toolkit', 'A curated library of composable noise, dispersion, and volumetric lighting modules.', 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=640&q=85', 'posts/glsl-shader-toolkit.mdx', 7, true, 3, true, '2026-05-08T00:00:00Z'),
  ('ENTERPRISE SLA 99.999%', 'CLOUD INFRA', 'Technology', 'enterprise-sla-99-999', 'Multi-region active-active failover with automated traffic shifting.', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=640&q=85', 'posts/enterprise-sla.mdx', 8, true, 2, true, '2026-05-27T00:00:00Z'),
  ('EDGE MODEL INFERENCE', 'NEURAL COMPUTE', 'AI & Future', 'edge-model-inference', 'Run quantized embedding and vision models directly alongside your API routes.', 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=640&q=85', 'posts/edge-model-inference.mdx', 9, true, 1, true, '2026-06-14T00:00:00Z'),
  ('OPEN SOURCE GRANTS', 'COMMUNITY', 'Hidden Stories of Internet', 'open-source-grants', 'Funding 25 independent creative coders and open-source maintainers.', 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=640&q=85', 'posts/open-source-grants.mdx', 10, false, 0, true, '2026-07-01T00:00:00Z'),
  ('NEXT-GEN CLI 5.0', 'DEVELOPER TOOLS', 'Technology', 'next-gen-cli-5-0', 'Instant local tunnel previews, real-time flamegraphs, one-command rollbacks.', 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=640&q=85', 'posts/next-gen-cli-5-0.mdx', 11, false, 0, true, '2026-07-22T00:00:00Z'),
  ('DESIGN SYSTEM TOKENS', 'INTERFACE KIT', 'Design & Craft', 'design-system-tokens', 'Unified contrast scales, kinetic motion curves, accessible keyboard primitives.', 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=640&q=85', 'posts/design-system-tokens.mdx', 12, false, 0, true, '2026-08-09T00:00:00Z')
on conflict do nothing;

-- ------------------------------------------------------------
-- AD SLOTS
-- ------------------------------------------------------------
insert into public.ad_slots (slot_key, title, image_url, target_url, html_content, is_active) values
  ('product-detail-sidebar', 'Featured Partner', null, 'https://example.com', '<div class="font-mono-editorial text-[10px] uppercase tracking-wider text-[#8a6314] mb-2">Ad · Reserved</div><div class="w-12 h-12 rounded-full bg-[#8a6314]/15 border border-[#8a6314]/30 text-[#8a6314] flex items-center justify-center font-serif-editorial font-bold text-lg mx-auto mb-2">✦</div><h4 class="font-serif-editorial text-xl font-bold text-[#181512] mb-1">Partner Hardware Suite</h4><p class="text-xs text-[#1c1915]/60">Dedicated sponsor placement for security and infrastructure partners.</p>', true),
  ('blog-sidebar', 'Editorial Sponsor', null, 'https://example.com', '<div class="font-mono-editorial text-[8px] uppercase tracking-wider text-[#5e574c] mb-2">Ad · Reserved</div><div class="w-10 h-10 rounded-full bg-[#153328]/10 text-[#153328] flex items-center justify-center font-serif-editorial font-bold text-lg mx-auto mb-3">✦</div><h4 class="font-serif-editorial text-lg font-bold text-[#161512] mb-2">Reserved Sponsor Slot</h4><p class="text-[11px] text-[#696257]">Vertical placement reserved for sponsor banners or partner promotions.</p>', true)
on conflict (slot_key) do nothing;

-- ------------------------------------------------------------
-- NOTIFICATIONS (sample data for testing real-time toasts)
-- ------------------------------------------------------------
insert into public.notifications (type, title, message, target_url, image_url, priority, expires_at) values
  ('success', 'Order Confirmed', 'Your order #PRM-8492 has been confirmed and is being processed.', 'products.html?id=runtime', null, 5, now() + interval '7 days'),
  ('restock', 'Runtime Back in Stock', 'The Runtime edge compute engine is now available again.', 'products.html?id=runtime', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=200&q=80', 4, now() + interval '7 days'),
  ('blog_post', 'New Blog: SPECTRUM 4.2 Release', 'Zero-config edge streaming and sub-millisecond state sync are now live.', 'blogs.html?slug=spectrum-4-2-release', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=200&q=80', 3, now() + interval '7 days'),
  ('info', 'System Maintenance', 'Scheduled maintenance on Jan 20, 2026 02:00-04:00 UTC. Brief interruptions possible.', null, null, 2, now() + interval '3 days'),
  ('warning', 'Storage Quota', 'Your edge storage is at 85% capacity. Consider upgrading.', null, null, 1, now() + interval '14 days')
on conflict do nothing;

-- =============================================================================
-- End of seed data.
-- =============================================================================
