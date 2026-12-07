/**
 * =============================================================================
 * BLOGS PAGE — Dynamic Data Wiring
 * =============================================================================
 * Fetches blog posts from Supabase. The `BOOKS` array in the inline script is
 * built at parse time from `INITIAL_SEED_POSTS`, so we expose a mutable
 * reference (`window.__BLOGS_BOOKS_REF`) that the module fills after fetching,
 * then re-renders the bookshelf and archive grid.
 *
 * Long-form article bodies are fetched from GitHub MDX on demand when a post
 * is opened in the reader modal.
 *
 * If Supabase is not configured, the static seed posts are used unchanged.
 * =============================================================================

import {
  fetchBlogPosts,
  fetchBlogCategories,
  fetchAdSlots,
  getSupabaseClient,
  TABLES,
} from './lib/api-helpers.js';
import { fetchBlogContent } from './lib/github-fetcher.js';
import { renderMarkdown, markdownToText } from './lib/markdown.js';
import { formatDate, resolveImageUrl } from './lib/utils.js';

/* ------------------------------------------------------------------ */
/*  Default palettes (mirror of inline DEFAULT_BOOK_PALETTES)         */
/* ------------------------------------------------------------------ */
const DEFAULT_BOOK_PALETTES = [
  { spineWidth: 46, spineBg: '#9a958d', spineText: '#23211e', coverBg: '#23211e', coverText: '#f4f2ec', artType: 'bauhaus-grid' },
  { spineWidth: 64, spineBg: '#1e3996', spineText: '#dbe4ff', coverBg: '#1e3996', coverText: '#f4f7ff', artType: 'cobalt-waves' },
  { spineWidth: 42, spineBg: '#c9233b', spineText: '#ffe8ec', coverBg: '#c9233b', coverText: '#fff5f7', artType: 'crimson-typography' },
  { spineWidth: 68, spineBg: '#7b7875', spineText: '#1e1d1b', coverBg: '#3a3836', coverText: '#f5f2eb', artType: 'monolith-circles' },
  { spineWidth: 60, spineBg: '#2f343b', spineText: '#55c2a6', coverBg: '#2f343b', coverText: '#e9f5f1', artType: 'emerald-isometric' },
  { spineWidth: 44, spineBg: 'linear-gradient(180deg, #e5b7b4 0%, #c8d5c0 48%, #22251e 49%, #181b15 100%)', spineText: '#1e201b', coverBg: '#20241c', coverText: '#f3e5e2', artType: 'botanical-horizon' },
  { spineWidth: 62, spineBg: '#1c5a57', spineText: '#e8c47c', coverBg: '#194d4a', coverText: '#f7efe0', artType: 'turkish-marble' },
  { spineWidth: 50, spineBg: '#b8ad99', spineText: '#2b2721', coverBg: '#3a352c', coverText: '#f4efe6', artType: 'architectural-arch' },
  { spineWidth: 66, spineBg: '#3e4234', spineText: '#d9d3be', coverBg: '#3e4234', coverText: '#f2ede0', artType: 'compass-lens' },
  { spineWidth: 58, spineBg: '#323842', spineText: '#cdd5e0', coverBg: '#323842', coverText: '#f0f4fa', artType: 'constellation-nodes' },
  { spineWidth: 56, spineBg: '#d8c373', spineText: '#292416', coverBg: '#3b3319', coverText: '#f8f2dc', artType: 'ochre-lattice' },
  { spineWidth: 56, spineBg: '#1c5394', spineText: '#dce9f9', coverBg: '#1c5394', coverText: '#f4f8ff', artType: 'blueprint-draft' },
  { spineWidth: 46, spineBg: '#232220', spineText: '#d6d1c7', coverBg: '#232220', coverText: '#f2ede4', artType: 'dieter-dial' },
];

/* ------------------------------------------------------------------ */
/*  Map Supabase blog row → bookshelf/post shape                      */
/* ------------------------------------------------------------------ */
function toPostShape(row, idx) {
  const palette = DEFAULT_BOOK_PALETTES[idx % DEFAULT_BOOK_PALETTES.length];
  const paragraphs = row.excerpt ? [row.excerpt] : [`${row.title}. ${row.subtitle || ''}`];

  return {
    id: String(row.id ?? `post-${idx + 1}`),
    slug: row.slug || String(row.id ?? `post-${idx + 1}`),
    // Real trending rank from the DB (was: sort_order — the shelf badges
    // showed position+1, e.g. on-device-ai rank 1 displayed as "#09").
    trendRank: Number(row.trending_rank ?? 0),
    isTrending: Boolean(row.is_trending),
    isNew: false,
    title: row.title || 'Untitled Essay',
    subtitle: row.subtitle || '',
    author: (row.author || 'EDITORIAL DESK').toUpperCase(),
    date: formatDate(row.published_at),
    category: (row.category || 'ESSAY').toUpperCase(),
    coverImage: resolveImageUrl(row.cover_image_url, `https://placehold.co/700x700/0b120e/d4af37?text=${encodeURIComponent(row.title)}`),
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
    coverCaption: 'Editorial Cover Plate · Archived Edition',
    contentHtml: '', // filled from GitHub on open
    paragraphs,
    inlineImages: [],
    pullQuote: row.excerpt || row.subtitle || '',
    takeaways: [],
    spineWidth: palette.spineWidth,
    spineBg: palette.spineBg,
    spineText: palette.spineText,
    coverBg: palette.coverBg,
    coverText: palette.coverText,
    artType: palette.artType,
    github_content_path: row.github_content_path || '',
  };
}

