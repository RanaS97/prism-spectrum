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
 * If Supabase is not configured, hydrateFromSupabase falls back to the static
 * arrays and the page looks identical.
 * =============================================================================

import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  getSupabaseClient,
  TABLES,
} from './js/lib/supabase-client.js';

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
/*  Real-time Subscription for Live Inventory Updates                 */
/* ------------------------------------------------------------------ */
function subscribeToProductsRealtime() {
  const sb = getSupabaseClient();
  if (!sb) {
    console.log('[products] Supabase not configured, skipping realtime');
    return;
  }

  sb
    .channel('products-page-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLES.products },
      (payload) => {
        console.log('[products] Real-time product update:', payload.eventType, payload.new?.name || payload.old?.name);
        // The inline script's hydrateFromSupabase or AetherCatalogDB will handle the actual update
        // We just need to trigger a re-fetch or signal the change
        if (typeof window.AetherCatalogDB !== 'undefined') {
          // Trigger a re-hydrate to get fresh data
          window.AetherCatalogDB.connectSupabase(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        }
      }
    )
    .subscribe();

  console.log('[products] Real-time subscription active');
}

// Start real-time after a short delay to let inline script initialize
setTimeout(subscribeToProductsRealtime, 1000);

/* ------------------------------------------------------------------ */
/*  Public helpers for the inline script                              */
/* ------------------------------------------------------------------ */

/** Select a category bubble and re-render the product grid. */
window.__CATALOG_SELECT_CATEGORY__ = (catId, shouldScroll) => {
  document.querySelectorAll('.category-bubble').forEach((el) => {
    el.classList.toggle('active', el.dataset.category === catId);
  });
  const centerTitle = document.getElementById('centerCategoryTitle');
  if (centerTitle) {
    centerTitle.textContent = catId === 'All' ? 'All Products' : catId;
  }
  if (typeof window.particleMaterial !== 'undefined' && window.particleMaterial) {
    window.particleMaterial.uniforms.uAmplitude.value = 0.34;
    setTimeout(() => {
      if (window.particleMaterial) window.particleMaterial.uniforms.uAmplitude.value = 0.24;
    }, 380);
  }
  if (typeof window.updateUIAndRenderProducts === 'function') {
    window.updateUIAndRenderProducts();
  }
  if (shouldScroll) {
    const catalogEl = document.getElementById('catalogSection');
    if (catalogEl) catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

/** Open the product detail page for a given product id. */
window.__CATALOG_OPEN_PRODUCT__ = (productId) => {
  const ref = window.__CAT_PRODUCTS_REF;
  const found = ref ? ref.find(p => String(p.id) === String(productId)) : null;
  // Also check the inline PRODUCTS array
  if (!found && typeof window.PRODUCTS !== 'undefined') {
    const found2 = window.PRODUCTS.find(p => String(p.id) === String(productId));
    if (found2 && typeof window.openProductPage === 'function') {
      window.openProductPage(found2);
    }
    return;
  }
  if (found && typeof window.openProductPage === 'function') {
    window.openProductPage(found);
  }
};

window.dispatchEvent(new CustomEvent('prism:catalog-ready'));
