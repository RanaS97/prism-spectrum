/**
 * =============================================================================
 * SUPABASE CLIENT — Shared Singleton (framework-agnostic, vanilla JS)
 * =============================================================================
 * Initializes one Supabase client for the whole app. All pages import from here.
 * Reads SUPABASE_URL and SUPABASE_ANON_KEY from environment variables set on
 * Cloudflare Pages (or from window.* globals for local dev / inline config).
 *
 * The Supabase JS library is SELF-HOSTED (js/vendor/supabase.min.js, the
 * official v2 UMD build), loaded as a classic script in <head> on every page
 * before any module executes — so window.supabase is available here. It used
 * to be imported from cdn.jsdelivr.net at module-load time; when jsdelivr
 * hung, the whole module graph stalled and no page could load its data.
 * If the local build is missing for any reason, getSupabaseClient() returns
 * null and every helper falls back gracefully (empty data / honest empty
 * states) instead of throwing.
 *
 * Tables used by this app:
 *   - products        (home marquee + catalog grid + detail modal)
 *   - categories      (catalog filter bubbles)
 *   - blog_posts      (home helix + archive grid + reader metadata)
 *   - ad_slots        (sidebar / inline ad placements)
 * =============================================================================
 */

import { fetchWithTimeout } from './utils.js';

// Resolve createClient from the self-hosted UMD global (loaded in <head>).
function _getCreateClient() {
  if (
    typeof window !== 'undefined' &&
    window.supabase &&
    typeof window.supabase.createClient === 'function'
  ) {
    return window.supabase.createClient;
  }
  return null;
}

// ---- Resolve configuration ---------------------------------------------------
function _getEnv(name) {
  // 1) Cloudflare Pages / build-time env (injected at runtime via runtime env)
  if (typeof process !== 'undefined' && process.env && process.env[name]) {
    return process.env[name];
  }
  // 2) Window globals (set inline or by a loader script)
  if (typeof window !== 'undefined' && window[name]) {
    return window[name];
  }
  // 3) Meta tag fallback. The HTML uses lowercase hyphenated names
  // (<meta name="supabase-url">), so try both the exact name and its
  // kebab-case form — previously only the exact (uppercase) name was
  // checked and the meta fallback never matched.
  if (typeof document !== 'undefined') {
    const kebab = name.toLowerCase().replace(/_/g, '-');
    for (const metaName of [name, kebab]) {
      const el = document.querySelector(`meta[name="${metaName}"]`);
      if (el && el.getAttribute('content')) {
        return el.getAttribute('content');
      }
    }
  }
  return '';
}

const SUPABASE_URL = _getEnv('SUPABASE_URL') || _getEnv('VITE_SUPABASE_URL') || '';
const SUPABASE_ANON_KEY = _getEnv('SUPABASE_ANON_KEY') || _getEnv('VITE_SUPABASE_ANON_KEY') || '';

const TABLES = {
  products: 'products',
  categories: 'categories',
  blogPosts: 'blog_posts',
  blogCategories: 'blog_categories',
  adSlots: 'ad_slots',
};

// ---- Create client (lazy, so module import never throws without keys) -------
let _client = null;

export function getSupabaseClient() {
  if (_client) return _client;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return null;
  }
  const createClient = _getCreateClient();
  if (!createClient) {
    console.warn(
      '[supabase] local client build (js/vendor/supabase.min.js) not loaded; using fallback data'
    );
    return null;
  }
  _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Every REST call through this client aborts after 8s instead of
    // hanging the page forever when the API is slow or unreachable.
    global: {
      fetch: (url, options = {}) => fetchWithTimeout(url, options, 8000),
    },
  });
  return _client;
}

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export { SUPABASE_URL, SUPABASE_ANON_KEY, TABLES };

export default {
  getSupabaseClient,
  isSupabaseConfigured,
  TABLES,
};
