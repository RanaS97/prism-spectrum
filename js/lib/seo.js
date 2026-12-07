/**
 * =============================================================================
 * SEO HELPER — Dynamic page titles + meta descriptions (classic script)
 * =============================================================================
 * Loaded as a plain <script> (no modules), exposes window.PrismSeo.
 * Used by the product detail page and the blog reader so each product /
 * article gets its own title, description and canonical URL for search
 * engines and answer engines. Values come from Supabase when present
 * (seo_title / seo_description columns) and fall back to the plain
 * title / excerpt, so nothing is ever empty.
 * =============================================================================
 */
(function () {
  var SITE = 'https://prism-spectrum-1wd.pages.dev';
  var DEFAULT_TITLE = document.title;
  var DEFAULT_DESC = '';
  var descEl = document.querySelector('meta[name="description"]');
  if (descEl) DEFAULT_DESC = descEl.getAttribute('content') || '';

  function setMetaByName(name, content) {
    if (!content) return;
    var el = document.querySelector('meta[name="' + name + '"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }

  function setMetaByProperty(prop, content) {
    if (!content) return;
    var el = document.querySelector('meta[property="' + prop + '"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('property', prop);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }

  function setCanonical(href) {
    if (!href) return;
    var el = document.querySelector('link[rel="canonical"]');
    if (!el) {
      el = document.createElement('link');
      el.setAttribute('rel', 'canonical');
      document.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }

  function applySeo(opts) {
    if (opts.title) {
      document.title = opts.title;
      setMetaByProperty('og:title', opts.title);
      setMetaByName('twitter:title', opts.title);
    }
    if (opts.description) {
      setMetaByName('description', opts.description);
      setMetaByProperty('og:description', opts.description);
      setMetaByName('twitter:description', opts.description);
    }
    if (opts.canonical) {
      setCanonical(opts.canonical);
      setMetaByProperty('og:url', opts.canonical);
    }
    if (opts.image) {
      setMetaByProperty('og:image', opts.image);
      setMetaByName('twitter:image', opts.image);
    }
    if (opts.type) setMetaByProperty('og:type', opts.type);
  }

  function resetSeo() {
    document.title = DEFAULT_TITLE;
    if (DEFAULT_DESC) setMetaByName('description', DEFAULT_DESC);
  }

  window.PrismSeo = {
    apply: applySeo,
    reset: resetSeo,
    siteUrl: SITE,

    /** Product detail page: title + description + canonical from the DB row. */
    productSeo: function (product) {
      if (!product) return;
      var title = product.seoTitle || product.seo_title ||
        (product.name + (product.code ? ' (' + product.code + ')' : '') + ' | Honest Tech Finds');
      var desc = product.seoDescription || product.seo_description ||
        product.shortDesc || product.short_desc || product.description || '';
      applySeo({
        title: title,
        description: String(desc).slice(0, 160),
        canonical: SITE + '/products.html?id=' + encodeURIComponent(product.code || product.id || product.name),
        image: product.image || product.image_url || '',
        type: 'product'
      });
    },

    /** Blog reader: title + description + canonical from the DB row. */
    blogSeo: function (post) {
      if (!post) return;
      var title = post.seoTitle || post.seo_title ||
        (post.title + ' | Honest Tech Finds Blog');
      var desc = post.seoDescription || post.seo_description ||
        post.excerpt || post.pullQuote || post.subtitle || '';
      var slug = post.slug || post.id || '';
      applySeo({
        title: title,
        description: String(desc).slice(0, 160),
        canonical: slug ? SITE + '/blogs.html?slug=' + encodeURIComponent(slug) : '',
        image: post.coverImage || post.cover_image_url || '',
        type: 'article'
      });
    }
  };
})();