/* ------------------------------------------------------------------ */
/*  Init                                                              */
/* ------------------------------------------------------------------ */

/** Subscribe to live blog_posts changes (blogs.html's old inline realtime
 *  never ran — it needed window.supabase, which blogs.html never loads). */
function subscribeToBlogRealtime() {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    sb
      .channel('blogs-page-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLES.blogPosts }, (payload) => {
        const ref = window.__BLOGS_BOOKS_REF;
        if (!ref) return;
        if (payload.eventType === 'INSERT') {
          ref.unshift(toPostShape(payload.new, ref.length));
        } else if (payload.eventType === 'UPDATE') {
          const idx = ref.findIndex(b => String(b.id) === String(payload.new.id));
          if (idx >= 0) ref[idx] = toPostShape(payload.new, idx);
        } else if (payload.eventType === 'DELETE') {
          const idx = ref.findIndex(b => String(b.id) === String(payload.old.id));
          if (idx >= 0) ref.splice(idx, 1);
        }
        if (typeof window.buildBookshelf === 'function') window.buildBookshelf();
        if (typeof window.updateBookshelfUI === 'function') window.updateBookshelfUI(false);
        if (typeof window.renderCategoryFilters === 'function') window.renderCategoryFilters();
        if (typeof window.renderRemainingBlogsGrid === 'function') window.renderRemainingBlogsGrid('');
      })
      .subscribe();
  } catch (err) {
    console.warn('[blogs] Real-time subscription failed:', err);
  }
}

(async function init() {
  // Assign the MDX fetcher + renderer FIRST, before any await: the inline
  // reader (openArticleModal) can open a deep-linked article while the
  // Supabase fetches below are still in flight. Previously the fetcher was
  // assigned only after all fetches resolved, so a fast click / cold-load
  // deep link rendered the 1-paragraph excerpt with no retry.
  window.__BLOGS_FETCH_CONTENT__ = async (post) => {
    const result = await fetchBlogContent(post);
    return result;
  };

  // Safe Markdown renderer for the article reader (see js/lib/markdown.js).
  window.__BLOGS_RENDER_MD__ = renderMarkdown;
  window.__BLOGS_MD_TO_TEXT__ = markdownToText;

  // Expose toPostShape for real-time updates from blogs.html
  window.__BLOGS_TO_POST_SHAPE__ = toPostShape;

  // Blog categories come from the DB (blog_categories table) — the pills
  // render from the posts' own category field, which is DB data too.
  const { data: categories } = await fetchBlogCategories();
  if (categories && categories.length) {
    window.__BLOGS_CATEGORIES__ = categories;
  }
  // Re-render the pills from the DB category table now that it is loaded.
  if (typeof window.renderCategoryFilters === 'function') {
    window.renderCategoryFilters();
  }

  // Blog sidebar ad slot from the DB (ad_slots, slot_key 'blog-sidebar').
  // Previously fetchAdSlots was never called and the slot showed a static
  // placeholder. Falls back to the placeholder when the slot is empty.
  try {
    const { data: ads } = await fetchAdSlots('blog-sidebar');
    const ad = Array.isArray(ads) && ads.length ? ads[0] : null;
    if (ad && window.EditorialBlogApp && typeof window.EditorialBlogApp.setAdContent === 'function') {
      const html = ad.html_content || '';
      if (html.trim()) {
        window.EditorialBlogApp.setAdContent(html);
      }
    }
  } catch (err) {
    console.warn('[blogs] ad slot load failed:', err);
  }

  // Archive-grid inline ad slot ('blog-grid-inline'). Previously the grid
  // banner could never be replaced from the DB — only 'blog-sidebar' was
  // fetched — so it was static placeholder forever. No such row exists yet,
  // so the static banner stays until the owner adds one.
  try {
    const { data: gridAds } = await fetchAdSlots('blog-grid-inline');
    const gridAd = Array.isArray(gridAds) && gridAds.length ? gridAds[0] : null;
    if (gridAd && window.EditorialBlogApp && typeof window.EditorialBlogApp.setGridAdContent === 'function') {
      const html = gridAd.html_content || '';
      if (html.trim()) {
        window.EditorialBlogApp.setGridAdContent(html);
      }
    }
  } catch (err) {
    console.warn('[blogs] grid ad slot load failed:', err);
  }

  const { data: posts } = await fetchBlogPosts({ publishedOnly: true });

  if (posts && posts.length) {
    const normalized = posts.map((p, i) => toPostShape(p, i));

    // Mutate the exposed reference (same array object as inline `BOOKS`)
    const ref = window.__BLOGS_BOOKS_REF;
    if (ref) {
      ref.length = 0;
      ref.push(...normalized);
    }

    // Re-render everything: bookshelf, category filters, archive grid
    if (typeof window.buildBookshelf === 'function') {
      window.buildBookshelf();
    }
    if (typeof window.updateBookshelfUI === 'function') {
      window.updateBookshelfUI(false);
    }
    if (typeof window.renderCategoryFilters === 'function') {
      window.renderCategoryFilters();
    }
    if (typeof window.renderRemainingBlogsGrid === 'function') {
      window.renderRemainingBlogsGrid('');
    }
  }

  window.dispatchEvent(new CustomEvent('prism:blogs-ready'));

  // Live updates (the old inline subscriber never ran).
  subscribeToBlogRealtime();
})();
