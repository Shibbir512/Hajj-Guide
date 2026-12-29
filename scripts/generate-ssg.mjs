import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_PATH = path.join(ROOT_DIR, 'src', 'data', 'fatwas_data.json');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');

const SITE_URL = 'https://fatwa-alkawsar.netlify.app';
// Stable date for static/collection pages (only bump when taxonomy/content schema changes)
const COLLECTION_LASTMOD = '2026-12-29';

const CATEGORY_LIST = [
  { slug: 'namaz', name: 'নামায', description: 'ফরজ, জামাত, কসর, মুসাফির ও জানাযা সংক্রান্ত ফতোয়া' },
  { slug: 'business-transactions', name: 'ব্যবসা ও লেনদেন', description: 'বেচাকেনা, চুক্তি, চাকরি ও ঋণ সংক্রান্ত ফতোয়া' },
  { slug: 'purity', name: 'পবিত্রতা', description: 'ওযু, গোসল, তায়াম্মুম ও তাহারাত বিষয়ক ফতোয়া' },
  { slug: 'marriage-divorce', name: 'বিবাহ ও তালাক', description: 'নিকাহ, দেনমোহর, ভরণপোষণ ও দাম্পত্য মাসায়েল' },
  { slug: 'zakat-charity', name: 'যাকাত ও দান', description: 'নিসাব, সদকাতুল ফিতর ও নফল সদকা সংক্রান্ত ফতোয়া' },
  { slug: 'hajj-umrah', name: 'হজ্ব ও ওমরাহ', description: 'ইহরাম, তাওয়াফ, সায়ী ও যিয়ারত বিষয়ক ফতোয়া' },
  { slug: 'roza-fasting', name: 'রোজা', description: 'সিয়াম, সেহরি, ইফতার ও তারাবীহ বিষয়ক ফতোয়া' },
  { slug: 'qurbani-aqiqah', name: 'কুরবানী ও আকীকা', description: 'পশু নির্বাচন, জবাই ও গোশত বণ্টন বিষয়ক মাসায়েল' },
  { slug: 'miscellaneous', name: 'বিবিধ (অন্যান্য)', description: 'সমসাময়িক বিষয় ও বিবিধ শরয়ী জিজ্ঞাসা' },
  { slug: 'halal-haram', name: 'হালাল-হারাম ও অন্যান্য', description: 'খাবার, পোশাক ও হালাল উপার্জন বিষয়ক বিধান' },
  { slug: 'inheritance', name: 'মিরাস ও বণ্টন', description: 'উত্তরাধিকার সম্পত্তি ও ফারায়েজ বণ্টন' },
  { slug: 'dua-amal', name: 'দোয়া ও আমল', description: 'মাসনূন দোয়া, জিকির ও ফজিলতপূর্ণ আমল' },
  { slug: 'adab-akhlaq', name: 'আদব ও আখলাক', description: 'ইসলামী শিষ্টাচার, সালাম ও নৈতিক আচরণ' },
  { slug: 'history-seerah', name: 'ইতিহাস ও সীরাত', description: 'নবী-রাসূল ও ঐতিহাসিক ঘটনা বিষয়ক আলোচনা' },
  { slug: 'iman-aqeedah', name: 'ঈমান ও আকীদা', description: 'তাওহীদ, রিসালাত, আকীদা ও বিশ্বাস বিষয়ক ফতোয়া' },
];

const CATEGORY_TO_SLUG = new Map(CATEGORY_LIST.map((c) => [c.name, c.slug]));

function toBengaliNumber(num) {
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num)
    .split('')
    .map((d) => bnDigits[parseInt(d, 10)] ?? d)
    .join('');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

/**
 * Word-boundary truncation so Bengali titles/descriptions never cut mid-word.
 */
function truncateWords(str, maxLen) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[।,;:\-–—]+$/g, '').trim() + '...';
}

/**
 * Clean sentence-first headline for anchor text in noscript lists (avoids ugly `...` mid-sentence truncation).
 */
function cleanAnchorText(str, maxLen = 140) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  // Prefer ending at a complete sentence boundary (`।` or `?`) within maxLen
  const sliced = clean.slice(0, maxLen);
  const lastDanda = Math.max(sliced.lastIndexOf('।'), sliced.lastIndexOf('?'));
  if (lastDanda >= 35) {
    return sliced.slice(0, lastDanda + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > 30 ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[।,;:\-–—]+$/g, '').trim();
}

