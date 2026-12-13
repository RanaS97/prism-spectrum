/**
 * =============================================================================
 * API HELPERS — Edge-cached data, with direct Supabase fallback
 * =============================================================================
 * Normal path: same-origin /api/data (a Cloudflare Pages Function with a
 * 60-second fresh edge cache, stale-while-revalidate and stale-if-error).
 * A traffic spike therefore does not send every visitor to Supabase.
 *
 * Fallbacks, in order:
 *   1. direct read-only Supabase query (local dev, an old deploy without
 *      Functions, or an exhausted Functions quota);
 *   2. the last REAL successful response in this browser, for at most
 *      seven days, only when both network paths fail.
 *
 * There is no invented fallback data. A successful fresh response always
 * wins and replaces the browser copy, including a successful empty array.
 * Realtime remains a direct Supabase subscription, unchanged.
 * =============================================================================
 */

import {
  getSupabaseClient,
  isSupabaseConfigured,
  TABLES,
} from './supabase-client.js';
import { fetchWithTimeout } from './utils.js';

// home.js/blogs.js have always imported these from this module.
export { getSupabaseClient, isSupabaseConfigured, TABLES };

const COLUMNS = {
  products: 'id,title,code,seo_title,seo_description,category,description,short_desc,image_url,gallery_images,price,buy_url,reel_url,specs,pros,cons,row_group,sort_order,is_active',
  featuredProducts: 'id,title,code,category,image_url,row_group,sort_order',
  categories: 'id,name,slug,emoji,gradient_from,gradient_to,product_count,sort_order,is_active',
  blogPosts: 'id,title,subtitle,category,slug,author,trending_rank,seo_title,seo_description,excerpt,cover_image_url,github_content_path,github_repo,sort_order,is_trending,is_published,published_at',
  blogCategories: 'id,name,slug,emoji,sort_order,is_active',
  adSlots: 'id,slot_key,title,image_url,target_url,html_content,is_active,start_at,end_at',
  notifications: 'id,type,title,message,target_url,image_url,is_read,is_dismissed,priority,expires_at,created_at',
};

const LAST_GOOD_PREFIX = 'htf:last-good:v1:';
const LAST_GOOD_MAX_AGE = 7 * 24 * 60 * 60_000;
const LAST_GOOD_MAX_ENTRY = 2_000_000; // characters, per resource
const LAST_GOOD_MAX_TOTAL = 4_000_000; // characters, all resources
const UPSTREAM_PAGE = 1000;
const inFlight = new Map();

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readLastGood(key) {
  const store = storage();
  if (!store) return undefined;
  try {
    const raw = store.getItem(LAST_GOOD_PREFIX + key);
    if (!raw) return undefined;
    const saved = JSON.parse(raw);
    if (!saved || !Number.isFinite(saved.storedAt) || !('data' in saved)) return undefined;
    if (Date.now() - saved.storedAt > LAST_GOOD_MAX_AGE) {
      store.removeItem(LAST_GOOD_PREFIX + key);
      return undefined;
    }
    return saved.data;
  } catch {
    return undefined;
  }
}

function saveLastGood(key, data) {
  const store = storage();
  if (!store) return;
  try {
    const raw = JSON.stringify({ storedAt: Date.now(), data });
    if (raw.length > LAST_GOOD_MAX_ENTRY) return;

    // Keep the whole last-good set bounded; evict oldest entries first.
    const entries = [];
    let total = raw.length;
    for (let i = 0; i < store.length; i += 1) {
      const name = store.key(i);
      if (!name || !name.startsWith(LAST_GOOD_PREFIX) || name === LAST_GOOD_PREFIX + key) continue;
      const value = store.getItem(name) || '';
      let storedAt = 0;
      try { storedAt = Number(JSON.parse(value).storedAt) || 0; } catch { /* evict first */ }
      entries.push({ name, size: value.length, storedAt });
      total += value.length;
    }
    entries.sort((a, b) => a.storedAt - b.storedAt);
    for (const entry of entries) {
      if (total <= LAST_GOOD_MAX_TOTAL) break;
      store.removeItem(entry.name);
      total -= entry.size;
    }
    store.setItem(LAST_GOOD_PREFIX + key, raw);
  } catch {
    // Private mode / quota: the live response is unaffected.
  }
}

async function fetchEdge(params) {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) {
    throw new Error('Same-origin data API is unavailable here');
  }
  const response = await fetchWithTimeout(`/api/data?${params}`, {
    headers: { Accept: 'application/json' },
  }, 6000);
  if (!response.ok) throw new Error(`Data API returned ${response.status}`);
  const body = await response.json();
  if (!body || !('data' in body)) throw new Error('Data API returned an invalid response');
  return body.data;
}

/**
 * One logical read: dedupe concurrent identical calls in this page, try the
 * edge, then direct Supabase, then (only on failure) last-good real data.
 */
