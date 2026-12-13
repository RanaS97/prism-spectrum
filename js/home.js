/**
 * =============================================================================
 * HOME PAGE — Dynamic Data Wiring + Real-time Subscriptions (Honest Tech Finds)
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
  fetchCategories,
  getSupabaseClient,
  isSupabaseConfigured,
  TABLES,
} from './lib/api-helpers.js';
import { resolveImageUrl } from './lib/utils.js';

/* Category name → [gradient_from, gradient_to] from the DB, used for the
 * marquee card palettes. Previously the code looked for gradients inside
 * product specs (which never contain them), so every card fell back to gold.
 */
let CATEGORY_PALETTES = {};

function paletteForCategory(category) {
  if (category && CATEGORY_PALETTES[category]) return CATEGORY_PALETTES[category];
  return ['#d4af37', '#06120e'];
}

/* ------------------------------------------------------------------ */
/*  Map Supabase product row → marquee card item shape                */
/* ------------------------------------------------------------------ */
function productToMarqueeItem(row, idx) {
  return {
    word: row.title,
    // Category shown above the product name on the card — from the DB.
    category: row.category || '',
    image: resolveImageUrl(row.image_url, `https://placehold.co/440x300/0b120e/d4af37?text=${encodeURIComponent(row.title)}`),
    palette: paletteForCategory(row.category),
    id: row.id, // Keep original ID for navigation
    code: row.code || '',
    rowGroup: Number(row.row_group ?? 1),
    sortOrder: Number(row.sort_order ?? idx),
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
  if (!products) return;

  const eventType = payload.eventType; // INSERT, UPDATE, DELETE

  if (eventType === 'INSERT' && payload.new) {
    products.unshift(productToMarqueeItem(payload.new, 0));
  } else if (eventType === 'UPDATE' && payload.new) {
    const idx = products.findIndex(p => p.id === payload.new.id);
    if (idx >= 0) products[idx] = productToMarqueeItem(payload.new, idx);
  } else if (eventType === 'DELETE' && payload.old) {
    const idx = products.findIndex(p => p.id === payload.old.id);
    if (idx >= 0) products.splice(idx, 1);
  }

  // Keep row-group order: row_group 1 first (top marquee row), then 2.
  products.sort((a, b) =>
    (a.rowGroup - b.rowGroup) || (a.sortOrder - b.sortOrder));

  // Trigger re-render of product marquee if function exists
  if (typeof window.__REBUILD_PRODUCT_MARQUEE__ === 'function') {
    window.__REBUILD_PRODUCT_MARQUEE__(products);
  }
  if (typeof window.__SET_MARQUEE_EMPTY__ === 'function') {
    window.__SET_MARQUEE_EMPTY__(products.length === 0);
  }
}

function applyBlogUpdate(payload) {
  const blogs = window.__HOME_BLOGS_REF;
  if (!blogs) return;

  const eventType = payload.eventType;

  if (eventType === 'INSERT' && payload.new) {
    blogs.unshift(blogToHelixItem(payload.new, 0));
  } else if (eventType === 'UPDATE' && payload.new) {
    const idx = blogs.findIndex(b => b.id === payload.new.id);
    if (idx >= 0) blogs[idx] = blogToHelixItem(payload.new, idx);
  } else if (eventType === 'DELETE' && payload.old) {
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

  const configured = isSupabaseConfigured();

  // Start all three reads together; results are still applied in the
  // original order (palettes before products, products before blogs).
  const categoriesPromise = fetchCategories();
  const productsPromise = fetchFeaturedProducts();
  const blogsPromise = fetchBlogPosts({ trendingOnly: true });

  // Category gradients for the marquee card palettes.
  try {
    const { data: cats } = await categoriesPromise;
    if (cats && cats.length) {
      for (const c of cats) {
        if (c.name && c.gradient_from) {
          CATEGORY_PALETTES[c.name] = [c.gradient_from, c.gradient_to || '#06120e'];
        }
      }
    }
  } catch (err) {
    console.warn('[home] categories fetch failed:', err);
  }

  try {
    const { data: products, error: productsError } = await productsPromise;
    if (productsError) {
      // A failed fetch is NOT the same as "zero products": keep the static
      // fallback visible instead of showing the honest empty state for an
      // error. (BUG B — previously any error looked like an empty catalog.)
      console.warn('[home] products fetch error, keeping static fallback:', productsError);
    } else if (products && products.length) {
      // Order row_group 1 first, then row_group 2: the inline marquee
      // builds row 1 from slice(0, 8) and row 2 from slice(8, 16).
      const items = products
        .map((p, i) => productToMarqueeItem(p, i))
        .sort((a, b) => (a.rowGroup - b.rowGroup) || (a.sortOrder - b.sortOrder));
      window.__HOME_PRODUCTs_DATA__ = items;
      window.__HOME_PRODUCTS_REF = items;
      // The inline script already rendered the static fallback during
      // parsing (modules run after parse), so re-render with live data now.
      if (typeof window.__REBUILD_PRODUCT_MARQUEE__ === 'function') {
        window.__REBUILD_PRODUCT_MARQUEE__(items);
      }
      if (typeof window.__SET_MARQUEE_EMPTY__ === 'function') {
        window.__SET_MARQUEE_EMPTY__(false);
      }
    } else if (configured) {
      // Supabase is configured but holds zero products: show the honest
      // empty state, never the old built-in fake catalog.
      window.__HOME_PRODUCTs_DATA__ = [];
      window.__HOME_PRODUCTS_REF = [];
      if (typeof window.__REBUILD_PRODUCT_MARQUEE__ === 'function') {
        window.__REBUILD_PRODUCT_MARQUEE__([]);
      }
      if (typeof window.__SET_MARQUEE_EMPTY__ === 'function') {
        window.__SET_MARQUEE_EMPTY__(true);
      }
    }
    // If Supabase is NOT configured, leave the static demo fallback alone.
  } catch (err) {
    console.warn('[home] products fetch failed, using static fallback:', err);
  }
  // The load handler reads this flag: data may have arrived BEFORE the
  // inline load handler defined the rebuild functions (BUG A). When the
  // flag is set, the load handler applies whatever is in
  // window.__HOME_PRODUCTs_DATA__ (an array — possibly empty) itself.
  window.__HOME_PRODUCTS_READY__ = true;

  try {
    // Home blogs helix shows TRENDING posts first (is_trending + trending_rank
    // from the DB, newest first). If nothing is flagged trending, fall back
    // to all published posts so the section never goes empty.
    let { data: blogs } = await blogsPromise;
    if (!blogs || !blogs.length) {
      ({ data: blogs } = await fetchBlogPosts());
    }
    if (blogs && blogs.length) {
      // One array object shared by both names: __HOME_BLOGS_DATA__ (read by
      // the inline script) and __HOME_BLOGS_REF__ (mutated by real-time
      // updates). Two separate .map() calls used to create two arrays that
      // could desync.
      const helixItems = blogs.map((b, i) => blogToHelixItem(b, i));
      window.__HOME_BLOGS_DATA__ = helixItems;
      window.__HOME_BLOGS_REF = helixItems;
      // Same parse-time race as the marquee: re-render with live data now.
      if (typeof window.__REBUILD_BLOGS_HELIX__ === 'function') {
        window.__REBUILD_BLOGS_HELIX__(window.__HOME_BLOGS_REF);
      }
    }
  } catch (err) {
    console.warn('[home] blogs fetch failed, using static fallback:', err);
  }
  window.__HOME_BLOGS_READY__ = true;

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