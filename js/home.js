/**
 * =============================================================================
 * HOME PAGE — Dynamic Data Wiring + Real-time Subscriptions (Prism Spectrum)
 * =============================================================================
 * Fetches products and blog posts from Supabase and exposes them on
 * `window.__HOME_PRODUCTs_DATA__` and `window.__HOME_BLOGS_DATA__` BEFORE the
 * inline load-handler runs (modules are deferred but execute before window.load).
 * The inline script reads these via `window.__X__ || [static fallback]`.
 *
 * If Supabase is not configured or the fetch is still pending at render time,
 * the static fallback arrays are used so the page looks identical.
 *
 * Real-time: Subscribes to Supabase Realtime for live product/blog updates.
 * =============================================================================
 */

import {
  fetchFeaturedProducts,
  fetchBlogPosts,
  getSupabaseClient,
  TABLES,
} from './lib/api-helpers.js';
import { resolveImageUrl } from './lib/utils.js';

/* ------------------------------------------------------------------ */
/*  Map Supabase product row → marquee card item shape                */
/* ------------------------------------------------------------------ */
function productToMarqueeItem(row, idx) {
  return {
    word: row.title,
    // Category shown above the product name on the card — from the DB.
    category: row.category || '',
    image: resolveImageUrl(row.image_url, `https://placehold.co/440x300/0b120e/d4af37?text=${encodeURIComponent(row.title)}`),
    palette: row.specs && row.specs.gradient_from
      ? [row.specs.gradient_from, row.specs.gradient_to || '#06120e']
      : ['#d4af37', '#06120e'],
    id: row.id, // Keep original ID for navigation
  };
}

/* ------------------------------------------------------------------ */
/*  Map Supabase blog row → helix card item shape                     */
/* ------------------------------------------------------------------ */
function blogToHelixItem(row, idx) {
  return {
    title: row.title,
    subtitle: row.subtitle,
    image: resolveImageUrl(row.cover_image_url, `https://placehold.co/640x640/0b120e/d4af37?text=${encodeURIComponent(row.title)}`),
    palette: ['#d4af37', '#153328', '#07130f'],
    desc: row.description || row.excerpt || `Editorial dispatch: ${row.title}.`,
    id: row.id,
    slug: row.slug,
  };
}

/* ------------------------------------------------------------------ */
/*  Real-time subscription handlers                                   */
/* ------------------------------------------------------------------ */
function applyProductUpdate(payload) {
  const products = window.__HOME_PRODUCTS_REF;
  if (!products || !products.length) return;

  const newItem = productToMarqueeItem(payload.new, 0);
  const eventType = payload.eventType; // INSERT, UPDATE, DELETE

  if (eventType === 'INSERT') {
    products.unshift(newItem);
  } else if (eventType === 'UPDATE') {
    const idx = products.findIndex(p => p.id === payload.new.id);
    if (idx >= 0) products[idx] = newItem;
  } else if (eventType === 'DELETE') {
    const idx = products.findIndex(p => p.id === payload.old.id);
    if (idx >= 0) products.splice(idx, 1);
  }

  // Trigger re-render of product marquee if function exists
  if (typeof window.__REBUILD_PRODUCT_MARQUEE__ === 'function') {
    window.__REBUILD_PRODUCT_MARQUEE__(products);
  }
}

function applyBlogUpdate(payload) {
  const blogs = window.__HOME_BLOGS_REF;
  if (!blogs || !blogs.length) return;

  const newItem = blogToHelixItem(payload.new, 0);
  const eventType = payload.eventType;

  if (eventType === 'INSERT') {
    blogs.unshift(newItem);
  } else if (eventType === 'UPDATE') {
    const idx = blogs.findIndex(b => b.id === payload.new.id);
    if (idx >= 0) blogs[idx] = newItem;
  } else if (eventType === 'DELETE') {
    const idx = blogs.findIndex(b => b.id === payload.old.id);
    if (idx >= 0) blogs.splice(idx, 1);
  }

  // Trigger re-render of blogs helix if function exists
  if (typeof window.__REBUILD_BLOGS_HELIX__ === 'function') {
    window.__REBUILD_BLOGS_HELIX__(blogs);
  }
}

function subscribeToRealtime() {
  const sb = getSupabaseClient();
  if (!sb) {
    console.log('[home] Supabase not configured, skipping realtime subscriptions');
    return;
  }

  // Subscribe to products table changes
  sb
    .channel('home-products-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLES.products },
      applyProductUpdate
    )
    .subscribe();

  // Subscribe to blog_posts table changes
  sb
    .channel('home-blogs-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLES.blogPosts },
      applyBlogUpdate
    )
    .subscribe();

  console.log('[home] Real-time subscriptions active');
}

/* ------------------------------------------------------------------ */
/*  Top-level execution (module, deferred — runs before window.load)  */
/* ------------------------------------------------------------------ */
(async function init() {
  // Do NOT pre-seed with empty arrays — [] is truthy and would shadow
  // the static fallback in the inline script ([] || [static] === []).
  // Only set the variable once data is actually available.

  try {
    const { data: products } = await fetchFeaturedProducts();
    if (products && products.length) {
      window.__HOME_PRODUCTs_DATA__ = products.map((p, i) => productToMarqueeItem(p, i));
      window.__HOME_PRODUCTS_REF = products.map((p, i) => productToMarqueeItem(p, i));
    }
  } catch (err) {
    console.warn('[home] products fetch failed, using static fallback:', err);
  }

  try {
    // Home blogs helix shows TRENDING posts first (is_trending + trending_rank
    // from the DB, newest first). If nothing is flagged trending, fall back
    // to all published posts so the section never goes empty.
    let { data: blogs } = await fetchBlogPosts({ trendingOnly: true });
    if (!blogs || !blogs.length) {
      ({ data: blogs } = await fetchBlogPosts());
    }
    if (blogs && blogs.length) {
      window.__HOME_BLOGS_DATA__ = blogs.map((b, i) => blogToHelixItem(b, i));
      window.__HOME_BLOGS_REF = blogs.map((b, i) => blogToHelixItem(b, i));
    }
  } catch (err) {
    console.warn('[home] blogs fetch failed, using static fallback:', err);
  }

  // Signal that data fetch has completed (inline script may re-render if dynamic data exists)
  window.dispatchEvent(new CustomEvent('prism:home-data-ready', {
    detail: {
      products: window.__HOME_PRODUCTs_DATA__ || [],
      blogs: window.__HOME_BLOGS_DATA__ || [],
    },
  }));

  // Start real-time subscriptions after initial load
  subscribeToRealtime();
})();