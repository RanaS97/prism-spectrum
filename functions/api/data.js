/**
 * Same-origin, read-only data API for Honest Tech Finds.
 *
 * This is deliberately NOT a proxy: the only accepted requests are the
 * fixed resources below, with a small validated parameter set. Table names,
 * columns, filters and ordering are chosen here, never by the visitor.
 *
 * Cache behaviour (per Cloudflare data centre):
 *   - 0-60s:    serve the edge copy
 *   - 60s-24h:  serve the edge copy immediately and refresh it in the
 *               background (stale-while-revalidate). If Supabase is down,
 *               the last real response remains available (stale-if-error).
 *   - no copy:  one Supabase request, then cache the real response,
 *               including a successful empty array.
 *
 * SUPABASE_URL and SUPABASE_ANON_KEY come from Pages environment variables.
 * No credential value is present in this file or in any response/log.
 */

const FRESH_MS = 60_000;
const STALE_MS = 24 * 60 * 60_000;
const UPSTREAM_PAGE = 1000;
const MAX_COMPLETE_ROWS = 50_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const AD_SLOTS = new Set([
  'blog-sidebar',
  'blog-grid-inline',
  'blog-article-inline',
  'product-detail-sidebar',
]);

const COLUMNS = {
  products: 'id,title,code,seo_title,seo_description,category,description,short_desc,image_url,gallery_images,price,buy_url,reel_url,specs,pros,cons,row_group,sort_order,is_active',
  featuredProducts: 'id,title,code,category,image_url,row_group,sort_order',
  categories: 'id,name,slug,emoji,gradient_from,gradient_to,product_count,sort_order,is_active',
  blogPosts: 'id,title,subtitle,category,slug,author,trending_rank,seo_title,seo_description,excerpt,cover_image_url,github_content_path,github_repo,sort_order,is_trending,is_published,published_at',
  blogCategories: 'id,name,slug,emoji,sort_order,is_active',
  adSlots: 'id,slot_key,title,image_url,target_url,html_content,is_active,start_at,end_at',
  notifications: 'id,type,title,message,target_url,image_url,is_read,is_dismissed,priority,expires_at,created_at',
};

const refreshes = new Map();

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function onlyParams(params, allowed) {
  for (const key of params.keys()) {
    if (!allowed.has(key)) throw new RequestError(400, `Unsupported parameter: ${key}`);
  }
}

function boolParam(params, name, fallback) {
  const value = params.get(name);
  if (value === null) return fallback;
  if (value !== '0' && value !== '1') throw new RequestError(400, `${name} must be 0 or 1`);
  return value === '1';
}

function intParam(params, name, { min, max, fallback = null }) {
  const value = params.get(name);
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) throw new RequestError(400, `${name} must be an integer`);
  const number = Number(value);
  if (number < min || number > max) throw new RequestError(400, `${name} is out of range`);
  return number;
}

function textParam(params, name, max = 100) {
  const value = params.get(name);
  if (value === null || value === '') return null;
  if (value.length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new RequestError(400, `${name} is invalid`);
  }
  return value;
}

function orderParam(params, allowed) {
  const value = params.get('order') || 'sort_order';
  if (!allowed.has(value)) throw new RequestError(400, 'Unsupported order');
  return value;
}

function query(table, columns, entries = [], options = {}) {
  const params = new URLSearchParams({ select: columns });
  for (const [key, value] of entries) {
    if (value !== null && value !== undefined) params.append(key, String(value));
  }
  return { table, params, limit: options.limit ?? null, single: Boolean(options.single) };
}

/**
 * Validate a public request and return both its canonical cache parameters
 * and a function that builds the fixed upstream query at refresh time.
 * Time-based ad/notification filters are built at refresh time, while the
 * cache key stays stable.
 */