function loadData(params, direct, emptyData) {
  const key = String(params);
  if (inFlight.has(key)) return inFlight.get(key);

  const work = (async () => {
    let failure = null;
    try {
      const data = await fetchEdge(params);
      saveLastGood(key, data);
      return { data, error: null, source: 'edge-cache' };
    } catch (err) {
      failure = err;
    }

    try {
      const result = await direct();
      if (result && !result.error) {
        const data = result.data ?? emptyData;
        saveLastGood(key, data);
        return { data, error: null, source: 'supabase' };
      }
      if (result?.error) failure = result.error;
    } catch (err) {
      failure = err;
    }

    const lastGood = readLastGood(key);
    if (lastGood !== undefined) {
      return { data: lastGood, error: null, source: 'cache' };
    }
    if (failure) console.warn('[api] data load failed:', failure);
    return { data: emptyData, error: failure, source: 'fallback' };
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, work);
  return work;
}

function paramsFor(resource, entries = {}) {
  const params = new URLSearchParams({ resource });
  for (const [key, value] of Object.entries(entries)) {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  }
  return params;
}

const bool = (value) => (value ? '1' : '0');

/** Direct complete-list fallback in 1,000-row pages, never silent truncation. */
async function directList(makeQuery, wanted = null) {
  const rows = [];
  const target = wanted || 50_000;
  for (let offset = 0; offset < target; offset += UPSTREAM_PAGE) {
    const end = Math.min(offset + UPSTREAM_PAGE, target) - 1;
    const { data, error } = await makeQuery().range(offset, end);
    if (error) return { data: [], error };
    rows.push(...(data || []));
    if (!data || data.length < end - offset + 1) break;
    if (!wanted && rows.length >= 50_000) {
      return { data: [], error: new Error('Complete data set is too large; pagination is required') };
    }
  }
  return { data: rows, error: null };
}

function noClient(emptyData) {
  return async () => ({ data: emptyData, error: new Error('Supabase is not configured') });
}

/* ------------------------------------------------------------------ */
/*  Products                                                          */
/* ------------------------------------------------------------------ */

/**
 * Fetch products. Optionally filter by category and/or active flag.
 * Without a limit this is the complete catalog, edge-cached and assembled
 * upstream in pages; search/filtering in the UI therefore stays complete.
 */
export async function fetchProducts(opts = {}) {
  const { category, activeOnly = true, limit } = opts;
  const order = ['sort_order', 'created_at', 'title'].includes(opts.order)
    ? opts.order
    : 'sort_order';
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50_000) : null;
  const params = paramsFor('products', {
    category,
    active: bool(activeOnly),
    order,
    limit: safeLimit,
  });

  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    return directList(() => {
      let q = sb.from(TABLES.products).select(COLUMNS.products)
        .order(order, { ascending: true })
        .order('id', { ascending: true });
      if (activeOnly) q = q.eq('is_active', true);
      if (category) q = q.eq('category', category);
      return q;
    }, safeLimit);
  }, []);
}

/** Fetch a single product by ID. */
export async function getProductById(id) {
  const params = paramsFor('product', { id: String(id || '').toLowerCase() });
  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient(null)();
    const { data, error } = await sb.from(TABLES.products)
      .select(COLUMNS.products).eq('id', id).maybeSingle();
    return { data: data || null, error };
  }, null);
}

/**
 * Product detail plus only the rows its gallery/related UI can show.
 * Returns { data: { product, products }, error, source }.
 */
export async function fetchProductDetail(code) {
  const cleanCode = String(code || '').trim();
  const params = paramsFor('product-detail', { code: cleanCode.toLowerCase() });
  return loadData(params, async () => {
    // Direct fallback keeps the old exact behaviour: complete catalog,
    // case-insensitive code first, then id.
    const sb = getSupabaseClient();
    if (!sb) return noClient({ product: null, products: [] })();
    const result = await directList(() => sb.from(TABLES.products)
      .select(COLUMNS.products)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }));
    if (result.error) return result;
    const product = result.data.find((p) => p.code && p.code.toLowerCase() === cleanCode.toLowerCase())
      || result.data.find((p) => String(p.id) === cleanCode)
      || null;
    return { data: { product, products: product ? result.data : [] }, error: null };
  }, { product: null, products: [] });
}

/** Featured products: exactly the 16 cards the home marquee can render. */
export async function fetchFeaturedProducts() {
  return loadData(paramsFor('featured-products'), async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    return directList(() => sb.from(TABLES.products)
      .select(COLUMNS.featuredProducts)
      .eq('is_active', true)
      .in('row_group', [1, 2])
      .order('row_group', { ascending: true })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }), 16);
  }, []);
}

/* ------------------------------------------------------------------ */
/*  Categories                                                        */
/* ------------------------------------------------------------------ */

