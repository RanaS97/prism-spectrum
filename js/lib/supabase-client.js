/**
 * =============================================================================
 * SUPABASE CLIENT — Shared Singleton (framework-agnostic, vanilla JS)
 * =============================================================================
 * Initializes one Supabase client for the whole app. All pages import from here.
 * Reads SUPABASE_URL and SUPABASE_ANON_KEY from environment variables set on
 * Cloudflare Pages (or from window.* globals for local dev / inline config).
 *
 * Tables used by this app:
 *   - products        (home marquee + catalog grid + detail modal)
 *   - categories      (catalog filter bubbles)
 *   - blog_posts      (home helix + archive grid + reader metadata)
 *   - ad_slots        (sidebar / inline ad placements)
 * =============================================================================
 */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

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
  _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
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
