/**
 * =============================================================================
 * MARKDOWN — Safe Markdown → HTML renderer (dependency-free)
 * =============================================================================
 * Renders the blog MDX bodies fetched from the owner's GitHub repo.
 *
 * SECURITY MODEL — trust boundary:
 * - MDX files live in the owner's own GitHub repo (RanaS97/prism-spectrum,
 *   posts/*.mdx). Only the repo owner can change them, so they are treated
 *   as owner-controlled content, not user input.
 * - Even so, this renderer NEVER passes raw file text to innerHTML. All
 *   HTML is escaped first, then a small allow-list of Markdown constructs
 *   (headings, bold, italic, code, links, images, lists, quotes) is applied
 *   to the escaped text. Raw HTML tags in the source are shown as text.
 * - Link/image URLs are allow-listed to http(s), mailto and site-relative
 *   paths only; `javascript:` / `data:` / `vbscript:` URLs are dropped.
 *
 * Supports: #/##/### headings, **bold**, *italic*, `code`, ``` fences,
 * [text](url), ![alt](url), -/* unordered lists, 1. ordered lists,
 * > blockquotes, --- rules, paragraphs.
 * =============================================================================
 */

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Allow only safe link/image destinations. Returns '' when unsafe. */
export function safeUrl(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  // Site-relative paths (images, pages) are fine.
  if (u.startsWith('/') || u.startsWith('./') || u.startsWith('../') || u.startsWith('#')) return u;
  // Absolute URLs: http(s) and mailto only.
  if (/^(https?:|mailto:)/i.test(u) && !/[\s<>"']/.test(u)) return u;
  return '';
}

function renderInline(text) {
  // text is already HTML-escaped here.
  let out = text;
  // Images: ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (m, alt, url) => {
    const safe = safeUrl(url);
    if (!safe) return escapeHtml(alt);
    return `<img src="${safe}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.style.display='none';" />`;
  });
  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (m, label, url) => {
    const safe = safeUrl(url);
    if (!safe) return label;
    const external = /^https?:/i.test(safe);
    return `<a href="${safe}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  // Inline code (before bold/italic so markers inside code are kept literal)
  const codeSpans = [];
  out = out.replace(/`([^`]+)`/g, (m, code) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });
  // Bold + italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/\u0000(\d+)\u0000/g, (m, i) => codeSpans[Number(i)]);
  return out;
}

/**
 * Render Markdown/MDX text to sanitized HTML.
 * Frontmatter (--- YAML --- at the very top) is stripped, not rendered.
 */
export function renderMarkdown(src) {
  let text = String(src || '').replace(/\r\n?/g, '\n');
  // Strip leading frontmatter block.
  if (text.startsWith('---')) {
    const end = text.indexOf('\n---', 3);
    if (end !== -1) text = text.slice(end + 4).replace(/^\n+/, '');
  }

  // Extract fenced code blocks first so their contents are never parsed.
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

    // Fenced code placeholder
    const fenceMatch = trimmed.match(/^\u0001(\d+)\u0001$/);
    if (fenceMatch) {
      html.push(fences[Number(fenceMatch[1])]);
      i += 1;
      continue;
    }

    // Headings
    const h = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      html.push(`<h${level}>${renderInline(escapeHtml(h[2]))}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      html.push('<hr />');
      i += 1;
      continue;
    }

    // Blockquote (consecutive > lines)
    if (trimmed.startsWith('&gt;') || trimmed.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote><p>${renderInline(escapeHtml(buf.join(' ')))}</p></blockquote>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(renderInline(escapeHtml(lines[i].trim().replace(/^[-*]\s+/, ''))));
        i += 1;
      }
      html.push(`<ul>${items.map(it => `<li>${it}</li>`).join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(renderInline(escapeHtml(lines[i].trim().replace(/^\d+[.)]\s+/, ''))));
        i += 1;
      }
      html.push(`<ol>${items.map(it => `<li>${it}</li>`).join('')}</ol>`);
      continue;
    }

    // Paragraph (consecutive non-blank, non-special lines)
    const buf = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t) break;
      if (/^(#{1,3}\s|[-*]\s|\d+[.)]\s|>|```|---|___|\*\*\*)/.test(t)) break;
      if (/^\u0001\d+\u0001$/.test(t)) break;
      buf.push(t);
      i += 1;
    }
    flushPara(buf);
  }

  return html.join('\n');
}

/** Plain-text version of Markdown (for takeaways / pull quotes). */
export function markdownToText(src) {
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

export default { renderMarkdown, markdownToText, safeUrl };