export async function fetchCategories() {
  return loadData(paramsFor('categories'), async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    return directList(() => sb.from(TABLES.categories)
      .select(COLUMNS.categories)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }));
  }, []);
}

/* ------------------------------------------------------------------ */
/*  Blog Posts                                                        */
/* ------------------------------------------------------------------ */

/**
 * Published blog metadata. The archive stays complete; trending is bounded
 * to 24 because the home helix is a small showcase (the rule book uses 9).
 */
export async function fetchBlogPosts(opts = {}) {
  const { publishedOnly = true, trendingOnly, category } = opts;
  const order = ['sort_order', 'published_at', 'title'].includes(opts.order)
    ? opts.order
    : 'sort_order';
  const params = paramsFor('blog-posts', {
    published: bool(publishedOnly),
    trending: bool(trendingOnly),
    category,
    order,
  });

  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    return directList(() => {
      let q = sb.from(TABLES.blogPosts).select(COLUMNS.blogPosts);
      q = trendingOnly
        ? q.order('trending_rank', { ascending: false })
          .order('published_at', { ascending: false })
        : q.order(order, { ascending: true });
      q = q.order('id', { ascending: true });
      if (publishedOnly) q = q.eq('is_published', true);
      if (trendingOnly) q = q.eq('is_trending', true);
      if (category) q = q.eq('category', category);
      return q;
    }, trendingOnly ? 24 : null);
  }, []);
}

export async function fetchBlogCategories() {
  return loadData(paramsFor('blog-categories'), async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    return directList(() => sb.from(TABLES.blogCategories)
      .select(COLUMNS.blogCategories)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }));
  }, []);
}

/** Fetch a single published blog post by slug. */
export async function getBlogPostBySlug(slug) {
  const params = paramsFor('blog-post', { slug: String(slug || '') });
  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient(null)();
    const { data, error } = await sb.from(TABLES.blogPosts)
      .select(COLUMNS.blogPosts)
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    return { data: data || null, error };
  }, null);
}

/* ------------------------------------------------------------------ */
/*  Ad Slots                                                          */
/* ------------------------------------------------------------------ */

export async function fetchAdSlots(slotKey, opts = {}) {
  const { activeOnly = true } = opts;
  const params = paramsFor('ad-slots', { slot: slotKey, active: bool(activeOnly) });
  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    let q = sb.from(TABLES.adSlots).select(COLUMNS.adSlots).eq('slot_key', slotKey);
    if (activeOnly) {
      const now = new Date().toISOString();
      q = q.eq('is_active', true)
        .or(`start_at.is.null,start_at.lte.${now}`)
        .or(`end_at.is.null,end_at.gte.${now}`);
    }
    const { data, error } = await q.limit(1);
    return { data: data || [], error };
  }, []);
}

/* ------------------------------------------------------------------ */
/*  Notifications                                                     */
/* ------------------------------------------------------------------ */

export async function fetchNotifications(opts = {}) {
  const { unreadOnly = false, excludeDismissed = true } = opts;
  const limit = Number.isInteger(opts.limit) ? Math.min(Math.max(opts.limit, 1), 50) : 10;
  const params = paramsFor('notifications', {
    limit,
    unread: bool(unreadOnly),
    excludeDismissed: bool(excludeDismissed),
  });

  return loadData(params, async () => {
    const sb = getSupabaseClient();
    if (!sb) return noClient([])();
    let q = sb.from('notifications').select(COLUMNS.notifications)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .limit(limit);
    if (unreadOnly) q = q.eq('is_read', false);
    if (excludeDismissed) q = q.eq('is_dismissed', false);
    const now = new Date().toISOString();
    q = q.or(`expires_at.is.null,expires_at.gte.${now}`);
    const { data, error } = await q;
    return { data: data || [], error };
  }, []);
}

/*
 * NOTE — there is intentionally no mark-as-read / dismiss writer here.
 * The public anon key is SELECT-only under RLS, so an anonymous UPDATE of
 * notifications is rejected by design. Read/dismiss state is kept local in
 * notifications-ui.js. If an admin/authenticated path is added later, the
 * writers belong behind that auth, not the anon key.
 */

/**
 * Subscribe to real-time notifications (direct Supabase, unchanged).
 * @param {Function} onNotification - callback(payload) with { eventType, new, old }
 * @returns {Function} unsubscribe function
 */
export function subscribeToNotifications(onNotification) {
  const sb = getSupabaseClient();
  if (!sb) {
    console.log('[notifications] Supabase not configured, skipping realtime');
    return () => {};
  }

  const channel = sb
    .channel('notifications-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications' },
      (payload) => {
        console.log('[notifications] Real-time update:', payload.eventType, payload.new?.title || payload.old?.title);
        onNotification(payload);
      }
    )
    .subscribe();

  console.log('[notifications] Real-time subscription active');

  return () => {
    sb.removeChannel(channel);
    console.log('[notifications] Real-time subscription removed');
  };
}