function planRequest(params) {
  const resource = params.get('resource');
  const canonical = new URLSearchParams();

  if (resource === 'products') {
    onlyParams(params, new Set(['resource', 'category', 'active', 'order', 'limit']));
    const category = textParam(params, 'category');
    const active = boolParam(params, 'active', true);
    const order = orderParam(params, new Set(['sort_order', 'created_at', 'title']));
    const limit = intParam(params, 'limit', { min: 1, max: MAX_COMPLETE_ROWS });
    canonical.set('resource', resource);
    if (category) canonical.set('category', category);
    canonical.set('active', active ? '1' : '0');
    canonical.set('order', order);
    if (limit) canonical.set('limit', String(limit));
    return {
      canonical,
      build: () => query('products', COLUMNS.products, [
        ['order', `${order}.asc,id.asc`],
        active ? ['is_active', 'eq.true'] : null,
        category ? ['category', `eq.${category}`] : null,
      ].filter(Boolean), { limit }),
    };
  }

  if (resource === 'featured-products') {
    onlyParams(params, new Set(['resource']));
    canonical.set('resource', resource);
    // The marquee renders row 1 slice(0,8) and row 2 slice(8,16), after
    // sorting by row_group then sort_order. Ask Postgres for exactly that.
    return {
      canonical,
      build: () => query('products', COLUMNS.featuredProducts, [
        ['is_active', 'eq.true'],
        ['row_group', 'in.(1,2)'],
        ['order', 'row_group.asc,sort_order.asc,id.asc'],
      ], { limit: 16 }),
    };
  }

  if (resource === 'categories' || resource === 'blog-categories') {
    onlyParams(params, new Set(['resource']));
    canonical.set('resource', resource);
    const isBlog = resource === 'blog-categories';
    return {
      canonical,
      build: () => query(
        isBlog ? 'blog_categories' : 'categories',
        isBlog ? COLUMNS.blogCategories : COLUMNS.categories,
        [['is_active', 'eq.true'], ['order', 'sort_order.asc,id.asc']],
      ),
    };
  }

  if (resource === 'blog-posts') {
    onlyParams(params, new Set(['resource', 'published', 'trending', 'category', 'order']));
    const published = boolParam(params, 'published', true);
    const trending = boolParam(params, 'trending', false);
    const category = textParam(params, 'category');
    const order = orderParam(params, new Set(['sort_order', 'published_at', 'title']));
    canonical.set('resource', resource);
    canonical.set('published', published ? '1' : '0');
    canonical.set('trending', trending ? '1' : '0');
    if (category) canonical.set('category', category);
    canonical.set('order', trending ? 'trending' : order);
    return {
      canonical,
      build: () => query('blog_posts', COLUMNS.blogPosts, [
        ['order', trending
          ? 'trending_rank.desc,published_at.desc,id.asc'
          : `${order}.asc,id.asc`],
        published ? ['is_published', 'eq.true'] : null,
        trending ? ['is_trending', 'eq.true'] : null,
        category ? ['category', `eq.${category}`] : null,
      ].filter(Boolean), { limit: trending ? 24 : null }),
    };
  }

  if (resource === 'product') {
    onlyParams(params, new Set(['resource', 'id']));
    const id = textParam(params, 'id', 36);
    if (!id || !UUID.test(id)) throw new RequestError(400, 'A valid product id is required');
    canonical.set('resource', resource);
    canonical.set('id', id.toLowerCase());
    return {
      canonical,
      build: () => query('products', COLUMNS.products, [['id', `eq.${id}`]], { limit: 1, single: true }),
    };
  }

  if (resource === 'blog-post') {
    onlyParams(params, new Set(['resource', 'slug']));
    const slug = textParam(params, 'slug', 160);
    if (!slug || !SLUG.test(slug)) throw new RequestError(400, 'A valid slug is required');
    canonical.set('resource', resource);
    canonical.set('slug', slug);
    return {
      canonical,
      build: () => query('blog_posts', COLUMNS.blogPosts, [
        ['slug', `eq.${slug}`],
        ['is_published', 'eq.true'],
      ], { limit: 1, single: true }),
    };
  }

  if (resource === 'ad-slots') {
    onlyParams(params, new Set(['resource', 'slot', 'active']));
    const slot = textParam(params, 'slot', 60);
    const active = boolParam(params, 'active', true);
    if (!slot || !AD_SLOTS.has(slot)) throw new RequestError(400, 'Unsupported ad slot');
    canonical.set('resource', resource);
    canonical.set('slot', slot);
    canonical.set('active', active ? '1' : '0');
    return {
      canonical,
      build: () => {
        const entries = [['slot_key', `eq.${slot}`]];
        if (active) {
          const now = new Date().toISOString();
          entries.push(
            ['is_active', 'eq.true'],
            ['or', `(start_at.is.null,start_at.lte.${now})`],
            ['or', `(end_at.is.null,end_at.gte.${now})`],
          );
        }
        return query('ad_slots', COLUMNS.adSlots, entries, { limit: 1 });
      },
    };
  }

  if (resource === 'notifications') {
    onlyParams(params, new Set(['resource', 'limit', 'unread', 'excludeDismissed']));
    const limit = intParam(params, 'limit', { min: 1, max: 50, fallback: 10 });
    const unread = boolParam(params, 'unread', false);
    const excludeDismissed = boolParam(params, 'excludeDismissed', true);
    canonical.set('resource', resource);
    canonical.set('limit', String(limit));
    canonical.set('unread', unread ? '1' : '0');
    canonical.set('excludeDismissed', excludeDismissed ? '1' : '0');
    return {
      canonical,
      build: () => {
        const now = new Date().toISOString();
        return query('notifications', COLUMNS.notifications, [
          ['order', 'created_at.desc,id.asc'],
          unread ? ['is_read', 'eq.false'] : null,
          excludeDismissed ? ['is_dismissed', 'eq.false'] : null,
          ['or', `(expires_at.is.null,expires_at.gte.${now})`],
        ].filter(Boolean), { limit });
      },
    };
  }

  if (resource === 'product-detail') {
    onlyParams(params, new Set(['resource', 'code']));
    const code = textParam(params, 'code', 100);
    if (!code) throw new RequestError(400, 'A product code is required');
    canonical.set('resource', resource);
    canonical.set('code', code.toLowerCase());
    return { canonical, productDetailCode: code };
  }

  throw new RequestError(404, 'Unknown data resource');
}

