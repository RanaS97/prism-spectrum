/**
 * =============================================================================
 * GITHUB FETCHER — Long-form blog content from GitHub MDX files
 * =============================================================================
 * Fetches raw Markdown/MDX blog bodies from GitHub via raw.githubusercontent.com.
 * The Supabase `blog_posts` table stores only metadata + a `github_content_path`;
 * the full article body lives in the GitHub repo (version-controlled, CDN-served).
 *
 * Fallback: if GitHub is unreachable or the file is missing, returns a clear
 * "content unavailable" message so the reader modal never shows a blank screen.
 * Fetches abort after 8s (see fetchWithTimeout) so a slow raw.githubusercontent.com
 * can never hang a page indefinitely.
 * =============================================================================

/**
 * Resolve environment config for GitHub.
 */
import { fetchWithTimeout } from './utils.js';

function _getEnv(name) {
  if (typeof process !== 'undefined' && process.env && process.env[name]) {
    return process.env[name];
  }
  if (typeof window !== 'undefined' && window[name]) {
    return window[name];
  }
  if (typeof document !== 'undefined') {
    // HTML meta tags use lowercase hyphenated names (<meta name="github-owner">),
    // so try both the exact name and its kebab-case form.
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

const GITHUB_OWNER = _getEnv('GITHUB_OWNER') || '';
const GITHUB_REPO = _getEnv('GITHUB_REPO') || '';
const GITHUB_BRANCH = _getEnv('GITHUB_BRANCH') || 'main';

/**
 * Build the raw.githubusercontent.com URL for a blog content file.
 * @param {string} contentPath  e.g. "posts/spectrum-4-2.mdx"
 */
export function buildGitHubRawUrl(contentPath) {
  if (!contentPath) return '';
  const cleanPath = contentPath.startsWith('/') ? contentPath.slice(1) : contentPath;
  return `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${cleanPath}`;
}

/**
 * Fetch Markdown/MDX body text from GitHub.
 * @param {string} contentPath
 * @returns {Promise<{ text: string, ok: boolean, error?: string }>}
 */
export async function fetchMarkdown(contentPath) {
  const url = buildGitHubRawUrl(contentPath);
  if (!url) {
    return { text: '', ok: false, error: 'GitHub repo not configured' };
  }

  try {
    const res = await fetchWithTimeout(url, { cache: 'no-cache' }, 8000);
    if (!res.ok) {
      if (res.status === 404) {
        return {
          text: '',
          ok: false,
          error: `Blog content not found in GitHub (${contentPath})`,
        };
      }
      return { text: '', ok: false, error: `GitHub fetch failed (${res.status})` };
    }
    const text = await res.text();
    return { text, ok: true };
  } catch (err) {
    console.warn('[github] fetchMarkdown failed:', err);
    return { text: '', ok: false, error: err.message || 'Connection error fetching blog content' };
  }
}

/**
 * Fetch the full body for a blog post by its github_content_path.
 * @param {Object} post  Supabase blog_post record (needs github_content_path)
 * @returns {Promise<{ body: string, ok: boolean, error?: string }>}
 */
export async function fetchBlogContent(post) {
  const path = post && post.github_content_path;
  if (!path) {
    return {
      body: '',
      ok: false,
      error: 'No GitHub content path configured for this post',
    };
  }

  const result = await fetchMarkdown(path);
  if (!result.ok) {
    return { body: '', ok: false, error: result.error };
  }

  // Light frontmatter strip: if the file starts with --- YAML block, remove it.
  let body = result.text.trim();
  if (body.startsWith('---')) {
    const endIdx = body.indexOf('---', 3);
    if (endIdx !== -1) {
      body = body.slice(endIdx + 3).trim();
    }
  }

  return { body, ok: true };
}

export { GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH };

export default {
  buildGitHubRawUrl,
  fetchMarkdown,
  fetchBlogContent,
};
