/**
 * =============================================================================
 * UTILS — Shared helpers (formatting, slugify, image fallbacks, DOM)
 * =============================================================================

/** Read an env var safely (supports window.*, process.env, meta tags). */
export function env(name) {
  if (typeof process !== 'undefined' && process.env && process.env[name]) {
    return process.env[name];
  }
  if (typeof window !== 'undefined' && window[name]) {
    return window[name];
  }
  if (typeof document !== 'undefined') {
    // HTML meta tags use lowercase hyphenated names (<meta name="supabase-url">).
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

/** Format a price in USD. */
export function formatPrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(n);
}

/** Slugify a string for URLs/IDs. */
export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Format a date string for display (uppercase, like the designs). */
export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return String(value).toUpperCase();
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).toUpperCase();
}

/** Escape HTML to prevent XSS when injecting dynamic text. */
export function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/** Choose a public image URL with fallback. */
export function resolveImageUrl(url, fallback) {
  if (url && String(url).trim()) return url;
  return fallback || 'https://placehold.co/600x600/0b120e/d4af37?text=IMAGE';
}

/** Debounce a function. */
export function debounce(fn, wait) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/** Simple deep merge for fallback data. */
export function mergeDeep(target, source) {
  const out = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key])
    ) {
      out[key] = mergeDeep(out[key] || {}, source[key]);
    } else {
      out[key] = source[key];
    }
  }
  return out;
}
