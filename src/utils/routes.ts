export interface CategorySeoMeta {
  slug: string;
  name: string;
  icon: string;
  description: string;
}

export const SITE_URL = 'https://fatwa-alkawsar.netlify.app';
export const DEFAULT_TITLE = 'মাসিক আল কাউসারের ফতোয়া | বিষয়ভিত্তিক ফতোয়া ও মাসায়েল ভাণ্ডার';
export const DEFAULT_DESCRIPTION =
  'মাসিক আল কাউসারের নির্বাচিত জীবনঘনিষ্ঠ ফতোয়া ও প্রশ্নোত্তর। নামায, রোজা, হজ্ব ও ওমরাহ, যাকাত ও দান, ব্যবসা ও লেনদেন, বিবাহ ও তালাক সহ বিষয়ভিত্তিক শরয়ী সমাধান ও প্রামাণ্য ফতোয়া ভাণ্ডার।';

export const CATEGORY_SEO_LIST: CategorySeoMeta[] = [
  { slug: 'namaz', name: 'নামায', icon: '🕌', description: 'ফরজ, জামাত, কসর, মুসাফির ও জানাযা' },
  { slug: 'business-transactions', name: 'ব্যবসা ও লেনদেন', icon: '💼', description: 'বেচাকেনা, চুক্তি, চাকরি ও ঋণ' },
  { slug: 'purity', name: 'পবিত্রতা', icon: '💧', description: 'ওযু, গোসল, তায়াম্মুম ও তাহারাত' },
  { slug: 'marriage-divorce', name: 'বিবাহ ও তালাক', icon: '💍', description: 'নিকাহ, দেনমোহর, ভরণপোষণ ও দাম্পত্য' },
  { slug: 'zakat-charity', name: 'যাকাত ও দান', icon: '💰', description: 'নিসাব, সদকাতুল ফিতর ও নফল সদকা' },
  { slug: 'hajj-umrah', name: 'হজ্ব ও ওমরাহ', icon: '🕋', description: 'ইহরাম, তাওয়াফ, সায়ী ও যিয়ারত' },
  { slug: 'roza-fasting', name: 'রোজা', icon: '🌙', description: 'সিয়াম, সেহরি, ইফতার ও তারাবীহ' },
  { slug: 'qurbani-aqiqah', name: 'কুরবানী ও আকীকা', icon: '🐑', description: 'পশু নির্বাচন, জবাই ও গোশত বণ্টন' },
  { slug: 'miscellaneous', name: 'বিবিধ (অন্যান্য)', icon: '📚', description: 'সমসাময়িক বিষয় ও বিবিধ জিজ্ঞাসা' },
  { slug: 'halal-haram', name: 'হালাল-হারাম ও অন্যান্য', icon: '⚖️', description: 'খাবার, পোশাক ও হালাল উপার্জন' },
  { slug: 'inheritance', name: 'মিরাস ও বণ্টন', icon: '📜', description: 'উত্তরাধিকার সম্পত্তি ও ফারায়েজ' },
  { slug: 'dua-amal', name: 'দোয়া ও আমল', icon: '🤲', description: 'মাসনূন দোয়া, জিকির ও ফজিলত' },
  { slug: 'adab-akhlaq', name: 'আদব ও আখলাক', icon: '🌸', description: 'ইসলামী শিষ্টাচার ও নৈতিক আচরণ' },
  { slug: 'history-seerah', name: 'ইতিহাস ও সীরাত', icon: '📖', description: 'নবী-রাসূল ও ঐতিহাসিক ঘটনা' },
  { slug: 'iman-aqeedah', name: 'ঈমান ও আকীদা', icon: '✨', description: 'তাওহীদ, রিসালাত, আকীদা ও বিশ্বাস' },
];

const SLUG_TO_CATEGORY = new Map<string, string>(
  CATEGORY_SEO_LIST.map((c) => [c.slug, c.name])
);

const CATEGORY_TO_SLUG = new Map<string, string>(
  CATEGORY_SEO_LIST.map((c) => [c.name, c.slug])
);

export const CATEGORY_META_MAP: Record<string, { icon: string; title: string; description: string }> =
  Object.fromEntries(
    CATEGORY_SEO_LIST.map((c) => [c.name, { icon: c.icon, title: c.name, description: c.description }])
  );

export function getCategorySlug(categoryName: string): string {
  return CATEGORY_TO_SLUG.get(categoryName) || encodeURIComponent(categoryName);
}

export function getCategoryBySlug(slugOrName: string): string | null {
  const decoded = decodeURIComponent(slugOrName).replace(/\/+$/, '');
  if (SLUG_TO_CATEGORY.has(decoded)) {
    return SLUG_TO_CATEGORY.get(decoded)!;
  }
  if (CATEGORY_TO_SLUG.has(decoded)) {
    return decoded;
  }
  return null;
}

export function getFatwaPath(fatwaId: string): string {
  return `/fatwa/${fatwaId}/`;
}

export function getCategoryPath(categoryName: string): string {
  if (!categoryName || categoryName === 'All') return '/';
  return `/category/${getCategorySlug(categoryName)}/`;
}

export type ActiveView = 'fatwa' | 'guide' | 'articles' | 'bookmarks';

export interface ParsedRoute {
  view: ActiveView;
  category?: string;
  fatwaId?: string;
}

export function parseCurrentRoute(): ParsedRoute {
  if (typeof window === 'undefined') {
    return { view: 'fatwa' };
  }

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash ? decodeURIComponent(window.location.hash.replace(/^#/, '')) : '';

  // 1. Clean pathname routing
  if (pathname === '/guide') return { view: 'guide' };
  if (pathname === '/articles') return { view: 'articles' };
  if (pathname === '/bookmarks') return { view: 'bookmarks' };

  const fatwaMatch = pathname.match(/^\/fatwa\/([^/]+)$/);
  if (fatwaMatch) {
    return { view: 'fatwa', fatwaId: fatwaMatch[1] };
  }

  const catMatch = pathname.match(/^\/category\/(.+)$/);
  if (catMatch) {
    const resolved = getCategoryBySlug(catMatch[1]);
    return { view: 'fatwa', category: resolved || decodeURIComponent(catMatch[1]) };
  }

  // 2. Legacy hash fallback for backward compatibility
  if (hash) {
    if (hash.startsWith('guide')) return { view: 'guide' };
    if (hash.startsWith('articles')) return { view: 'articles' };
    if (hash.startsWith('bookmarks')) return { view: 'bookmarks' };
    if (hash.startsWith('fatwa-')) {
      return { view: 'fatwa', fatwaId: hash.replace('fatwa-', '') };
    }
    if (hash.startsWith('category-')) {
      const cat = hash.replace('category-', '');
      return { view: 'fatwa', category: getCategoryBySlug(cat) || cat };
    }
    if (hash.startsWith('cat-')) {
      const cat = hash.replace('cat-', '');
      return { view: 'fatwa', category: getCategoryBySlug(cat) || cat };
    }
  }

  return { view: 'fatwa' };
}

export function updateDocumentSeo(title: string, description: string, path: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', description);

  const canonical = document.querySelector('link[rel="canonical"]');
  const fullUrl = `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (canonical) canonical.setAttribute('href', fullUrl);

  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute('content', fullUrl);

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', title);
}
