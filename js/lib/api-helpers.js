/**
 * =============================================================================
 * API HELPERS — Typed Supabase query wrappers
 * =============================================================================
 * Read-only helpers. All tables have public SELECT RLS policies, so the anon
 * key can read without auth. Returns { data, error } shaped results.
 * Every helper falls back gracefully (empty array / null) when Supabase is
 * not configured or the query fails, so pages never crash.
 * =============================================================================

import {
  getSupabaseClient,
  isSupabaseConfigured,
  TABLES,
} from './supabase-client.js';

/* ------------------------------------------------------------------ */
/*  Products                                                          */
/* ------------------------------------------------------------------ */

/**
 * Fetch products. Optionally filter by category and/or active flag.
 * @param {Object} opts
 * @param {string} [opts.category]        exact category match
 * @param {boolean} [opts.activeOnly=true]
 * @param {string} [opts.order='sort_order']
 * @param {number} [opts.limit]
 */
export async function fetchProducts(opts = {}) {
  const {
    category,
    activeOnly = true,
    order = 'sort_order',
    limit,
  } = opts;

  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    let q = sb
      .from(TABLES.products)
      .select('*')
      .order(order, { ascending: true });

    if (activeOnly) {
      q = q.eq('is_active', true);
    }
    if (category) {
      q = q.eq('category', category);
    }
    if (limit) {
      q = q.limit(limit);
    }

    const { data, error } = await q;
    return {
      data: data || [],
      error,
      source: 'supabase',
    };
  } catch (err) {
    console.warn('[api] fetchProducts failed, using fallback:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/**
 * Fetch a single product by ID (for the detail page/modal).
 * @param {string|number} id
 */
export async function getProductById(id) {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: null, error: null, source: 'fallback' };
  }

  try {
    const { data, error } = await sb
      .from(TABLES.products)
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return { data, error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] getProductById failed:', err);
    return { data: null, error: err, source: 'fallback' };
  }
}

/**
 * Fetch featured products (for the home dual-row marquee).
 * Filters by row_group in (1, 2) and active.
 */
export async function fetchFeaturedProducts() {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    const { data, error } = await sb
      .from(TABLES.products)
      .select('*')
      .eq('is_active', true)
      .in('row_group', [1, 2])
      .order('sort_order', { ascending: true });
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchFeaturedProducts failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/* ------------------------------------------------------------------ */
/*  Categories                                                        */
/* ------------------------------------------------------------------ */

/**
 * Fetch active categories (for catalog filter bubbles).
 */
export async function fetchCategories() {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    const { data, error } = await sb
      .from(TABLES.categories)
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchCategories failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/* ------------------------------------------------------------------ */
/*  Blog Posts                                                        */
/* ------------------------------------------------------------------ */

/**
 * Fetch published blog posts (metadata only — no body; body comes from GitHub).
 * @param {Object} opts
 * @param {boolean} [opts.publishedOnly=true]
 * @param {boolean} [opts.trendingOnly]   if set, only trending posts, ordered by
 *   trending_rank (highest first) then newest first — this is what drives the
 *   home-page trending cards and the blogs hero. Change is_trending /
 *   trending_rank in Supabase and the site updates by itself.
 * @param {string} [opts.category]        exact category match (from blog_categories)
 * @param {string} [opts.order='sort_order']
 */
export async function fetchBlogPosts(opts = {}) {
  const {
    publishedOnly = true,
    trendingOnly,
    category,
    order = 'sort_order',
  } = opts;

  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    let q = sb.from(TABLES.blogPosts).select('*');

    if (trendingOnly) {
      // Trending first: highest trending_rank, then newest published.
      q = q.order('trending_rank', { ascending: false })
           .order('published_at', { ascending: false });
    } else {
      q = q.order(order, { ascending: true });
    }

    if (publishedOnly) {
      q = q.eq('is_published', true);
    }
    if (trendingOnly) {
      q = q.eq('is_trending', true);
    }
    if (category) {
      q = q.eq('category', category);
    }

    const { data, error } = await q;
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchBlogPosts failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/**
 * Fetch active blog categories (for the blog category filter pills).
 * These come from the `blog_categories` table — add/rename a category in
 * Supabase and the pills update by themselves.
 */
export async function fetchBlogCategories() {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    const { data, error } = await sb
      .from(TABLES.blogCategories)
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchBlogCategories failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/**
 * Fetch a single blog post by slug (for the article reader).
 */
export async function getBlogPostBySlug(slug) {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: null, error: null, source: 'fallback' };
  }

  try {
    const { data, error } = await sb
      .from(TABLES.blogPosts)
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    return { data, error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] getBlogPostBySlug failed:', err);
    return { data: null, error: err, source: 'fallback' };
  }
}

/* ------------------------------------------------------------------ */
/*  Ad Slots                                                          */
/* ------------------------------------------------------------------ */

/**
 * Fetch active ad slot(s) by slot_key (for sidebar / inline placements).
 * @param {string} slotKey  e.g. 'product-detail-sidebar', 'blog-sidebar'
 * @param {boolean} [opts.activeOnly=true]
 */
export async function fetchAdSlots(slotKey, opts = {}) {
  const { activeOnly = true } = opts;

  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    let q = sb.from(TABLES.adSlots).select('*').eq('slot_key', slotKey);

    if (activeOnly) {
      const now = new Date().toISOString();
      q = q.eq('is_active', true)
        .or(`start_at.is.null,start_at.lte.${now}`)
        .or(`end_at.is.null,end_at.gte.${now}`);
    }

    const { data, error } = await q;
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchAdSlots failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/* ------------------------------------------------------------------ */
/*  Notifications                                                     */
/* ------------------------------------------------------------------ */

/**
 * Fetch recent notifications (for toast display).
 * @param {Object} opts
 * @param {number} [opts.limit=10]
 * @param {boolean} [opts.unreadOnly=false]
 * @param {boolean} [opts.excludeDismissed=true]
 */
export async function fetchNotifications(opts = {}) {
  const {
    limit = 10,
    unreadOnly = false,
    excludeDismissed = true,
  } = opts;

  const sb = getSupabaseClient();
  if (!sb) {
    return { data: [], error: null, source: 'fallback' };
  }

  try {
    let q = sb
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      q = q.eq('is_read', false);
    }
    if (excludeDismissed) {
      q = q.eq('is_dismissed', false);
    }

    // Filter out expired notifications
    const now = new Date().toISOString();
    q = q.or(`expires_at.is.null,expires_at.gte.${now}`);

    const { data, error } = await q;
    return { data: data || [], error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] fetchNotifications failed:', err);
    return { data: [], error: err, source: 'fallback' };
  }
}

/**
 * Mark a notification as read.
 * @param {string} id
 */
export async function markNotificationRead(id) {
  const sb = getSupabaseClient();
  if (!sb) return { error: null, source: 'fallback' };

  try {
    const { error } = await sb
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);
    return { error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] markNotificationRead failed:', err);
    return { error: err, source: 'fallback' };
  }
}

/**
 * Mark a notification as dismissed.
 * @param {string} id
 */
export async function dismissNotification(id) {
  const sb = getSupabaseClient();
  if (!sb) return { error: null, source: 'fallback' };

  try {
    const { error } = await sb
      .from('notifications')
      .update({ is_dismissed: true })
      .eq('id', id);
    return { error, source: 'supabase' };
  } catch (err) {
    console.warn('[api] dismissNotification failed:', err);
    return { error: err, source: 'fallback' };
  }
}

/**
 * Subscribe to real-time notifications.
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
