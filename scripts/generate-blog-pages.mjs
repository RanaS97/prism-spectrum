#!/usr/bin/env node
/**
 * =============================================================================
 * GENERATE BLOG PAGES — Honest Tech Finds
 * =============================================================================
 * Generates one real static HTML page per blog post at blog/<slug>/index.html
 * (clean URLs like /blog/ai-gadget-hangover/), so the blog reader is a set of
 * independent pages — no modal overlay, no ?slug= deep links.
 *
 * Data sources (the 12 real posts only; products stay 0 — not this script):
 *   - Metadata (title, subtitle, category, slug, excerpt, cover, sort_order,
 *     trending_rank, published_at, seo_title, seo_description) is parsed out
 *     of the INSERT rows in sql/migration-2026-12-07-real-data.sql — the same
 *     rows that populate the live Supabase blog_posts table.
 *   - Article bodies are posts/<slug>.mdx (frontmatter + Markdown).
 *
 * Markdown rendering mirrors js/lib/markdown.js (dependency-free, safe):
 * all source text is HTML-escaped first, then a small allow-list of Markdown
 * constructs is applied; raw HTML in the MDX is shown as text, never injected.
 * (markdown.js is imported by the browser as an ES module; Node treats .js
 * as CJS here because the project has no package.json with "type": "module",
 * so the renderer is inlined in this generator instead of imported.)
 * Both renderers support GFM tables (see splitTableRow/isTableSeparator).
 *
 * Rule-book content rendered per post (2026-12-08):
 *   - short_answer frontmatter → "The short answer" block under the subtitle
 *   - "## Frequently asked questions" → visible FAQ section + FAQPage JSON-LD
 *   - "## Sources & further reading" → visible sources section (new-tab links)
 *   - BreadcrumbList JSON-LD on every page; HowTo JSON-LD only on the 3
 *     step-guides, with steps derived from the article's own H2 sections.
 *   - Article dateModified is 2026-12-08 (the edit date); datePublished
 *     stays the 2026-12-07 go-live date. Takeaways derive from the main
 *     body only, so FAQ answers / source lines never leak into them.
 *
 * Re-runnable: `node scripts/generate-blog-pages.mjs` regenerates all 12
 * pages from source. Commit the generated blog/ output — the normal snapshot
 * push deploys it to Cloudflare Pages (direct upload, no build server).
 *
 * Each generated page also carries ONE mid-article ad box (slot_key
 * 'blog-article-inline'): a static "Reserved Ad Space" placeholder inserted
 * after the middle block of the article body, swapped at runtime with the
 * real creative from Supabase when a row exists for that slot. With no row
 * the honest placeholder stays. The sidebar ad rail (slot_key
 * 'blog-sidebar') is wired the same way: its content div carries an id
 * and a module script fetches the slot at runtime, falling back to the
 * honest placeholder when no row exists.
 *
 * Usage: node scripts/generate-blog-pages.mjs [--check]
 *   --check   verify the 12 pages exist and contain their title/canonical,
 *             without rewriting them.
 * =============================================================================
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const POSTS_DIR = join(ROOT, 'posts');
const SQL_FILE = join(ROOT, 'sql', 'migration-2026-12-07-real-data.sql');
const OUT_DIR = join(ROOT, 'blog');
const SITE_URL = 'https://prism-spectrum-1wd.pages.dev';
// dateModified: the 12 posts were edited on 2026-12-08 (short answer, FAQ,
// sources, tables added). datePublished stays the 2026-12-07 go-live date.
const DATE_MODIFIED = '2026-12-08';
// HowTo JSON-LD only for these genuine step-guides (rule book §3.3/§6.2).
const HOWTO_SLUGS = new Set([
  'phone-battery-health-guide',
  'usb-c-cable-mess',
  'mechanical-keyboard-rabbit-hole',
]);
const CHECK_ONLY = process.argv.includes('--check');

/* ------------------------------------------------------------------ */
/*  Safe Markdown renderer (mirror of js/lib/markdown.js)             */
/* ------------------------------------------------------------------ */

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (u.startsWith('/') || u.startsWith('./') || u.startsWith('../') || u.startsWith('#')) return u;
  if (/^(https?:|mailto:)/i.test(u) && !/[\s<>"']/.test(u)) return u;
  return '';
}

function renderInline(text) {  let out = text;
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (m, alt, url) => {
    const safe = safeUrl(url);
    if (!safe) return escapeHtml(alt);
    return `<img src="${safe}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.style.display='none';" />`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (m, label, url) => {
    const safe = safeUrl(url);
    if (!safe) return label;
    const external = /^https?:/i.test(safe);
    return `<a href="${safe}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  const codeSpans = [];
  out = out.replace(/`([^`]+)`/g, (m, code) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/\u0000(\d+)\u0000/g, (m, i) => codeSpans[Number(i)]);
  return out;
}

/* GFM tables: split a "| a | b |" row on unescaped pipes (leading/trailing
 * pipes are optional; "\|" is a literal pipe inside a cell). */
function splitTableRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  const cells = [];
  let cur = '';
  let esc = false;
  for (const ch of t) {
    if (esc) { cur += ch; esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '|') { cells.push(cur); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur);
  return cells.map(c => c.trim());
}

function isTableSeparator(line) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every(c => /^:?-{3,}:?$/.test(c));
}

function tableAlignment(cell) {
  if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
  if (cell.endsWith(':')) return 'right';
  return 'left';
}

function renderMarkdown(src) {
  let text = String(src || '').replace(/\r\n?/g, '\n');
  if (text.startsWith('---')) {
    const end = text.indexOf('\n---', 3);
    if (end !== -1) text = text.slice(end + 4).replace(/^\n+/, '');
  }
  const fences = [];
  text = text.replace(/```(\w*)\n([\s\S]*?)(?:```|$)/g, (m, lang, code) => {
    fences.push(
      `<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ''}>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
    );
    return `\n\u0001${fences.length - 1}\u0001\n`;
  });
  const lines = text.split('\n');
  const html = [];
  let i = 0;
  const flushPara = (buf) => {
    if (!buf.length) return;
    html.push(`<p>${renderInline(escapeHtml(buf.join(' ')))}</p>`);
  };
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { i += 1; continue; }
    const fenceMatch = trimmed.match(/^\u0001(\d+)\u0001$/);
    if (fenceMatch) {
      html.push(fences[Number(fenceMatch[1])]);
      i += 1;
      continue;
    }
    const h = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      html.push(`<h${level}>${renderInline(escapeHtml(h[2]))}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      html.push('<hr />');
      i += 1;
      continue;
    }
    if (trimmed.startsWith('&gt;') || trimmed.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote><p>${renderInline(escapeHtml(buf.join(' ')))}</p></blockquote>`);
      continue;
    }
    // GFM table: header row + separator row + body rows. The wrapper div
    // gives narrow screens horizontal scroll; the table itself is flat
    // (hairline row separators only, no outer border/shadow) per the
    // reader's prose styling — see .editorial-prose table rules.
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const header = splitTableRow(trimmed);
      const aligns = splitTableRow(lines[i + 1].trim()).map(tableAlignment);
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith('|')) {
        rows.push(splitTableRow(lines[j].trim()));
        j += 1;
      }
      const cellHtml = (cell, idx, tag) => {
        const align = aligns[idx] || 'left';
        const style = align !== 'left' ? ` style="text-align:${align}"` : '';
        return `<${tag}${style}>${renderInline(escapeHtml(cell))}</${tag}>`;
      };
      const thead = `<thead><tr>${header.map((c, idx) => cellHtml(c, idx, 'th')).join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows.map(r => `<tr>${r.map((c, idx) => cellHtml(c, idx, 'td')).join('')}</tr>`).join('')}</tbody>`
        : '';
      html.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
      i = j;
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(renderInline(escapeHtml(lines[i].trim().replace(/^[-*]\s+/, ''))));
        i += 1;
      }
      html.push(`<ul>${items.map(it => `<li>${it}</li>`).join('')}</ul>`);
      continue;
    }
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(renderInline(escapeHtml(lines[i].trim().replace(/^\d+[.)]\s+/, ''))));
        i += 1;
      }
      html.push(`<ol>${items.map(it => `<li>${it}</li>`).join('')}</ol>`);
      continue;
    }
    const buf = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t) break;
      if (/^(#{1,3}\s|[-*]\s|\d+[.)]\s|>|```|---|___|\*\*\*)/.test(t)) break;
      if (/^\u0001\d+\u0001$/.test(t)) break;
      if (/^\|/.test(t)) break; // table row — handled by the table branch above
      buf.push(t);
      i += 1;
    }
    flushPara(buf);
  }
  return html.join('\n');
}

function markdownToText(src) {
  let text = String(src || '');
  if (text.startsWith('---')) {
    const end = text.indexOf('\n---', 3);
    if (end !== -1) text = text.slice(end + 4);
  }
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/*  Parse the blog_posts INSERT rows out of the real-data migration   */
/* ------------------------------------------------------------------ */

// Tokenize one SQL tuple "(...)" into JS values: 'quoted' strings ('' = '),
// numbers, true/false. Anything else is rejected loudly — never guess.
function parseSqlTuple(tupleSrc) {
  const values = [];
  let i = 0;
  const s = tupleSrc.trim();
  if (!s.startsWith('(') || !s.endsWith(')')) {
    throw new Error(`Bad tuple (must be parenthesised): ${s.slice(0, 80)}`);
  }
  i = 1;
  const end = s.length - 1;
  while (i < end) {
    while (i < end && /[\s,]/.test(s[i])) i += 1;
    if (i >= end) break;
    if (s[i] === "'") {
      let val = '';
      i += 1;
      while (i < end) {
        if (s[i] === "'") {
          if (s[i + 1] === "'") { val += "'"; i += 2; continue; }
          i += 1;
          break;
        }
        val += s[i];
        i += 1;
      }
      values.push(val);
    } else {
      const m = /^[A-Za-z0-9_.-]+/.exec(s.slice(i, end));
      if (!m) throw new Error(`Cannot tokenize SQL value at: ${s.slice(i, i + 40)}`);
      const tok = m[0];
      i += tok.length;
      if (/^\d+$/.test(tok)) values.push(Number(tok));
      else if (tok === 'true') values.push(true);
      else if (tok === 'false') values.push(false);
      else if (tok === 'NULL') values.push(null);
      else throw new Error(`Unexpected SQL token: ${tok}`);
    }
  }
  return values;
}

function parseBlogMetadata() {
  const sql = readFileSync(SQL_FILE, 'utf8');
  const insertIdx = sql.indexOf('insert into public.blog_posts');
  if (insertIdx < 0) throw new Error('blog_posts INSERT not found in ' + SQL_FILE);
  const valuesIdx = sql.indexOf('values', insertIdx);
  const conflictIdx = sql.indexOf('on conflict', valuesIdx);
  const valuesBlock = sql.slice(valuesIdx + 'values'.length, conflictIdx);
  // Split top-level tuples: rows are separated by "),\n  (" — a split on
  // "),", at paren depth 0, keeping each tuple intact.
  const tuples = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < valuesBlock.length; i += 1) {
    const ch = valuesBlock[i];
    if (ch === '(' && depth === 0) { start = i; depth = 1; continue; }
    if (start < 0) continue;
    if (ch === "'") {
      // Skip over a quoted literal ('' is an escaped quote).
      i += 1;
      while (i < valuesBlock.length) {
        if (valuesBlock[i] === "'") {
          if (valuesBlock[i + 1] === "'") { i += 2; continue; }
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === '(') depth += 1;
    if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        tuples.push(valuesBlock.slice(start, i + 1));
        start = -1;
      }
    }
  }
  const COLUMNS = ['title', 'subtitle', 'category', 'slug', 'excerpt', 'cover_image_url',
    'github_content_path', 'sort_order', 'is_trending', 'trending_rank',
    'is_published', 'published_at', 'seo_title', 'seo_description'];
  const posts = tuples.map((t) => {
    const vals = parseSqlTuple(t);
    if (vals.length !== COLUMNS.length) {
      throw new Error(`blog_posts row has ${vals.length} values, expected ${COLUMNS.length}: ${t.slice(0, 80)}`);
    }
    const row = {};
    COLUMNS.forEach((c, idx) => { row[c] = vals[idx]; });
    return row;
  });
  return posts.filter(p => p.is_published !== false);
}

/* ------------------------------------------------------------------ */
/*  MDX frontmatter + helpers                                         */
/* ------------------------------------------------------------------ */

function parseFrontmatter(mdx) {
  const out = { title: '', category: '' };
  if (!mdx.startsWith('---')) return out;
  const end = mdx.indexOf('\n---', 3);
  if (end < 0) return out;
  const fm = mdx.slice(3, end);
  for (const line of fm.split('\n')) {
    const m = line.match(/^\s*([A-Za-z_]+):\s*"(.*)"\s*$/) || line.match(/^\s*([A-Za-z_]+):\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

/** Plain-text version of one inline Markdown string (for JSON-LD). */
function plainInline(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordCountOf(text) {
  return String(text || '').split(/\s+/).filter(Boolean).length;
}

/**
 * Split a post body (frontmatter already stripped) into its three parts:
 * the main body, the "## Frequently asked questions" section, and the
 * "## Sources & further reading" section. Missing sections return ''.
 */
function splitPostSections(bodyMd) {
  const text = String(bodyMd || '').replace(/\r\n?/g, '\n');
  const faqIdx = text.search(/^## Frequently asked questions\s*$/m);
  const srcIdx = text.search(/^## Sources & further reading\s*$/m);
  let mainMd = text;
  let faqMd = '';
  let sourcesMd = '';
  if (faqIdx >= 0) {
    mainMd = text.slice(0, faqIdx);
    const faqEnd = srcIdx > faqIdx ? srcIdx : text.length;
    faqMd = text.slice(faqIdx, faqEnd);
  }
  if (srcIdx >= 0) {
    sourcesMd = text.slice(srcIdx);
    if (faqIdx < 0) mainMd = text.slice(0, srcIdx);
  }
  return { mainMd: mainMd.trim(), faqMd: faqMd.trim(), sourcesMd: sourcesMd.trim() };
}

/**
 * Parse FAQ pairs from the FAQ section: "### <question>?" followed by one
 * answer paragraph (40–60 words). Returns [{question, answer}] with plain
 * text (inline Markdown stripped) — the same values feed both the visible
 * section and the FAQPage JSON-LD, so they can never drift apart.
 */
function parseFaq(faqMd) {
  const pairs = [];
  const lines = String(faqMd || '').split('\n');
  let current = null;
  const flush = () => {
    if (current && current.answerLines.length) {
      pairs.push({
        question: plainInline(current.question),
        answer: plainInline(current.answerLines.join(' ')),
      });
    }
    current = null;
  };
  for (const line of lines) {
    const q = line.trim().match(/^###\s+(.*)$/);
    if (q) {
      flush();
      current = { question: q[1].trim(), answerLines: [] };
      continue;
    }
    if (current && line.trim() && !/^##\s/.test(line.trim())) {
      current.answerLines.push(line.trim());
    }
  }
  flush();
  return pairs;
}

/**
 * Parse the Sources section: bullet list of markdown links.
 * Returns [{label, url}] — url via safeUrl, unsafe destinations dropped.
 */
function parseSources(sourcesMd) {
  const out = [];
  for (const line of String(sourcesMd || '').split('\n')) {
    const m = line.trim().match(/^[-*]\s+\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/);
    if (!m) continue;
    const url = safeUrl(m[2]);
    if (url) out.push({ label: plainInline(m[1]), url });
  }
  return out;
}

/**
 * HowTo steps, derived — never invented — from the article's own body H2s:
 * each listed procedural H2 becomes one step, named by the heading, with
 * the section's first paragraph as its text. Only used for the HOWTO_SLUGS
 * step-guides. The allowlist below is deliberate: HowTo must contain only
 * steps the reader actually takes (choose, test, buy, replace, follow) —
 * explanatory/background H2s (history, "why X feels different", "what the
 * law did") are NOT steps and must never appear in HowTo schema.
 * Fewer than 2 procedural steps → no HowTo at all (return []).
 */
const HOWTO_STEP_HEADINGS = {
  'phone-battery-health-guide': [
    'The habits that actually help',
    'When to replace the battery',
  ],
  'usb-c-cable-mess': [
    'The labels that actually help',
    'How to test a cable you already own',
    'The honest buying guide',
  ],
  'mechanical-keyboard-rabbit-hole': [
    'The three decisions that matter',
    'The way out',
  ],
};

function parseHowToSteps(mainMd, slug) {
  const allowed = HOWTO_STEP_HEADINGS[slug] || [];
  if (!allowed.length) return [];
  const steps = [];
  const sections = String(mainMd || '').split(/(?=^##\s)/m).filter(s => s.trim());
  for (const section of sections) {
    const lines = section.split('\n');
    const h = lines[0].trim().match(/^##\s+(.*)$/);
    if (!h) continue;
    if (!allowed.includes(plainInline(h[1]))) continue;
    const para = [];
    for (const line of lines.slice(1)) {
      const t = line.trim();
      if (!t) { if (para.length) break; continue; }
      if (/^(#{1,3}\s|[-*]\s|\d+[.)]\s|>|```|\||!\[)/.test(t)) break;
      para.push(t);
    }
    if (para.length) steps.push({ name: plainInline(h[1]), text: plainInline(para.join(' ')) });
  }
  return steps.length >= 2 ? steps : [];
}

function formatDateLong(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).toUpperCase();
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}, ${d.getUTCFullYear()}`;
}

function formatDateShort(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** First sentences of the first 3 long paragraphs — same derivation the
 *  old modal reader used for its takeaways. */
function deriveTakeaways(bodyHtml) {
  const paras = [...bodyHtml.matchAll(/<p>(.*?)<\/p>/gs)]
    .map(m => m[1].replace(/<[^>]+>/g, '').trim())
    .filter(t => t.length > 40);
  return paras.slice(0, 3).map(p => {
    const first = p.split('.')[0];
    return first.endsWith('.') ? first : `${first}.`;
  });
}

/* ------------------------------------------------------------------ */
/*  Mid-article ad box — ONE box, roughly halfway through the article */
/* ------------------------------------------------------------------ */

/**
 * Static placeholder for the mid-article ad slot, in the same visual
 * language as the sidebar "Reserved Ad Space" box (cream #f3ede2, dashed
 * border, "Ad · Reserved" label, ✦ mark, "Sponsor Slot" pill). It is
 * clearly labelled AD. The inner #midArticleAdContent div is swapped at
 * runtime with the real creative from Supabase (ad_slots, slot_key
 * 'blog-article-inline') when a row exists; with no row, the honest
 * placeholder stays — never a fake ad, never a broken image.
 *
 * No <p> elements inside on purpose: deriveTakeaways() scans <p> tags,
 * and ad copy must never leak into the takeaways.
 */
const MID_ARTICLE_AD_HTML = `
          <div id="midArticleAd" class="mid-article-ad my-8 rounded-3xl bg-[#f3ede2] border border-dashed border-[#c9bfa9] p-4 sm:p-5" role="complementary" aria-label="Advertisement">
            <div class="flex items-center justify-center gap-2 mb-3">
              <span class="font-mono-editorial text-[8px] tracking-[0.14em] uppercase px-2 py-0.5 rounded-full bg-[#e6decb] text-[#5e574c]">Ad · Reserved</span>
              <span class="font-mono-editorial text-[8px] tracking-[0.14em] uppercase text-[#8c8477]">In-Article Slot</span>
            </div>
            <div id="midArticleAdContent" class="rounded-2xl bg-[#faf7f2] border border-[#e3dbcd] px-4 py-5 flex flex-col items-center justify-center text-center shadow-inner">
              <div class="w-10 h-10 rounded-full bg-[#153328]/10 text-[#153328] flex items-center justify-center font-serif-editorial font-bold text-lg mb-2">✦</div>
              <div class="font-serif-editorial text-lg font-bold text-[#161512] leading-snug mb-1">Reserved Ad Space</div>
              <div class="text-[11px] text-[#696257] leading-relaxed">Mid-article placement reserved for sponsor banners or partner promotions.</div>
            </div>
            <div class="mt-3 text-center font-mono-editorial text-[8px] uppercase tracking-[0.1em] text-[#8c8477]">Partner Program</div>
          </div>`;

/**
 * Insert the mid-article ad box after the middle top-level block of the
 * rendered article body. The renderer emits one block per line
 * (<p>/<h2>/<h3>/<ul>/<ol>/<blockquote>/<pre>/<hr>); <pre> content is
 * HTML-escaped, so the non-greedy match cannot end early. With fewer
 * than 2 blocks the body is too short to split and is left untouched.
 */
function insertMidArticleAd(bodyHtml) {
  const blockRe = /<(p|h1|h2|h3|ul|ol|blockquote|pre)(?:\s[^>]*)?>[\s\S]*?<\/\1>|<hr\s*\/>/g;
  const blocks = [...bodyHtml.matchAll(blockRe)];
  if (blocks.length < 2) return bodyHtml;
  const at = Math.floor(blocks.length / 2);
  const m = blocks[at];
  const cut = m.index + m[0].length;
  return bodyHtml.slice(0, cut) + '\n' + MID_ARTICLE_AD_HTML + bodyHtml.slice(cut);
}

/* ------------------------------------------------------------------ */
/*  Page template — same design language as the old blogs.html reader */
/*  (cream page, 16px/1.6 prose, fixed 300px sticky ad rail). The      */
/*  article and recommended sections are FLAT: no borders, no shadow, */
/*  no rounded-card backgrounds — a clean Wikipedia-like surface.     */
/*  Recommended cards are HALVED vs the old modal Up-Next cards:      */
/*    image aspect 16/10 -> 16/5 (half the height)                    */
/*    title text-base (16px) -> text-xs (12px)                        */
/*    category text-[9px] -> text-[8px]                               */
/*    gaps gap-4 (16px) -> gap-2 (8px), card gap-2.5 (10px) -> gap-1  */
/*    section padding p-6 (24px) -> p-3 (12px)                        */
/* ------------------------------------------------------------------ */

function renderPage(post, prev, next, recommended) {
  const cleanUrl = `${SITE_URL}/blog/${post.slug}/`;
  const heroImg = post.cover_image_url.replace('w=640', 'w=1200');
  const ogImg = post.cover_image_url.replace('w=640', 'w=1200');
  const dateLong = formatDateLong(post.published_at);
  const dateShort = formatDateShort(post.published_at);
  const readingMins = Math.max(1, Math.round(post.wordCount / 200));
  const takeaways = post.takeaways;
  const shareText = encodeURIComponent(`${post.seo_title} — ${cleanUrl}`);
  const shareUrlEnc = encodeURIComponent(cleanUrl);

  const takeawayItems = takeaways.map((item, idx) => `
              <li class="flex items-start gap-2.5">
                <span class="font-mono-editorial text-[11px] font-semibold text-[#153328] mt-0.5">0${idx + 1}</span>
                <span>${escapeHtml(item)}</span>
              </li>`).join('');

  const recCards = recommended.map((rec) => `
            <a href="/blog/${escapeHtml(rec.slug)}/" class="group flex flex-col gap-1 cursor-pointer">
              <div class="w-full aspect-[16/5] overflow-hidden bg-[#ebe4d8]">
                <img src="${escapeHtml(rec.cover_image_url.replace('w=640', 'w=640'))}" alt="${escapeHtml(rec.title)}" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              </div>
              <div class="min-w-0">
                <div class="font-mono-editorial text-[8px] uppercase tracking-[0.12em] text-[#7a7368] truncate">${escapeHtml(rec.category)}</div>
                <div class="font-serif-editorial text-xs font-bold text-[#161512] group-hover:text-[#153328] leading-snug line-clamp-2">${escapeHtml(rec.title)}</div>
              </div>
            </a>`).join('');

  const prevLink = prev
    ? `<a href="/blog/${escapeHtml(prev.slug)}/" class="px-5 py-2.5 rounded-full bg-[#faf7f2] hover:bg-[#e8e0d0] border border-[#dcd3c2] text-[#1c1b18] transition flex items-center gap-2"><span>←</span><span>Previous Essay</span></a>`
    : `<span></span>`;
  const nextLink = next
    ? `<a href="/blog/${escapeHtml(next.slug)}/" class="px-5 py-2.5 rounded-full bg-[#153328] hover:bg-[#1f4738] text-[#faf7f2] transition flex items-center gap-2"><span>Next Essay</span><span>→</span></a>`
    : `<span></span>`;

  // Short answer (frontmatter, 40–60 words) — rendered under the subtitle.
  const shortAnswerHtml = post.shortAnswer ? `
          <div id="shortAnswer" class="short-answer mt-5 rounded-2xl bg-[#f0ebe1] px-4 py-3.5 sm:px-5">
            <div class="font-mono-editorial text-[10px] tracking-[0.16em] uppercase text-[#153328] font-semibold mb-1.5">The short answer</div>
            <p class="text-[15px] leading-relaxed text-[#262420] m-0">${escapeHtml(post.shortAnswer)}</p>
          </div>` : '';

  // FAQ section (visible) — H3 questions stay real headings; answers are
  // the same plain text that feeds the FAQPage JSON-LD below.
  const faqItemsHtml = (post.faq || []).map((qa) => `
            <h3>${renderInline(escapeHtml(qa.question))}</h3>
            <p>${renderInline(escapeHtml(qa.answer))}</p>`).join('');
  const faqSectionHtml = (post.faq || []).length ? `
        <section id="faq" class="faq-section editorial-prose text-[16px] leading-[1.6] text-[#262420] font-normal mt-2">
          <h2>Frequently asked questions</h2>${faqItemsHtml}
        </section>` : '';

  // Sources section (visible) — external links open in a new tab.
  const sourceItemsHtml = (post.sources || []).map((s) => `
            <li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.label)}</a></li>`).join('');
  const sourcesSectionHtml = (post.sources || []).length ? `
        <section id="sources" class="sources-section editorial-prose text-[16px] leading-[1.6] text-[#262420] font-normal mt-2">
          <h2>Sources &amp; further reading</h2>
          <ul>${sourceItemsHtml}
          </ul>
        </section>` : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.mdxTitle,
    description: post.seo_description,
    image: ogImg,
    author: { '@type': 'Organization', name: 'Honest Tech Finds', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Honest Tech Finds',
      url: SITE_URL,
    },
    datePublished: dateShort,
    dateModified: DATE_MODIFIED,
    mainEntityOfPage: { '@type': 'WebPage', '@id': cleanUrl },
    articleSection: post.category,
    inLanguage: 'en',
    url: cleanUrl,
  };

  const faqJsonLd = (post.faq || []).length ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (post.faq || []).map((qa) => ({
      '@type': 'Question',
      name: qa.question,
      acceptedAnswer: { '@type': 'Answer', text: qa.answer },
    })),
  } : null;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blogs', item: `${SITE_URL}/blogs.html` },
      { '@type': 'ListItem', position: 3, name: post.mdxTitle, item: cleanUrl },
    ],
  };

  const howToJsonLd = (post.howToSteps || []).length ? {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: post.mdxTitle,
    description: post.seo_description,
    step: (post.howToSteps || []).map((s) => ({
      '@type': 'HowToStep',
      name: s.name,
      text: s.text,
    })),
  } : null;

  const jsonLdScripts = [jsonLd, faqJsonLd, breadcrumbJsonLd, howToJsonLd]
    .filter(Boolean)
    .map((obj) => `  <script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n  </script>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(post.seo_title)}</title>
  <meta name="description" content="${escapeHtml(post.seo_description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <meta name="author" content="Honest Tech Finds" />
  <meta name="theme-color" content="#faf7f2" />
  <meta name="supabase-url" content="https://lsvpaeutmylidfdpcvfb.supabase.co" />
  <meta name="supabase-anon-key" content="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxzdnBhZXV0bXlsaWRmZHBjdmZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjkwNDQsImV4cCI6MjExMjIwNTA0NH0.iueDHI6dVJUBXIxtUZJHndezKOFKe2aK7raS3r376Ew" />
  <link rel="canonical" href="${cleanUrl}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Honest Tech Finds" />
  <meta property="og:title" content="${escapeHtml(post.seo_title)}" />
  <meta property="og:description" content="${escapeHtml(post.seo_description)}" />
  <meta property="og:url" content="${cleanUrl}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta property="article:published_time" content="${dateShort}" />
  <meta property="article:modified_time" content="${DATE_MODIFIED}" />
  <meta property="article:section" content="${escapeHtml(post.category)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(post.seo_title)}" />
  <meta name="twitter:description" content="${escapeHtml(post.seo_description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />
${jsonLdScripts}
  <!-- Tailwind CSS (self-hosted static build — no more cdn.tailwindcss.com) -->
  <link rel="stylesheet" href="../../css/site.css" />
  <link rel="preconnect" href="https://images.unsplash.com" crossorigin>
  <!-- Fonts (Google Fonts, loaded non-blocking via media=print onload — not self-hosted) -->
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap" media="print" onload="this.media='all'" />
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap" /></noscript>
  <!-- Supabase JS Client v2 (self-hosted UMD — no more cdn.jsdelivr.net).
       Classic script in <head>: it runs before the deferred module below,
       so window.supabase exists when js/lib/supabase-client.js loads. -->
  <script src="../../js/vendor/supabase.min.js"></script>
  <style>
    :root {
      --bg-studio: #090b10;
      --ink-cream: #f1efe9;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0; width: 100%; min-height: 100%;
      overflow-x: hidden; background-color: #faf7f2; color: #1c1b18;
      font-family: 'Inter', sans-serif; scroll-behavior: smooth;
    }
    .font-mono-editorial { font-family: 'IBM Plex Mono', monospace; }
    .font-serif-editorial { font-family: 'Cormorant Garamond', 'Playfair Display', Georgia, serif; }
    .editorial-prose, .editorial-prose * { user-select: text; -webkit-user-select: text; }
    /* Wikipedia-like reading density: 16px body, 1.6 line-height (unchanged from the old reader). */
    .editorial-prose { font-size: 16px; line-height: 1.6; }
    .editorial-prose p { margin-bottom: 0.9rem; }
    .editorial-prose h2, .editorial-prose h3 {
      font-family: 'Inter', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-weight: 700; color: #161512; margin-top: 1.6rem; margin-bottom: 0.5rem; line-height: 1.25;
    }
    .editorial-prose h2 { font-size: 1.5rem; }
    .editorial-prose h3 { font-size: 1.25rem; }
    .editorial-prose figure, .editorial-prose .doc-inline-figure {
      margin: 1.5rem 0; overflow: hidden; background: transparent; border: none; box-shadow: none;
    }
    .editorial-prose img {
      width: 100%; max-height: 520px; object-fit: cover; display: block;
      border-radius: 1rem; margin: 0.5rem 0;
    }
    .editorial-prose p:has(> img) { margin-bottom: 0.25rem; }
    /* A real creative loaded into the mid-article ad box must not inherit
       the article-image treatment above (full-width, 520px cap, cover). */
    .mid-article-ad img { width: auto; max-width: 100%; height: auto; max-height: none; margin: 0 auto; border-radius: 0.75rem; display: block; object-fit: contain; }
    /* Same guard for a real creative swapped into the sidebar ad rail. */
    #blogSidebarAdContent img { max-width: 100%; height: auto; border-radius: 0.75rem; display: block; margin: 0 auto; }
    /* Image caption: an italic-only paragraph directly under an image. */
    .editorial-prose p > em:only-child {
      display: block; font-family: 'IBM Plex Mono', monospace; font-size: 11px;
      letter-spacing: 0.06em; color: #6b6459; text-align: center; margin-top: 0.1rem;
    }
    .editorial-prose figcaption {
      padding: 0.65rem 1rem; font-family: 'IBM Plex Mono', monospace; font-size: 10px;
      letter-spacing: 0.1em; text-transform: uppercase; color: #6b6459;
      border-top: 1px solid #e6dfd3;
    }
    .editorial-prose ul, .editorial-prose ol { margin: 0.9rem 0 1rem 1.5rem; list-style-type: disc; }
    .editorial-prose ol { list-style-type: decimal; }
    .editorial-prose li { margin-bottom: 0.3rem; }
    .editorial-prose blockquote {
      margin: 1.25rem 0; padding: 0.9rem 1.25rem; border-left: 4px solid #153328;
      background: transparent; border-radius: 0;
      font-family: 'Inter', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-style: normal; font-size: 1rem; color: #161512;
    }
    .editorial-prose a { color: #153328; text-decoration: underline; text-underline-offset: 2px; }
    .editorial-prose code {
      font-family: 'IBM Plex Mono', monospace; font-size: 0.9em;
      background: #f0ebe1; padding: 0.1em 0.35em; border-radius: 4px;
    }
    .editorial-prose pre { background: #f0ebe1; padding: 1rem; overflow-x: auto; border-radius: 0.5rem; }
    .editorial-prose pre code { background: transparent; padding: 0; }
    /* GFM comparison tables — flat like the rest of the reader: no outer
       border, no shadow, no background; hairline row separators only.
       (css/site.css has no prose table rules — Tailwind's reset only sets
       border-collapse — so these live here with the other prose rules.) */
    .editorial-prose .md-table-wrap { overflow-x: auto; margin: 1.25rem 0; }
    .editorial-prose table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 1.5; }
    .editorial-prose th {
      text-align: left; font-family: 'Inter', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-weight: 700; color: #161512; padding: 0.5rem 0.75rem 0.5rem 0;
      border-bottom: 2px solid #153328; white-space: nowrap;
    }
    .editorial-prose td {
      padding: 0.55rem 0.75rem 0.55rem 0; border-bottom: 1px solid #e6dfd3;
      vertical-align: top; color: #262420;
    }
    .editorial-prose th:last-child, .editorial-prose td:last-child { padding-right: 0; }
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: #f3eee6; }
    ::-webkit-scrollbar-thumb { background: #d3c9b8; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #b8ac98; }
  </style>
</head>
<body class="bg-[#faf7f2] text-[#1c1b18]">

  <!-- Top reading progress line -->
  <div class="fixed top-0 left-0 right-0 z-50 w-full h-[3px] bg-[#ebe4d8]">
    <div id="readingProgressBar" class="h-full bg-[#153328] transition-all duration-150" style="width: 0%;"></div>
  </div>

  <!-- Sticky cream editorial navigation header -->
  <header class="sticky top-0 z-40 flex items-center justify-between px-4 sm:px-10 py-3.5 bg-[#faf7f2]/95 backdrop-blur-md border-b border-[#e6dfd3]">
    <a href="/blogs.html" class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#f0ebe1] hover:bg-[#e5dec9] text-[#1c1b18] font-mono-editorial text-[11px] tracking-[0.1em] uppercase transition">
      <span>←</span>
      <span>All Blogs</span>
    </a>
    <a href="/index.html" class="hidden md:block font-mono-editorial text-[11px] tracking-[0.22em] uppercase text-[#153328] font-semibold hover:text-[#1f4738] transition">Honest Tech Finds</a>
    <div class="hidden md:flex items-center gap-2 font-mono-editorial text-[11px] tracking-[0.14em] uppercase text-[#6e685f]">
      <span>Editorial Press</span>
      <span>·</span>
      <span class="text-[#153328] font-semibold">${escapeHtml(post.category.toUpperCase())}</span>
    </div>
    <div class="flex items-center gap-2">
      <button id="bookmarkArticleBtn" type="button" class="px-3.5 py-1.5 rounded-full border border-[#dcd4c6] hover:bg-[#f0ebe1] text-[#1c1b18] font-mono-editorial text-[11px] tracking-[0.08em] uppercase transition flex items-center gap-1.5">
        <span id="bookmarkIcon">☆</span>
        <span id="bookmarkLabel">Save</span>
      </button>
      <a href="/saved.html" class="px-3.5 py-1.5 rounded-full border border-[#dcd4c6] hover:bg-[#f0ebe1] text-[#1c1b18] font-mono-editorial text-[11px] tracking-[0.08em] uppercase transition">Saved</a>
      <button id="copyShareLinkBtn" type="button" class="px-3.5 py-1.5 rounded-full bg-[#153328] hover:bg-[#1f4738] text-[#faf7f2] font-mono-editorial text-[11px] tracking-[0.08em] uppercase transition">
        Share
      </button>
    </div>
  </header>

  <main class="w-full mx-auto px-5 sm:px-10 py-8 sm:py-12">

    <!-- 1. TOP FULL-WIDTH BLOG COVER PICTURE BANNER -->
    <figure class="mb-8 sm:mb-10">
      <div class="relative w-full h-[240px] sm:h-[340px] lg:h-[400px] rounded-3xl overflow-hidden bg-[#ebe4d8]">
        <img src="${escapeHtml(heroImg)}" alt="${escapeHtml(post.title)}" decoding="async" class="w-full h-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15 pointer-events-none"></div>
        <div class="absolute bottom-4 left-5 sm:left-7 right-5 flex items-center justify-between text-white">
          <span class="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 font-mono-editorial text-[10px] tracking-[0.14em] uppercase">${escapeHtml(post.category)}</span>
          <span class="font-mono-editorial text-[10px] tracking-[0.12em] uppercase text-white/85">Editorial Desk</span>
        </div>
      </div>
      <figcaption class="mt-2.5 flex items-center justify-between font-mono-editorial text-[10px] tracking-[0.1em] uppercase text-[#7a7368]">
        <span>Editorial Cover Plate · Archived Edition</span>
        <span>${escapeHtml(dateLong)}</span>
      </figcaption>
    </figure>

    <!-- 2. MIDDLE TWO-COLUMN SECTION: LEFT BLOG & CONTENT + RIGHT VERTICAL AD RAIL (300px) -->
    <div class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-6 lg:gap-8 items-stretch mb-10 sm:mb-12">

      <!-- LEFT: MAIN BLOG POST — flat reading surface, no border / card / shadow -->
      <article class="min-w-0">
        <div class="mb-7 pb-6">
          <div class="flex flex-wrap items-center gap-2 font-mono-editorial text-[11px] uppercase tracking-[0.14em] text-[#153328] font-semibold mb-2.5">
            <span>By Editorial Desk</span>
            <span class="text-[#7a7368] font-normal">·</span>
            <span class="text-[#7a7368] font-normal">${escapeHtml(dateLong)}</span>
            <span class="text-[#7a7368] font-normal">·</span>
            <span class="text-[#7a7368] font-normal">${readingMins} min read</span>
          </div>
          <h1 class="text-2xl sm:text-4xl font-bold leading-[1.15] tracking-[-0.01em] text-[#161512] mb-3">${escapeHtml(post.title)}</h1>
          <p class="text-base sm:text-lg text-[#57524a] leading-relaxed">${escapeHtml(post.subtitle)}</p>
${shortAnswerHtml}
        </div>

        <div class="editorial-prose text-[16px] leading-[1.6] text-[#262420] font-normal">
${insertMidArticleAd(post.bodyHtml)}
        </div>
${faqSectionHtml}
${sourcesSectionHtml}
      </article>

      <!-- RIGHT: DEDICATED VERTICAL AD PLACEMENT RAIL (1x WIDTH).
           id="blogSidebarAdContent" is the swap target for the real
           'blog-sidebar' creative (see the module script at the bottom);
           with no Supabase row the honest placeholder below stays. -->
      <aside id="blogSidebarAd" class="min-w-0 flex flex-col">
        <div class="md:sticky md:top-20 flex-1 rounded-3xl bg-[#f3ede2] border border-dashed border-[#c9bfa9] p-4 flex flex-col justify-between min-h-[340px] md:min-h-[540px]">
          <div class="flex flex-col items-center gap-1 mb-3 text-center">
            <span class="font-mono-editorial text-[8px] tracking-[0.14em] uppercase px-2 py-0.5 rounded-full bg-[#e6decb] text-[#5e574c]">Ad · Reserved</span>
            <span class="font-mono-editorial text-[8px] text-[#8c8477]">Vertical Slot</span>
          </div>
          <div id="blogSidebarAdContent" class="flex-1 rounded-2xl bg-[#faf7f2] border border-[#e3dbcd] p-4 flex flex-col items-center justify-center text-center shadow-inner">
            <div class="w-10 h-10 rounded-full bg-[#153328]/10 text-[#153328] flex items-center justify-center font-serif-editorial font-bold text-lg mb-3">✦</div>
            <h4 class="font-serif-editorial text-lg font-bold text-[#161512] leading-snug mb-2">Reserved Ad Space</h4>
            <p class="text-[11px] text-[#696257] leading-relaxed mb-4">Vertical placement reserved for sponsor banners or partner promotions.</p>
            <span class="inline-block px-3 py-1.5 rounded-full bg-[#153328] text-[#faf7f2] font-mono-editorial text-[9px] uppercase tracking-[0.12em]">Sponsor Slot</span>
          </div>
          <div class="mt-3 text-center font-mono-editorial text-[8px] uppercase tracking-[0.1em] text-[#8c8477]">Partner Program</div>
        </div>
      </aside>
    </div>

    <!-- 3. FULL-WIDTH BOTTOM FOOTER SECTION: SUMMARIES, MORE STORIES & PREV/NEXT -->
    <footer class="space-y-8">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        <!-- Essay Summary / Key Takeaways -->
        <div class="lg:col-span-5 p-3">
          <div class="font-mono-editorial text-[10px] tracking-[0.16em] uppercase text-[#153328] font-semibold mb-3.5">Essay Summary &amp; Key Takeaways</div>
          <ul class="space-y-3 text-sm text-[#3b3832] leading-relaxed">
${takeawayItems}
          </ul>
        </div>

        <!-- More From The Shelf — halved card size vs the old modal Up-Next -->
        <div class="lg:col-span-7 p-3">
          <div class="font-mono-editorial text-[10px] tracking-[0.16em] uppercase text-[#7a7368] mb-4">More From The Shelf</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
${recCards}
          </div>
        </div>
      </div>

      <!-- Share this essay -->
      <div class="pt-6 flex flex-wrap items-center justify-center gap-3 font-mono-editorial text-[11px] tracking-[0.08em] uppercase">
        <span class="text-[#7a7368]">Share this essay:</span>
        <a href="https://twitter.com/intent/tweet?url=${shareUrlEnc}&amp;text=${shareText}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-1.5 rounded-full bg-[#f0ebe1] hover:bg-[#e5dec9] text-[#1c1b18] transition">X</a>
        <a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrlEnc}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-1.5 rounded-full bg-[#f0ebe1] hover:bg-[#e5dec9] text-[#1c1b18] transition">Facebook</a>
        <a href="https://wa.me/?text=${shareText}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-1.5 rounded-full bg-[#f0ebe1] hover:bg-[#e5dec9] text-[#1c1b18] transition">WhatsApp</a>
        <a href="mailto:?subject=${encodeURIComponent(post.seo_title)}&amp;body=${shareText}" class="px-3.5 py-1.5 rounded-full bg-[#f0ebe1] hover:bg-[#e5dec9] text-[#1c1b18] transition">Email</a>
      </div>

      <!-- Bottom Previous / Next Essay Bar -->
      <div class="pt-6 flex flex-wrap items-center justify-between gap-4 font-mono-editorial text-xs">
        ${prevLink}
        ${nextLink}
      </div>
    </footer>

  </main>

  <!-- Site footer -->
  <footer class="relative z-20 w-full bg-[#050609] border-t border-white/10 text-[#f1efe9] px-5 sm:px-10 lg:px-16 py-10">
    <div class="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
      <div class="text-center sm:text-left">
        <div class="font-mono-editorial text-xs uppercase tracking-[0.22em] text-amber-300 font-semibold mb-1">Honest Tech Finds</div>
        <p class="text-xs text-[#f1efe9]/55">Honest Tech Finds — Better Tech Choices. Minus the Noise.</p>
      </div>
      <nav aria-label="Footer" class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono-editorial text-xs uppercase tracking-[0.12em]">
        <a href="/index.html" class="hover:text-amber-300 transition">Home</a>
        <a href="/products.html" class="hover:text-amber-300 transition">Products</a>
        <a href="/blogs.html" class="hover:text-amber-300 transition">Blogs</a>
        <a href="/index.html#about" class="hover:text-amber-300 transition">About</a>
        <a href="/index.html#about" class="hover:text-amber-300 transition">Disclosure</a>
      </nav>
      <div class="font-mono-editorial text-[11px] text-[#f1efe9]/40">&copy; 2026 Honest Tech Finds</div>
    </div>
    <!-- Affiliate disclosure (same wording as the Disclosure modal on the home page):
         links here may earn a small commission at no extra cost to the reader,
         and that never decides what we recommend. -->
    <p class="max-w-6xl mx-auto mt-6 pt-5 border-t border-white/10 text-center text-[11px] leading-relaxed text-[#f1efe9]/45">
      Affiliate disclosure: links on this site may be affiliate links — if you buy through one, we may earn a small commission at no extra cost to you. Products are listed through established affiliate programs, and that never decides what we recommend.
    </p>
  </footer>

  <script>
    (function () {
      var cleanUrl = ${JSON.stringify(cleanUrl)};
      var title = ${JSON.stringify(post.title)};
      // Reading progress bar (window scroll on a real page, not a modal scroller).
      var bar = document.getElementById('readingProgressBar');
      function updateProgress() {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 100;
        if (bar) bar.style.width = pct + '%';
      }
      window.addEventListener('scroll', updateProgress, { passive: true });
      updateProgress();
      // Save / bookmark (same localStorage key the old modal reader used).
      var savedIds = new Set(JSON.parse(localStorage.getItem('prism-saved-articles') || '[]'));
      var saveBtn = document.getElementById('bookmarkArticleBtn');
      var saveIcon = document.getElementById('bookmarkIcon');
      var saveLabel = document.getElementById('bookmarkLabel');
      var postId = ${JSON.stringify(post.slug)};
      function renderSave() {
        var saved = savedIds.has(postId);
        saveIcon.textContent = saved ? '★' : '☆';
        saveLabel.textContent = saved ? 'Saved' : 'Save';
      }
      if (saveBtn) {
        renderSave();
        saveBtn.addEventListener('click', function () {
          if (savedIds.has(postId)) savedIds.delete(postId);
          else savedIds.add(postId);
          try { localStorage.setItem('prism-saved-articles', JSON.stringify([...savedIds])); } catch (e) {}
          renderSave();
        });
      }
      // Share: copy the clean URL to the clipboard.
      var shareBtn = document.getElementById('copyShareLinkBtn');
      if (shareBtn) {
        shareBtn.addEventListener('click', async function () {
          var text = title + ' — ' + cleanUrl;
          var copied = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              copied = true;
            }
          } catch (e) {}
          if (!copied) {
            var tmp = document.createElement('input');
            tmp.value = text;
            document.body.appendChild(tmp);
            tmp.select();
            try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
            document.body.removeChild(tmp);
          }
          var original = shareBtn.textContent;
          shareBtn.textContent = copied ? 'Copied!' : 'Copy failed';
          setTimeout(function () { shareBtn.textContent = original; }, 1600);
        });
      }
    })();
  </script>

  <!-- Article ads: load the real creatives from Supabase (ad_slots),
       mirroring the blogs.js sidebar pattern. Mid-article box uses slot
       key 'blog-article-inline'; the sidebar rail uses 'blog-sidebar'.
       With no row, the honest "Reserved Ad Space" placeholders above stay.
       A creative is swapped in only when its row exists. -->
  <script type="module">
    import { fetchAdSlots } from '../../js/lib/api-helpers.js';
    // Swap one ad row into a placeholder box: raw HTML creative first,
    // otherwise an image (linked when the row carries a target URL).
    // Returns false when there is nothing to show — caller keeps the
    // honest placeholder.
    function renderAdInto(box, ad) {
      if (!box || !ad) return false;
      if (ad.html_content && ad.html_content.trim()) {
        box.innerHTML = ad.html_content;
        return true;
      }
      if (ad.image_url) {
        const img = document.createElement('img');
        img.src = ad.image_url;
        img.alt = ad.title || 'Sponsored';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.onerror = () => { img.style.display = 'none'; };
        if (ad.target_url) {
          const a = document.createElement('a');
          a.href = ad.target_url;
          a.target = '_blank';
          a.rel = 'noopener sponsored';
          a.appendChild(img);
          box.innerHTML = '';
          box.appendChild(a);
        } else {
          box.innerHTML = '';
          box.appendChild(img);
        }
        return true;
      }
      return false;
    }
    // One direct fetchAdSlots call per slot, mirroring the original
    // mid-article pattern (kept literal so the generator --check can
    // verify each slot key is fetched on every article page).
    (async () => {
      const box = document.getElementById('midArticleAdContent');
      if (!box) return;
      try {
        const { data } = await fetchAdSlots('blog-article-inline');
        const ad = Array.isArray(data) && data.length ? data[0] : null;
        if (!ad) return; // no row yet — keep the honest placeholder
        renderAdInto(box, ad);
      } catch (e) {
        console.warn('[blog] mid-article ad load failed:', e);
      }
    })();
    (async () => {
      const box = document.getElementById('blogSidebarAdContent');
      if (!box) return;
      try {
        const { data } = await fetchAdSlots('blog-sidebar');
        const ad = Array.isArray(data) && data.length ? data[0] : null;
        if (!ad) return; // no row yet — keep the honest placeholder
        renderAdInto(box, ad);
      } catch (e) {
        console.warn('[blog] sidebar ad load failed:', e);
      }
    })();
  </script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/*  Main                                                              */
/* ------------------------------------------------------------------ */

function main() {
  const meta = parseBlogMetadata();
  meta.sort((a, b) => a.sort_order - b.sort_order);
  if (meta.length !== 12) {
    throw new Error(`Expected 12 published blog posts in the migration, found ${meta.length}`);
  }

  const posts = meta.map((row) => {
    const mdxPath = join(POSTS_DIR, `${row.slug}.mdx`);
    if (!existsSync(mdxPath)) throw new Error(`Missing MDX body for slug ${row.slug}: ${mdxPath}`);
    const mdx = readFileSync(mdxPath, 'utf8');
    const fm = parseFrontmatter(mdx);
    // Split the body: main article | FAQ section | Sources section. The
    // FAQ/Sources render as their own visible sections (never inside the
    // main body HTML), so takeaways — derived from body paragraphs — can
    // never pick up FAQ answers or source lines.
    const bodyMd = mdx.startsWith('---')
      ? mdx.slice(mdx.indexOf('\n---', 3) + 4).replace(/^\n+/, '')
      : mdx;
    const { mainMd, faqMd, sourcesMd } = splitPostSections(bodyMd);
    const faq = parseFaq(faqMd);
    const sources = parseSources(sourcesMd);
    let bodyHtml = renderMarkdown(mainMd);
    // Every MDX file opens with "# <title>" — the same title the page
    // header already shows. Drop the duplicate H1 (same as the old reader).
    bodyHtml = bodyHtml.replace(/<h1>.*?<\/h1>\n?/, '');
    const plain = markdownToText(mdx);
    return {
      ...row,
      mdxTitle: fm.title || row.title,
      shortAnswer: fm.short_answer || '',
      faq,
      sources,
      howToSteps: HOWTO_SLUGS.has(row.slug) ? parseHowToSteps(mainMd, row.slug) : [],
      bodyHtml,
      wordCount: plain.split(/\s+/).filter(Boolean).length,
      takeaways: [],
    };
  });

  // Takeaways derive from each post's own rendered MAIN body only
  // (before the FAQ section), so FAQ answers / source lines never leak in.
  for (const post of posts) post.takeaways = deriveTakeaways(post.bodyHtml);

  if (CHECK_ONLY) {
    let ok = true;
    const TABLE_SLUGS = new Set([
      'wifi-7-router-buying-guide',
      'laptop-npu-explained',
      'usb-c-cable-mess',
      'e-ink-tablets-2026',
    ]);
    const fail = (slug, name) => { console.error(`FAIL ${slug}: ${name}`); ok = false; };
    for (const post of posts) {
      const file = join(OUT_DIR, post.slug, 'index.html');
      if (!existsSync(file)) { console.error(`MISSING: ${file}`); ok = false; continue; }
      const html = readFileSync(file, 'utf8');
      const cleanUrl = `${SITE_URL}/blog/${post.slug}/`;
      const count = (re) => (html.match(re) || []).length;

      // Parse every JSON-LD block on the page.
      const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      let ld = [];
      let ldParses = ldBlocks.length > 0;
      try { ld = ldBlocks.map(m => JSON.parse(m[1])); } catch (e) { ldParses = false; }
      const byType = (t) => ld.find(o => o['@type'] === t);
      if (!ldParses) fail(post.slug, 'all JSON-LD blocks parse');

      const checks = [
        ['title', html.includes(escapeHtml(post.title))],
        ['body', html.includes('editorial-prose')],
        ['canonical', html.includes(`<link rel="canonical" href="${cleanUrl}"`)],
        ['share', html.includes(encodeURIComponent(cleanUrl))],
        ['mid-article ad (exactly 1)', count(/id="midArticleAd"/g) === 1],
        ['mid-article ad slot fetch', html.includes(`fetchAdSlots('blog-article-inline')`)],
        ['sidebar ad slot fetch', html.includes(`fetchAdSlots('blog-sidebar')`)],
        ['sidebar ad content id', html.includes('id="blogSidebarAdContent"')],
        ['affiliate disclosure', html.includes('Affiliate disclosure: links on this site may be affiliate links')],
        // Short answer: present once, labelled, 40–60 words.
        ['short answer present (exactly 1 block)', count(/id="shortAnswer"/g) === 1],
        ['short answer label', html.includes('The short answer')],
        ['short answer 40–60 words', wordCountOf(post.shortAnswer) >= 40 && wordCountOf(post.shortAnswer) <= 60],
        ['short answer text on page', html.includes(escapeHtml(post.shortAnswer))],
        // FAQ: visible section, 3–5 Q&As, matching FAQPage JSON-LD.
        ['FAQ section present (exactly 1)', count(/id="faq"/g) === 1],
        ['FAQ 3–5 Q&As', post.faq.length >= 3 && post.faq.length <= 5],
        ['FAQ questions on page', post.faq.every(qa => html.includes(escapeHtml(qa.question)))],
        ['FAQPage JSON-LD present', !!byType('FAQPage')],
        ['FAQPage matches visible FAQ', (() => {
          const faqLd = byType('FAQPage');
          if (!faqLd || !Array.isArray(faqLd.mainEntity)) return false;
          if (faqLd.mainEntity.length !== post.faq.length) return false;
          return post.faq.every((qa, i) =>
            faqLd.mainEntity[i].name === qa.question &&
            faqLd.mainEntity[i].acceptedAnswer &&
            faqLd.mainEntity[i].acceptedAnswer.text === qa.answer);
        })()],
        // Sources: visible section, 2–4 links, new-tab + rel="noopener".
        ['sources section present (exactly 1)', count(/id="sources"/g) === 1],
        ['sources 2–4 links', post.sources.length >= 2 && post.sources.length <= 4],
        ['sources links new-tab noopener', post.sources.every(s =>
          html.includes(`href="${escapeHtml(s.url)}" target="_blank" rel="noopener"`))],
        // BreadcrumbList: Home › Blogs › Article.
        ['BreadcrumbList present', !!byType('BreadcrumbList')],
        ['BreadcrumbList 3 items ending at article', (() => {
          const bc = byType('BreadcrumbList');
          if (!bc || !Array.isArray(bc.itemListElement) || bc.itemListElement.length !== 3) return false;
          return bc.itemListElement[0].item === `${SITE_URL}/` &&
            bc.itemListElement[1].item === `${SITE_URL}/blogs.html` &&
            bc.itemListElement[2].item === cleanUrl;
        })()],
        // HowTo: only on the 3 step-guides, steps from the article's H2s.
        ['HowTo only on step-guides', HOWTO_SLUGS.has(post.slug) ? !!byType('HowTo') : !byType('HowTo')],
        ['HowTo steps match article H2s', (() => {
          const howto = byType('HowTo');
          if (!HOWTO_SLUGS.has(post.slug)) return !howto;
          if (!howto || !Array.isArray(howto.step) || !howto.step.length) return false;
          return howto.step.every((s, i) => s.name === post.howToSteps[i].name && s.text === post.howToSteps[i].text);
        })()],
        // Dates: published stays 2026-12-07, modified is the 2026-12-08 edit.
        ['Article datePublished 2026-12-07', byType('Article')?.datePublished === '2026-12-07'],
        ['Article dateModified 2026-12-08', byType('Article')?.dateModified === DATE_MODIFIED],
        ['article:modified_time meta', html.includes(`<meta property="article:modified_time" content="${DATE_MODIFIED}"`)],
        // Tables: <table> only on the 4 table posts.
        ['table only on table posts', TABLE_SLUGS.has(post.slug) ? count(/<table>/g) === 1 : count(/<table>/g) === 0],
        // Takeaways: no FAQ answer / source text leaked in.
        ['takeaways free of FAQ/source text', (() => {
          const m = html.match(/Essay Summary[\s\S]*?<\/ul>/);
          if (!m) return false;
          const block = m[0];
          return post.faq.every(qa => !block.includes(escapeHtml(qa.answer.slice(0, 40)))) &&
            post.sources.every(s => !block.includes(escapeHtml(s.label)));
        })()],
        // Word count sanity (rule book: 1,100–1,250 body words; allow margin
        // for frontmatter/FAQ/sources counted in the total).
        ['word count 1000–1600', post.wordCount >= 1000 && post.wordCount <= 1600],
      ];
      for (const [name, passed] of checks) {
        if (!passed) fail(post.slug, name);
      }
      console.log(`ok: blog/${post.slug}/ (${post.wordCount} words, FAQ ${post.faq.length}, sources ${post.sources.length}${byType('HowTo') ? ', HowTo' : ''})`);
    }
    if (!ok) process.exit(1);
    console.log(`CHECK OK: ${posts.length} pages`);
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const n = posts.length;
  posts.forEach((post, idx) => {
    const prev = idx > 0 ? posts[idx - 1] : null;
    const next = idx < n - 1 ? posts[idx + 1] : null;
    // Recommended: the next 3 posts by sort_order, wrapping around.
    const recommended = [1, 2, 3].map(k => posts[(idx + k) % n]);
    const dir = join(OUT_DIR, post.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), renderPage(post, prev, next, recommended), 'utf8');
    console.log(`wrote blog/${post.slug}/index.html (${post.wordCount} words, prev=${prev ? prev.slug : '—'}, next=${next ? next.slug : '—'})`);
  });

  // Remove stale generated pages for slugs no longer in the 12 real posts.
  if (existsSync(OUT_DIR)) {
    for (const entry of readdirSync(OUT_DIR, { withFileTypes: true })) {
      if (entry.isDirectory() && !posts.some(p => p.slug === entry.name)) {
        console.warn(`stale generated dir left in place (not deleted): blog/${entry.name}/`);
      }
    }
  }
  console.log(`DONE: ${posts.length} pages generated in blog/`);
}

main();