async function fetchUpstream(env, table, params) {
  const base = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = env.SUPABASE_ANON_KEY;
  if (!base || !key) throw new Error('Data service is not configured');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${base}/rest/v1/${table}?${params}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        Prefer: 'count=exact',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    const text = await response.text();
    if (!text.trimStart().startsWith('[')) throw new Error('Supabase returned invalid JSON');
    const range = response.headers.get('content-range') || '';
    const totalText = range.split('/').at(-1);
    const total = /^\d+$/.test(totalText || '') ? Number(totalText) : null;
    return { text, total };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchQueryBody(env, spec) {
  const wanted = spec.limit;
  const firstParams = new URLSearchParams(spec.params);
  firstParams.set('limit', String(Math.min(wanted || UPSTREAM_PAGE, UPSTREAM_PAGE)));
  firstParams.set('offset', '0');
  const first = await fetchUpstream(env, spec.table, firstParams);

  if (spec.single) {
    const rows = JSON.parse(first.text);
    return JSON.stringify({ data: rows[0] || null });
  }

  const available = first.total;
  const target = wanted ? Math.min(wanted, available ?? wanted) : available;
  if (target === null) {
    // PostgREST normally supplies Content-Range because count=exact was
    // requested. Without it, only trust a short first page; never silently
    // present a possibly truncated complete catalog/archive as complete.
    const rows = JSON.parse(first.text);
    if (rows.length < Math.min(wanted || UPSTREAM_PAGE, UPSTREAM_PAGE)) {
      return `{"data":${first.text}}`;
    }
    throw new Error('Supabase did not report a row count');
  }
  if (!wanted && target > MAX_COMPLETE_ROWS) {
    throw new Error('Complete data set exceeds the safe edge-cache size; pagination is required');
  }
  if (target <= UPSTREAM_PAGE) return `{"data":${first.text}}`;

  // Complete catalog/archive, assembled at the edge in 1,000-row pages.
  // This avoids PostgREST's usual 1,000-row ceiling becoming silent data loss.
  const rows = JSON.parse(first.text);
  for (let offset = UPSTREAM_PAGE; offset < target; offset += UPSTREAM_PAGE) {
    const params = new URLSearchParams(spec.params);
    params.set('limit', String(Math.min(UPSTREAM_PAGE, target - offset)));
    params.set('offset', String(offset));
    const page = await fetchUpstream(env, spec.table, params);
    rows.push(...JSON.parse(page.text));
  }
  return JSON.stringify({ data: rows });
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

async function fetchRows(env, spec) {
  return JSON.parse(await fetchQueryBody(env, spec)).data;
}

async function fetchProductDetail(env, code) {
  let rows = await fetchRows(env, query('products', COLUMNS.products, [
    ['code', `ilike.${escapeLike(code)}`],
    ['order', 'sort_order.asc,id.asc'],
  ], { limit: 1 }));
  if (!rows.length && UUID.test(code)) {
    rows = await fetchRows(env, query('products', COLUMNS.products, [
      ['id', `eq.${code}`],
    ], { limit: 1 }));
  }
  const product = rows[0] || null;
  if (!product) return JSON.stringify({ data: { product: null, products: [] } });

  // The detail UI needs only: first two other products (gallery peers),
  // up to four same-category related products, and up to four others.
  const [peers, sameCategory, others] = await Promise.all([
    fetchRows(env, query('products', COLUMNS.products, [
      ['id', `neq.${product.id}`],
      ['order', 'sort_order.asc,id.asc'],
    ], { limit: 2 })),
    fetchRows(env, query('products', COLUMNS.products, [
      ['id', `neq.${product.id}`],
      ['category', `eq.${product.category}`],
      ['order', 'sort_order.asc,id.asc'],
    ], { limit: 4 })),
    fetchRows(env, query('products', COLUMNS.products, [
      ['id', `neq.${product.id}`],
      ['category', `neq.${product.category}`],
      ['order', 'sort_order.asc,id.asc'],
    ], { limit: 4 })),
  ]);

  const products = [];
  const seen = new Set();
  for (const row of [product, ...peers, ...sameCategory, ...others]) {
    if (row && !seen.has(row.id)) {
      seen.add(row.id);
      products.push(row);
    }
  }
  return JSON.stringify({ data: { product, products } });
}

function clientResponse(body, cacheState) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Browsers may reuse this for a minute; after that the edge copy is
      // still immediately available while it refreshes in the background.
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=86400, stale-if-error=86400',
      'X-HTF-Cache': cacheState,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function storedResponse(body) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Internal Cache API copy only; age is judged from X-HTF-Stored-At.
      'Cache-Control': 'public, max-age=86400',
      'X-HTF-Stored-At': String(Date.now()),
    },
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8', Allow: 'GET', 'Cache-Control': 'no-store' },
    });
  }

  let plan;
  try {
    plan = planRequest(new URL(request.url).searchParams);
  } catch (err) {
    const status = err instanceof RequestError ? err.status : 400;
    return new Response(JSON.stringify({ error: err.message || 'Bad request' }), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const url = new URL(request.url);
  const cacheKey = new Request(`${url.origin}/api/data?${plan.canonical}`, { method: 'GET' });
  const cache = caches.default;

  const refresh = () => {
    const key = cacheKey.url;
    if (!refreshes.has(key)) {
      refreshes.set(key, (async () => {
        const body = plan.productDetailCode
          ? await fetchProductDetail(env, plan.productDetailCode)
          : await fetchQueryBody(env, plan.build());
        await cache.put(cacheKey, storedResponse(body));
        return body;
      })().finally(() => refreshes.delete(key)));
    }
    return refreshes.get(key);
  };

  const cached = await cache.match(cacheKey);
  if (cached) {
    const storedAt = Number(cached.headers.get('x-htf-stored-at'));
    const age = Date.now() - storedAt;
    if (Number.isFinite(storedAt) && age >= 0 && age <= STALE_MS) {
      const body = await cached.text();
      if (age <= FRESH_MS) return clientResponse(body, 'HIT');
      // Serve now, refresh once per isolate in the background. A failed
      // refresh leaves this last real copy untouched.
      context.waitUntil(refresh().catch(() => {}));
      return clientResponse(body, 'STALE');
    }
  }

  try {
    return clientResponse(await refresh(), 'MISS');
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Data service temporarily unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
}
