/**
 * =============================================================================
 * PRODUCTS CATALOG — Dynamic Data Wiring
 * =============================================================================
 * Connects the existing inline Supabase integration (hydrateFromSupabase) to
 * the shared Supabase config. Sets window.SUPABASE_URL / window.SUPABASE_ANON_KEY
 * so hydrateFromSupabase() can fetch categories and products from Supabase.
 *
 * Also exposes category-selection and product-detail helpers for the inline
 * script's orbit bubbles and product cards.
 *
 * If Supabase is not configured, the catalog stays empty and the page
 * shows the honest "products coming soon" empty state — there is no
 * built-in demo catalog any more.
 * =============================================================================
 */

import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from './lib/supabase-client.js';

/* ------------------------------------------------------------------ */
/*  Wire Supabase credentials into the inline script's config         */
/* ------------------------------------------------------------------ */
(function connectSupabase() {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    window.SUPABASE_URL = SUPABASE_URL;
    window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
    const cfg = window.__PRODUCTS_SUPABASE_CONFIG;
    if (cfg) {
      cfg.url = SUPABASE_URL;
      cfg.anonKey = SUPABASE_ANON_KEY;
    }
  }
})();

/* ------------------------------------------------------------------ */
/*  Real-time Subscription — REMOVED (was a duplicate)                */
/* ------------------------------------------------------------------ */
/* The inline script in products.html already subscribes once
 * (channel 'products-catalog-realtime') and mutates PRODUCTS in place,
 * preserving the visitor's selected category/search. This module's
 * second subscription (channel 'products-page-realtime') called
 * AetherCatalogDB.connectSupabase() → full re-hydrate → selectCategory('All'),
 * which reset the visitor's filters on every live update. One
 * subscription is enough; the inline one owns it. */

/* ------------------------------------------------------------------ */
/*  Public helpers for the inline script                              */
/* ------------------------------------------------------------------ */

/** Select a category bubble and re-render the product grid. */
window.__CATALOG_SELECT_CATEGORY__ = (catId, shouldScroll) => {
  // Delegate to the inline script's own selectCategory() — it owns the
  // bubbles, the centre title, the 3D pulse and the re-render. (The old
  // body re-implemented it and read window.particleMaterial, which is a
  // top-level `let` in a classic script and therefore never a window
  // property — the pulse never fired.)
  if (typeof window.selectCategory === 'function') {
    window.selectCategory(catId, shouldScroll);
  }
};

/** Go to the product detail page (/product/?code=<code>) for a given product id.
 *  Query form is deliberate: /product/<code>/ does NOT work on this Cloudflare
 *  Pages project — Pages' built-in SPA fallback (no 404.html) serves the root
 *  index.html for every unmatched path, and a _redirects rewrite to
 *  /product/index.html cannot survive Pages' .html canonicalization, so the
 *  clean path can never reach product/index.html. /product/?code= resolves
 *  natively to the real product/ directory instead. See CODE-REVIEW-2026-12-07.md. */
window.__CATALOG_OPEN_PRODUCT__ = (productId) => {
  const ref = window.__CAT_PRODUCTS_REF;
  const found = ref ? ref.find(p => String(p.id) === String(productId)) : null;
  if (found && found.code) {
    window.location.href = '/product/?code=' + encodeURIComponent(found.code);
  }
};

window.dispatchEvent(new CustomEvent('prism:catalog-ready'));