function extractFatwaId(link) {
  const parts = String(link || '')
    .split('/')
    .filter(Boolean);
  return parts[parts.length - 1] || '';
}

/**
 * Derive a stable YYYY-MM-01 lastmod date from each fatwa's Year/Month fields
 * so rebuilds do not stamp today's date onto all 5,275 unchanged URLs.
 */
function deriveFatwaLastmod(yearRaw, monthRaw) {
  const y = parseInt(String(yearRaw || '').trim(), 10);
  const m = parseInt(String(monthRaw || '').trim(), 10);
  if (Number.isFinite(y) && y >= 2000 && y <= 2030) {
    const mm = Number.isFinite(m) && m >= 1 && m <= 12 ? String(m).padStart(2, '0') : '01';
    return `${y}-${mm}-01`;
  }
  return COLLECTION_LASTMOD;
}

function buildPageHtml(template, {
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  jsonLd,
  noscriptBody,
  preloadedFatwa = null,
}) {
  const safeTitle = escapeAttr(title);
  const safeDesc = escapeAttr(description);
  const safeUrl = escapeAttr(canonicalUrl);

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`);
  html = html.replace(/<meta name="title" content="[^"]*"\s*\/?>/, () => `<meta name="title" content="${safeTitle}" />`);
  html = html.replace(/<meta name="description" content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${safeDesc}" />`);
  html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, () => `<link rel="canonical" href="${safeUrl}" />`);

  html = html.replace(/<meta property="og:type" content="[^"]*"\s*\/?>/, () => `<meta property="og:type" content="${ogType}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, () => `<meta property="og:url" content="${safeUrl}" />`);
  html = html.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, () => `<meta property="og:title" content="${safeTitle}" />`);
  html = html.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, () => `<meta property="og:description" content="${safeDesc}" />`);

  html = html.replace(/<meta property="twitter:url" content="[^"]*"\s*\/?>/, () => `<meta property="twitter:url" content="${safeUrl}" />`);
  html = html.replace(/<meta property="twitter:title" content="[^"]*"\s*\/?>/, () => `<meta property="twitter:title" content="${safeTitle}" />`);
  html = html.replace(/<meta property="twitter:description" content="[^"]*"\s*\/?>/, () => `<meta property="twitter:description" content="${safeDesc}" />`);

  if (jsonLd) {
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      () => `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`
    );
  }

  if (noscriptBody) {
    html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript>${noscriptBody}</noscript>`);
  } else {
    html = html.replace('<!-- SSG_NOSCRIPT -->', () => '');
  }

  const preloadTag = preloadedFatwa
    ? `<script id="__PRELOADED_FATWA__" type="application/json">${safeJsonLd(preloadedFatwa)}</script>`
    : '';

  html = html.replace('<!-- SSG_PRELOAD -->', () => preloadTag);
  return html;
}

async function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(`Built template not found at ${TEMPLATE_PATH}. Run vite build first.`);
  }

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  const rawData = JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));

  const byCategory = new Map();
  const byCatSub = new Map();
  for (const cat of CATEGORY_LIST) {
    byCategory.set(cat.name, []);
  }

  const normalizedItems = [];
  for (const item of rawData) {
    const id = extractFatwaId(item.Link);
    if (!id) continue;
    const category = (item.Category || 'বিবিধ (অন্যান্য)').trim();
    const subcategory = (item.Subcategory || 'সাধারণ').trim();
    const questionText = stripHtml(item.Question);
    const answerText = stripHtml(item.Answer);
    const entry = {
      ...item,
      id,
      Category: category,
      Subcategory: subcategory,
      questionText,
      answerText,
      catSlug: CATEGORY_TO_SLUG.get(category) || 'miscellaneous',
      lastmod: deriveFatwaLastmod(item.Year, item.Month),
    };
    normalizedItems.push(entry);

    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(entry);

    const csKey = `${category}|||${subcategory}`;
    if (!byCatSub.has(csKey)) byCatSub.set(csKey, []);
    byCatSub.get(csKey).push(entry);
  }

  const sitemapUrls = [];

  // Compute stable global latest lastmod from actual fatwa dates
  const latestLastmod = normalizedItems.reduce(
    (maxDate, item) => (item.lastmod > maxDate ? item.lastmod : maxDate),
    COLLECTION_LASTMOD
  );

  // 1. Update Homepage (dist/index.html)
  const homeCategoryLinks = CATEGORY_LIST.map((cat) => {
    const count = byCategory.get(cat.name)?.length || 0;
    return `<li><a href="/category/${cat.slug}/">${escapeAttr(cat.name)} (${toBengaliNumber(count)} টি ফতোয়া)</a></li>`;
  }).join('');

  // Show the LATEST 30 fatwas (newest-first) so crawlers discover new fatwas immediately from homepage
  const featuredFatwaLinks = [...normalizedItems]
    .slice(-30)
    .reverse()
    .map((f) => `<li><a href="/fatwa/${f.id}/">${escapeAttr(cleanAnchorText(f.questionText, 160))}</a></li>`)
    .join('');

  const homeNoscript = `
    <div class="noscript-container">
      <h1>মাসিক আল কাউসারের ফতোয়া | বিষয়ভিত্তিক ফতোয়া ও মাসায়েল ভাণ্ডার</h1>
      <p>মাসিক আল কাউসারের ${toBengaliNumber(normalizedItems.length)}টি নির্বাচিত জীবনঘনিষ্ঠ ফতোয়া ও প্রামাণ্য শরয়ী সমাধান।</p>
      <h2>বিষয়ভিত্তিক ক্যাটাগরিসমূহ:</h2>
      <ul>${homeCategoryLinks}</ul>
      <h2>সর্বশেষ ফতোয়া ও প্রশ্নোত্তর:</h2>
      <ul>${featuredFatwaLinks}</ul>
    </div>
  `;

  // Inject dateModified into homepage WebSite JSON-LD while keeping WebSite + ItemList intact
  let updatedHomeHtml = template.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (full, rawJson) => {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed['@graph'])) {
        for (const node of parsed['@graph']) {
          if (node['@type'] === 'WebSite') {
            node.dateModified = latestLastmod;
          }
        }
      }
      return `<script type="application/ld+json">${safeJsonLd(parsed)}</script>`;
    } catch {
      return full;
    }
  });
  updatedHomeHtml = updatedHomeHtml.replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript>${homeNoscript}</noscript>`);
  updatedHomeHtml = updatedHomeHtml.replace('<!-- SSG_PRELOAD -->', () => '');
  fs.writeFileSync(TEMPLATE_PATH, updatedHomeHtml, 'utf-8');
  sitemapUrls.push({ loc: `${SITE_URL}/`, lastmod: latestLastmod, priority: '1.0', changefreq: 'weekly' });

  // 2. Static utility views (/guide/, /articles/, /bookmarks/)
  const staticPages = [
    {
      path: 'guide',
      title: 'সহজ হজ্জ গাইড ও ইন্টারেক্টিভ ম্যাপ | আলকাউসার ফতোয়া',
      description: 'হজ্জ ও ওমরাহর বিস্তারিত নিয়মকানুন, মিনা-আরাফাহ-মুযদালিফার আমল, দোয়া ও ইন্টারেক্টিভ হজ্জ ম্যাপ।',
      h1: 'সহজ হজ্জ গাইড (৮-১৩ জিলহজ)',
      inSitemap: true,
    },
    {
      path: 'articles',
      title: 'ইসলামিক প্রবন্ধ ও নিবন্ধসমূহ | আলকাউসার ফতোয়া',
      description: 'হজ্জ, ওমরাহ ও সমসাময়িক ইসলামিক বিষয়বলী নিয়ে প্রামাণ্য প্রবন্ধ ও নিবন্ধসমূহ।',
      h1: 'ইসলামিক প্রবন্ধ ও নিবন্ধসমূহ',
      inSitemap: true,
    },
    {
      path: 'bookmarks',
      title: 'সংরক্ষিত বুকমার্ক | আলকাউসার ফতোয়া',
      description: 'আপনার বুকমার্ক করা মাসনূন দোয়া ও গুরুত্বপূর্ণ আমলসমূহের তালিকা।',
      h1: 'সংরক্ষিত বুকমার্কসমূহ',
      inSitemap: false,
    },
  ];

  for (const sp of staticPages) {
    const dir = path.join(DIST_DIR, sp.path);
    fs.mkdirSync(dir, { recursive: true });
    const canonical = `${SITE_URL}/${sp.path}/`;
    const html = buildPageHtml(template, {
      title: sp.title,
      description: sp.description,
      canonicalUrl: canonical,
      noscriptBody: `<div class="noscript-container"><h1>${escapeAttr(sp.h1)}</h1><p>${escapeAttr(sp.description)}</p><p><a href="/">ফতোয়া ও মাসায়েল হোমপেজ</a></p></div>`,
    });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf-8');
    if (sp.inSitemap) {
      sitemapUrls.push({ loc: canonical, lastmod: COLLECTION_LASTMOD, priority: '0.8', changefreq: 'monthly' });
    }
  }

  // 3. Generate 15 Category Pages (dist/category/<slug>/index.html)
  for (const cat of CATEGORY_LIST) {
    const items = byCategory.get(cat.name) || [];
    const dir = path.join(DIST_DIR, 'category', cat.slug);
    fs.mkdirSync(dir, { recursive: true });
    const canonical = `${SITE_URL}/category/${cat.slug}/`;
    const title = `${cat.name} বিষয়ক ফতোয়া (${toBengaliNumber(items.length)} টি) | আলকাউসার ফতোয়া`;
    const description = truncateWords(
      `${cat.name} সংক্রান্ত ${toBengaliNumber(items.length)}টি প্রামাণ্য শরয়ী ফতোয়া ও প্রশ্নোত্তর — ${cat.description}।`,
      155
    );

    const catLastmod = items.reduce(
      (maxDate, item) => (item.lastmod > maxDate ? item.lastmod : maxDate),
      COLLECTION_LASTMOD
    );

    const linksHtml = [...items]
      .reverse()
      .map((f) => `<li><a href="/fatwa/${f.id}/">${escapeAttr(cleanAnchorText(f.questionText, 160))}</a></li>`)
      .join('\n');

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': canonical,
          url: canonical,
          name: title,
          description,
          inLanguage: 'bn',
          dateModified: catLastmod,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: cat.name, item: canonical },
          ],
        },
      ],
    };

    const noscriptBody = `
      <div class="noscript-container">
        <nav aria-label="Breadcrumb"><a href="/">সকল ফতোয়া</a> &raquo; <span>${escapeAttr(cat.name)}</span></nav>
        <h1>${escapeAttr(cat.name)} বিষয়ক ফতোয়া ও মাসায়েল (${toBengaliNumber(items.length)} টি)</h1>
        <p>${escapeAttr(description)}</p>
        <ul>${linksHtml}</ul>
      </div>
    `;

    const html = buildPageHtml(template, {
      title,
      description,
      canonicalUrl: canonical,
      jsonLd,
      noscriptBody,
    });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf-8');
    sitemapUrls.push({ loc: canonical, lastmod: catLastmod, priority: '0.9', changefreq: 'weekly' });
  }

  // 4. Generate 5,275 Individual Fatwa Pages (dist/fatwa/<id>/index.html)
  const writePromises = [];
  const CONCURRENCY = 200;

  for (let i = 0; i < normalizedItems.length; i++) {
    const f = normalizedItems[i];
    const dir = path.join(DIST_DIR, 'fatwa', f.id);
    fs.mkdirSync(dir, { recursive: true });

    const canonical = `${SITE_URL}/fatwa/${f.id}/`;
    const categoryUrl = `${SITE_URL}/category/${f.catSlug}/`;
    const shortQ = truncateWords(f.questionText, 60);
    const title = `${shortQ} | আলকাউসার ফতোয়া`;
    const description = truncateWords(f.answerText || f.questionText, 150);

    const qaMainEntity = {
      '@type': 'Question',
      name: truncateWords(f.questionText, 120),
      text: f.questionText,
      dateCreated: f.lastmod,
      answerCount: 1,
      acceptedAnswer: {
        '@type': 'Answer',
        text: truncateWords(f.answerText, 1500),
        url: canonical,
        dateCreated: f.lastmod,
      },
    };

    const qaPage = {
      '@type': 'QAPage',
      '@id': canonical,
      url: canonical,
      inLanguage: 'bn',
      datePublished: f.lastmod,
      dateModified: f.lastmod,
      mainEntity: qaMainEntity,
    };
    if (f.Link) {
      qaPage.isBasedOn = f.Link;
    }

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        qaPage,
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: f.Category, item: categoryUrl },
            { '@type': 'ListItem', position: 3, name: f.Subcategory, item: categoryUrl },
            { '@type': 'ListItem', position: 4, name: `ফতোয়া #${f.id}`, item: canonical },
          ],
        },
      ],
    };

    // Prioritize related fatwas from the SAME (Category, Subcategory), then fill from same Category
    const csKey = `${f.Category}|||${f.Subcategory}`;
    const sameSub = (byCatSub.get(csKey) || []).filter((r) => r.id !== f.id);
    let related = sameSub.slice(0, 6);
    if (related.length < 6) {
      const seenIds = new Set([f.id, ...related.map((r) => r.id)]);
      const catFill = (byCategory.get(f.Category) || []).filter((r) => !seenIds.has(r.id));
      related = related.concat(catFill.slice(0, 6 - related.length));
    }

    const relatedHtml = related
      .map((r) => `<li><a href="/fatwa/${r.id}/">${escapeAttr(cleanAnchorText(r.questionText, 120))}</a></li>`)
      .join('');

    const noscriptBody = `
      <div class="noscript-container">
        <nav aria-label="Breadcrumb">
          <a href="/">হোম</a> &raquo;
          <a href="/category/${f.catSlug}/">${escapeAttr(f.Category)}</a> &raquo;
          <span>${escapeAttr(f.Subcategory)}</span> &raquo;
          <span>ফতোয়া #${f.id}</span>
        </nav>
        <article>
          <h1>${escapeAttr(f.questionText)}</h1>
          <p><strong>ক্যাটাগরি:</strong> <a href="/category/${f.catSlug}/">${escapeAttr(f.Category)}</a> &rsaquo; ${escapeAttr(f.Subcategory)}</p>
          <section>
            <h2>উত্তর:</h2>
            <div>${f.Answer}</div>
          </section>
          ${f.Link ? `<p><a href="${escapeAttr(f.Link)}" rel="noopener noreferrer" target="_blank">মাসিক আল কাউসারে মূল ফতোয়া দেখুন</a></p>` : ''}
        </article>
        ${related.length ? `<aside><h2>আরও সম্পর্কিত ফতোয়া</h2><ul>${relatedHtml}</ul><p><a href="/category/${f.catSlug}/">এই ক্যাটাগরির সকল ফতোয়া দেখুন (${escapeAttr(f.Category)})</a></p></aside>` : ''}
      </div>
    `;

    const preloadedObj = {
      Year: f.Year,
      Month: f.Month,
      Question: f.Question,
      Answer: f.Answer,
      Category: f.Category,
      Subcategory: f.Subcategory,
      Link: f.Link,
    };

    const html = buildPageHtml(template, {
      title,
      description,
      canonicalUrl: canonical,
      ogType: 'article',
      jsonLd,
      noscriptBody,
      preloadedFatwa: preloadedObj,
    });

    writePromises.push(fs.promises.writeFile(path.join(dir, 'index.html'), html, 'utf-8'));
    sitemapUrls.push({ loc: canonical, lastmod: f.lastmod, priority: '0.8', changefreq: 'monthly' });

    if (writePromises.length >= CONCURRENCY) {
      await Promise.all(writePromises.splice(0, writePromises.length));
    }
  }
  if (writePromises.length > 0) {
    await Promise.all(writePromises);
  }

  // 5. Generate full XML Sitemap in dist/sitemap.xml & public/sitemap.xml
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>\n`;

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf-8');
  fs.writeFileSync(path.join(ROOT_DIR, 'public', 'sitemap.xml'), sitemapXml, 'utf-8');

  console.log(
    `SSG complete: generated ${normalizedItems.length} fatwa pages, ${CATEGORY_LIST.length} category pages, ${staticPages.length} utility pages, and sitemap.xml with ${sitemapUrls.length} URLs.`
  );
}

main().catch((err) => {
  console.error('SSG generation failed:', err);
  process.exit(1);
});
