import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Filter, BookOpen, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, RotateCcw, LayoutGrid, CheckCircle2, Link as LinkIcon, Tag, ExternalLink, ShieldCheck, FileCheck2 } from 'lucide-react';
import {
  CATEGORY_META_MAP,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  SITE_URL,
  getCategoryPath,
  getFatwaPath,
  parseCurrentRoute,
  updateDocumentSeo,
} from '../utils/routes';

interface Fatwa {
  Year: number;
  Month: string | number;
  Question: string;
  Answer: string;
  Category: string;
  Subcategory: string;
  Link: string;
}

const CATEGORY_META = CATEGORY_META_MAP;

declare const __FATWA_COUNT__: number;

const toBengaliNumber = (num: number): string => {
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().split('').map(d => bnDigits[parseInt(d, 10)] ?? d).join('');
};

const TOTAL_FATWA_COUNT_BN = toBengaliNumber(__FATWA_COUNT__);

const normalizeFatwa = (f: Fatwa): Fatwa => {
  let cat = (f.Category || 'বিবিধ (অন্যান্য)').trim();
  let sub = (f.Subcategory || 'সাধারণ').trim();

  // The database is audited and frozen. We DO NOT overwrite classifications at runtime.
  // We simply trust the data and ensure basic fallback strings.

  return { ...f, Category: cat, Subcategory: sub };
};


const getAnswerPreview = (html: string, length = 120) => {
  const text = html.replace(/<[^>]+>/g, '').trim();
  return text.length > length ? text.substring(0, length) + '...' : text;
};

// Pure presentational helper: wraps inline Arabic Unicode text runs (never touching HTML tags)
// so Arabic verses/hadiths render automatically in large Amiri font.
const ARABIC_RUN_RE = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*)/g;

const formatArabicHtml = (html: string): string => {
  if (!html || !/[\u0600-\u06FF]/.test(html)) return html;
  return html
    .split(/(<[^>]+>)/g)
    .map((part) => {
      if (part.startsWith('<')) return part;
      return part.replace(
        ARABIC_RUN_RE,
        '<span class="fatwa-arabic" dir="rtl" lang="ar">$1</span>'
      );
    })
    .join('');
};

// Reusable 8-point Islamic Geometric Star Line Art (SVG)
const IslamicStar = ({ className = '', stroke = '#176D76' }: { className?: string; stroke?: string }) => (
  <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
    <g stroke={stroke} strokeWidth="2.5" strokeLinejoin="round">
      <rect x="26" y="26" width="68" height="68" />
      <rect x="26" y="26" width="68" height="68" transform="rotate(45 60 60)" />
      <circle cx="60" cy="60" r="17" />
      <path d="M60 14 L67 43 L96 24 L77 53 L106 60 L77 67 L96 96 L67 77 L60 106 L53 77 L24 96 L43 67 L14 60 L43 53 L24 24 L53 43 Z" strokeWidth="1.4" opacity="0.7" />
    </g>
  </svg>
);

// Skeleton Card for zero layout shift (CLS = 0)
const FatwaSkeletonCard = React.memo(() => (
  <div className="bg-white dark:bg-[#0F2428] border border-[#E7E9E2] dark:border-[#1E444A] rounded-2xl overflow-hidden p-6 animate-pulse">
    <div className="flex items-start gap-4">
      <div className="w-10 h-10 bg-[#E5F0F2] dark:bg-[#193B40] rounded-xl flex-shrink-0"></div>
      <div className="flex-1 space-y-3">
        <div className="h-5 w-32 bg-[#E5F0F2] dark:bg-[#193B40] rounded-full"></div>
        <div className="h-6 bg-[#E5F0F2] dark:bg-[#193B40] rounded-md w-4/5"></div>
        <div className="h-4 bg-[#F4F5F1] dark:bg-[#142F33] rounded-md w-full"></div>
      </div>
    </div>
  </div>
));

// Memoized FatwaCard — Reference-Based Pale-Blue & Teal Islamic Editorial Design
const FatwaCard = React.memo(({ 
  fatwa, 
  index, 
  isExpanded, 
  onToggleExpand, 
  selectCategory, 
  searchTerm, 
  maxSearchScore,
  toBengaliNumber 
}: any) => {
  const idParts = fatwa.Link?.split('/').filter(Boolean) || [];
  const fatwaId = idParts[idParts.length - 1] || '';
  const fatwaPath = getFatwaPath(fatwaId);
  const plainQuestion = fatwa.Question?.replace(/<[^>]+>/g, '').slice(0, 60) || '';
  const formattedQuestion = useMemo(() => formatArabicHtml(fatwa.Question || ''), [fatwa.Question]);
  const formattedAnswer = useMemo(() => formatArabicHtml(fatwa.Answer || ''), [fatwa.Answer]);

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (fatwaId) {
      const url = `${SITE_URL}${fatwaPath}`;
      navigator.clipboard.writeText(url);
      alert('ফতোয়ার লিংক কপি করা হয়েছে!');
    }
  };

  return (
    <article
      id={`fatwa-${fatwaId}`}
      className={`bg-white dark:bg-[#0F2428] border rounded-2xl overflow-hidden transition-all duration-200 scroll-mt-28 ${
        isExpanded
          ? 'border-[#176D76]/40 dark:border-[#7AD1DA]/35 editorial-shadow'
          : 'border-[#E7E9E2] dark:border-[#1E444A] hover:border-[#176D76]/50 hover:shadow-[0_12px_30px_-14px_rgba(23,109,118,0.18)]'
      }`}
    >
      {/* Question Section */}
      <div
        className={`p-5 sm:p-7 cursor-pointer transition-colors ${
          isExpanded
            ? 'bg-white dark:bg-[#0F2428]'
            : 'bg-white dark:bg-[#0F2428] hover:bg-[#F4F8F9] dark:hover:bg-[#132E33]'
        }`}
        onClick={() => onToggleExpand(index, fatwa)}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={`ফতোয়া বিস্তারিত দেখুন: ${plainQuestion}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand(index, fatwa);
          }
        }}
      >
        <div className="flex items-start gap-3.5 sm:gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#E5F0F2] dark:bg-[#173A40] text-[#176D76] dark:text-[#7AD1DA] border border-[#CBE0E3] dark:border-[#245259] flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-[16px]">
            প্র
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={getCategoryPath(fatwa.Category)}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectCategory(fatwa.Category);
                  }}
                  aria-label={`${fatwa.Category} ক্যাটাগরির ফতোয়া দেখুন`}
                  className="inline-flex items-center bg-[#E5F0F2] hover:bg-[#176D76] text-[#12545D] hover:text-white dark:bg-[#173A40] dark:text-[#A6E3E9] dark:hover:bg-[#176D76] dark:hover:text-white px-3 py-1 text-[13px] rounded-full font-bold transition-colors cursor-pointer"
                >
                  {fatwa.Category}
                </a>

                {fatwa.Subcategory && fatwa.Subcategory !== 'Unknown' && (
                  <span className="bg-[#F4F5F1] dark:bg-[#142F33] text-[#657879] dark:text-[#A8C2C4] border border-[#E7E9E2] dark:border-[#244B50] px-2.5 py-0.5 text-[13px] rounded-full font-medium">
                    {fatwa.Subcategory}
                  </span>
                )}

                {searchTerm && fatwa.searchScore !== undefined && (
                  <span className="text-[12.5px] px-2.5 py-0.5 rounded-full font-bold bg-[#F4F5F1] text-[#176D76] border border-[#176D76]/25">
                    মিল: {toBengaliNumber(Math.max(15, Math.min(100, Math.round((fatwa.searchScore / Math.max(1, maxSearchScore)) * 100))))}%
                  </span>
                )}
              </div>

              <span className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                isExpanded
                  ? 'bg-[#E5F0F2] text-[#176D76] dark:bg-[#173A40] dark:text-[#7AD1DA]'
                  : 'bg-[#F4F5F1] text-[#657879] dark:bg-[#142F33] dark:text-[#8FA9AC]'
              }`}>
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </div>

            <h3
              className="text-[19px] sm:text-[21px] text-[#273D40] dark:text-white leading-[1.6] font-bold"
              dangerouslySetInnerHTML={{ __html: formattedQuestion }}
            />

            {!isExpanded && (
              <p className="text-[16px] text-[#657879] dark:text-[#AFC6C8] leading-[1.75] mt-2.5">
                {getAnswerPreview(fatwa.Answer, 145)}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Editorial Answer Surface */}
      {isExpanded && (
        <div className="bg-[#F9FCFC] dark:bg-[#0C1D20] border-t border-[#E5F0F2] dark:border-[#1E444A]">
          <div className="px-5 sm:px-7 pt-5 pb-2 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#176D76] text-white flex items-center justify-center font-bold text-[15px] flex-shrink-0">
              উ
            </div>
            <span className="text-[15.5px] font-bold text-[#12545D] dark:text-[#7AD1DA]">
              উত্তর ও শরয়ী সমাধান
            </span>
            <div className="flex-1 h-px bg-gradient-to-r from-[#A2A044]/55 to-transparent" aria-hidden="true"></div>
          </div>

          <div className="px-5 sm:px-7 pb-6 pt-2">
            <div
              className="text-[#273D40] dark:text-[#EAF3F4] text-[17.5px] sm:text-[18.5px] leading-[1.95] break-words sm:max-w-prose"
              dangerouslySetInnerHTML={{ __html: formattedAnswer }}
            />
          </div>

          <div className="border-t border-[#E7E9E2] dark:border-[#1E444A] bg-white dark:bg-[#0F2428] px-4 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <span className="hidden sm:inline text-[13px] text-[#657879] dark:text-[#9CB7BA] font-medium">
              সূত্র: মাসিক আল কাউসার প্রশ্নোত্তর বিভাগ
            </span>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleCopyLink}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-full bg-[#F4F5F1] hover:bg-[#E5F0F2] dark:bg-[#143035] dark:hover:bg-[#1A3F46] text-[#273D40] dark:text-[#EAF3F4] border border-[#E7E9E2] dark:border-[#245259] font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                title="লিংক কপি করুন"
                aria-label="ফতোয়ার লিংক কপি করুন"
              >
                <LinkIcon className="w-4 h-4 text-[#176D76] dark:text-[#7AD1DA]" aria-hidden="true" />
                <span>কপি লিংক</span>
              </button>

              {fatwa.Link && (
                <a
                  href={fatwa.Link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-full bg-[#176D76] hover:bg-[#12545D] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors shadow-xs"
                  aria-label="মাসিক আল কাউসার ওয়েবসাইট থেকে মূল ফতোয়া দেখুন"
                >
                  <span>মূল ফতোয়া</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}

              {fatwaId && (
                <a
                  href={fatwaPath}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    window.history.pushState(null, '', fatwaPath);
                    const titleText = plainQuestion || 'ফতোয়া';
                    updateDocumentSeo(`${titleText} | মাসিক আল কাউসারের ফতোয়া`, getAnswerPreview(fatwa.Answer, 155), fatwaPath);
                  }}
                  className="min-h-[42px] px-4 rounded-full bg-white hover:bg-[#F4F5F1] dark:bg-[#0C1D20] text-[#657879] dark:text-[#AFC6C8] border border-[#E7E9E2] dark:border-[#244B50] font-semibold text-[14px] flex items-center justify-center transition-colors"
                  title="ফতোয়ার স্থায়ী পেজ"
                >
                  <span>লিংক</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
});

const getPreloadedFatwa = (): Fatwa | null => {
  if (typeof document === 'undefined') return null;
  try {
    const el = document.getElementById('__PRELOADED_FATWA__');
    if (el && el.textContent) {
      return normalizeFatwa(JSON.parse(el.textContent) as Fatwa);
    }
  } catch {
    return null;
  }
  return null;
};

export const FatwaView: React.FC = () => {
  const initialRoute = useMemo(() => parseCurrentRoute(), []);
  const preloadedFatwa = useMemo(() => getPreloadedFatwa(), []);

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialRoute.category || 'All');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedId, setExpandedId] = useState<number | null>(0);

  const [pendingDeepLink, setPendingDeepLink] = useState<string | null>(initialRoute.fatwaId || null);
  const [deepLinkScrolled, setDeepLinkScrolled] = useState(false);

  const [isPending, startTransition] = React.useTransition();
  const itemsPerPage = 10;

  const resultsRef = useRef<HTMLDivElement>(null);

  const [fatwas, setFatwas] = useState<Fatwa[]>(() => (preloadedFatwa ? [preloadedFatwa] : []));
  const [isFullDbLoaded, setIsFullDbLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(!preloadedFatwa);
  const loadPromiseRef = useRef<Promise<void> | null>(null);

  const ensureFullDatabaseLoaded = React.useCallback(() => {
    if (isFullDbLoaded) return Promise.resolve();
    if (loadPromiseRef.current) return loadPromiseRef.current;

    setIsLoading(true);
    const promise = import('../data/fatwas_data.json')
      .then((m) => {
        const rawData = m.default as Fatwa[];
        const normalized = rawData.map(normalizeFatwa);
        setFatwas(normalized);
        setIsFullDbLoaded(true);
        setIsLoading(false);

        const route = parseCurrentRoute();
        if (route.category) {
          setSelectedCategory(route.category);
        } else if (route.fatwaId) {
          setPendingDeepLink(route.fatwaId);
        }
      })
      .catch((err) => {
        console.error('Failed to load fatwas data:', err);
        setIsLoading(false);
        loadPromiseRef.current = null;
      });

    loadPromiseRef.current = promise;
    return promise;
  }, [isFullDbLoaded]);

  useEffect(() => {
    // Core Web Vitals optimization: on single-fatwa SSG pages with __PRELOADED_FATWA__,
    // skip eagerly downloading the 13 MB dataset until the user searches, filters, or browses.
    if (preloadedFatwa) {
      return;
    }
    ensureFullDatabaseLoaded();
  }, [preloadedFatwa, ensureFullDatabaseLoaded]);

  useEffect(() => {
    const handlePopState = () => {
      ensureFullDatabaseLoaded();
      const route = parseCurrentRoute();
      if (route.fatwaId) {
        setDeepLinkScrolled(false);
        setPendingDeepLink(route.fatwaId);
      } else if (route.category) {
        setSelectedCategory(route.category);
        setSelectedSubcategory('All');
        setCurrentPage(1);
        setExpandedId(0);
      } else {
        setSelectedCategory('All');
        setSelectedSubcategory('All');
        setCurrentPage(1);
        setExpandedId(0);
        updateDocumentSeo(DEFAULT_TITLE, DEFAULT_DESCRIPTION, '/');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [ensureFullDatabaseLoaded]);


  // Static category list to prevent layout shift during initial loading
  const DEFAULT_CATEGORIES = useMemo(() => Object.keys(CATEGORY_META), []);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    fatwas.forEach(f => {
      const cat = f.Category;
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [fatwas]);

  // Unique sorted categories
  const categories = useMemo(() => {
    if (fatwas.length === 0 || !isFullDbLoaded) {
      return ['All', ...DEFAULT_CATEGORIES];
    }
    const cats = Object.keys(categoryCounts).sort((a, b) => (categoryCounts[b] || 0) - (categoryCounts[a] || 0));
    return ['All', ...cats];
  }, [categoryCounts, fatwas.length, isFullDbLoaded, DEFAULT_CATEGORIES]);

  // Subcategory counts for selected category
  const subcategoryCounts = useMemo(() => {
    if (selectedCategory === 'All') return {};
    const counts: Record<string, number> = {};
    fatwas
      .filter(f => f.Category === selectedCategory)
      .forEach(f => {
        const sub = f.Subcategory && f.Subcategory !== 'Unknown' ? f.Subcategory : 'সাধারণ';
        counts[sub] = (counts[sub] || 0) + 1;
      });
    return counts;
  }, [selectedCategory, fatwas]);

  // Subcategories array
  const subcategories = useMemo(() => {
    if (selectedCategory === 'All') return ['All'];
    const subs = Object.keys(subcategoryCounts).sort((a, b) => (subcategoryCounts[b] || 0) - (subcategoryCounts[a] || 0));
    return ['All', ...subs];
  }, [selectedCategory, subcategoryCounts]);

  // Filtered data with fuzzy keyword ranking
  const filteredFatwas = useMemo(() => {
    let baseResults: (Fatwa & { searchScore?: number })[] = fatwas;
    const searchLower = searchTerm.trim().toLowerCase();

    if (searchLower) {
      const BENGALI_STOP_WORDS = new Set([
        'কি', 'কী', 'হলে', 'সময়', 'করা', 'যাবে', 'করলে', 'হয়', 'হবে', 'না', 'এবং', 'ও', 
        'জন্য', 'থেকে', 'তে', 'দিয়ে', 'করে', 'বা', 'কোন', 'কোনো', 'পর', 'মধ্যে', 'থাকে', 
        'যদি', 'তবে', 'একটি', 'এই', 'সেই', 'তার', 'কাছে', 'সে', 'তারা', 'তিনি', 'সব', 
        'সবাই', 'করার', 'করেছেন', 'বলছেন', 'বলা', 'হল', 'হলো', 'ছিল', 'ছিলো', 'গেল', 
        'গেলে', 'মাধ্যমে', 'বিষয়ে', 'ব্যাপারে', 'সাথে', 'সঙ্গে', 'উচিত', 'নিয়ম', 'বিধান'
      ]);

      const cleanedSearchTerm = searchLower.replace(/[?!,;।\-\.]/g, ' ').replace(/\s+/g, ' ').trim();
      const rawKeywords = cleanedSearchTerm.split(/\s+/).filter(Boolean);
      const keywords = rawKeywords.map(kw => kw.trim()).filter(Boolean);

      const nonStopKeywords = keywords.filter(kw => !BENGALI_STOP_WORDS.has(kw));
      const stopKeywords = keywords.filter(kw => BENGALI_STOP_WORDS.has(kw));

      const scoredFatwas = [];

      for (let i = 0; i < fatwas.length; i++) {
        const fatwa = fatwas[i];
        const q = fatwa.Question ? fatwa.Question.toLowerCase() : '';
        const a = fatwa.Answer ? fatwa.Answer.toLowerCase() : '';

        const cleanQ = q.replace(/[?!,;।\-\.]/g, ' ');
        const cleanA = a.replace(/[?!,;।\-\.]/g, ' ');

        let score = 0;
        let nonStopMatchedCount = 0;
        let stopMatchedCount = 0;

        if (cleanQ.includes(cleanedSearchTerm)) {
          score += 1000;
        } else if (cleanA.includes(cleanedSearchTerm)) {
          score += 350;
        }

        for (const kw of nonStopKeywords) {
          if (cleanQ.includes(kw)) {
            score += 120;
            nonStopMatchedCount++;
          } else if (cleanA.includes(kw)) {
            score += 40;
            nonStopMatchedCount++;
          }
        }

        for (const kw of stopKeywords) {
          if (cleanQ.includes(kw)) {
            score += 15;
            stopMatchedCount++;
          } else if (cleanA.includes(kw)) {
            score += 5;
            stopMatchedCount++;
          }
        }

        const passesFilter = nonStopKeywords.length > 0 
          ? (nonStopMatchedCount > 0)
          : (stopMatchedCount > 0);

        if (passesFilter) {
          if (nonStopKeywords.length > 1 && nonStopMatchedCount > 1) {
            const matchRatio = nonStopMatchedCount / nonStopKeywords.length;
            score += Math.round(matchRatio * 150);
            if (nonStopMatchedCount === nonStopKeywords.length) {
              score += 100;
            }
          }

          for (let k = 0; k < nonStopKeywords.length - 1; k++) {
            const pair = nonStopKeywords[k] + " " + nonStopKeywords[k+1];
            if (cleanQ.includes(pair)) {
              score += 80;
            } else if (cleanA.includes(pair)) {
              score += 30;
            }
          }

          scoredFatwas.push({ 
            item: { ...fatwa, searchScore: score }, 
            score 
          });
        }
      }

      scoredFatwas.sort((a, b) => b.score - a.score);
      baseResults = scoredFatwas.map(res => res.item);
    }

    return baseResults.filter(fatwa => {
      const matchesCat = selectedCategory === 'All' || fatwa.Category === selectedCategory;
      const matchesSubCat = selectedSubcategory === 'All' 
        || fatwa.Subcategory === selectedSubcategory
        || (selectedSubcategory === 'সাধারণ' && (!fatwa.Subcategory || fatwa.Subcategory === 'Unknown'));
      
      return matchesCat && matchesSubCat;
    });
  }, [searchTerm, selectedCategory, selectedSubcategory, fatwas]);

  const maxSearchScore = useMemo(() => {
    return Math.max(...filteredFatwas.map(f => f.searchScore || 0));
  }, [filteredFatwas]);

  // Handle deep link resolution
  useEffect(() => {
    if (pendingDeepLink && filteredFatwas.length > 0 && !deepLinkScrolled) {
      const idx = filteredFatwas.findIndex(f => f.Link?.endsWith(`/${pendingDeepLink}/`));
      if (idx !== -1) {
        const f = filteredFatwas[idx];
        const page = Math.floor(idx / itemsPerPage) + 1;
        setCurrentPage(page);
        setExpandedId(idx % itemsPerPage);
        setDeepLinkScrolled(true);
        const plainQ = f.Question?.replace(/<[^>]+>/g, '').trim() || 'ফতোয়া';
        updateDocumentSeo(
          `${plainQ.slice(0, 70)} | মাসিক আল কাউসারের ফতোয়া`,
          getAnswerPreview(f.Answer, 155),
          getFatwaPath(pendingDeepLink)
        );
        setTimeout(() => {
          document.getElementById(`fatwa-${pendingDeepLink}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setPendingDeepLink(null);
        }, 250);
      } else {
        // Find in all fatwas
        const globalIdx = fatwas.findIndex(f => f.Link?.endsWith(`/${pendingDeepLink}/`));
        if (globalIdx !== -1) {
          const f = fatwas[globalIdx];
          setSelectedCategory(f.Category);
          setSelectedSubcategory('All');
          setSearchInput('');
          setSearchTerm('');
          // Will re-run once filteredFatwas updates
        }
      }
    }
  }, [pendingDeepLink, filteredFatwas, fatwas, deepLinkScrolled]);


  // Pagination
  const totalPages = Math.ceil(filteredFatwas.length / itemsPerPage);
  const currentFatwas = filteredFatwas.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleToggleExpand = React.useCallback((idx: number, fatwa: Fatwa) => {
    setExpandedId(prev => {
      const next = prev === idx ? null : idx;
      if (next !== null && typeof window !== 'undefined') {
        const parts = fatwa.Link?.split('/').filter(Boolean) || [];
        const fid = parts[parts.length - 1];
        if (fid) {
          const path = getFatwaPath(fid);
          window.history.replaceState(null, '', path);
          const plainQ = fatwa.Question?.replace(/<[^>]+>/g, '').trim() || 'ফতোয়া';
          updateDocumentSeo(
            `${plainQ.slice(0, 70)} | মাসিক আল কাউসারের ফতোয়া`,
            getAnswerPreview(fatwa.Answer, 155),
            path
          );
        }
      }
      return next;
    });
  }, []);

  const selectCategory = (cat: string) => {
    ensureFullDatabaseLoaded();
    setSelectedCategory(cat);
    setSelectedSubcategory('All');
    setCurrentPage(1);
    setExpandedId(0);

    // Update clean URL for SEO & bookmarking
    if (typeof window !== 'undefined') {
      const catPath = getCategoryPath(cat);
      if (window.location.pathname !== catPath || window.location.hash) {
        window.history.pushState(null, '', catPath);
      }
      if (cat === 'All') {
        updateDocumentSeo(DEFAULT_TITLE, DEFAULT_DESCRIPTION, '/');
      } else {
        const meta = CATEGORY_META[cat];
        updateDocumentSeo(
          `${cat} বিষয়ক ফতোয়া ও মাসায়েল | মাসিক আল কাউসারের ফতোয়া`,
          `${cat} সংক্রান্ত প্রামাণ্য ফতোয়া ও প্রশ্নোত্তর — ${meta?.description || 'মাসিক আল কাউসারের শরয়ী সমাধান'}।`,
          catPath
        );
      }
    }

    if (resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const resetAllFilters = () => {
    ensureFullDatabaseLoaded();
    setSearchInput('');
    setSearchTerm('');
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    setCurrentPage(1);
    setExpandedId(0);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
      updateDocumentSeo(DEFAULT_TITLE, DEFAULT_DESCRIPTION, '/');
    }
  };

  return (
    <div className="relative z-20">
      {/* =========================================================
          1. ARTISTIC PALE-BLUE EDITORIAL HERO (Reference Inspired)
      ========================================================== */}
      <section className="relative bg-[#E5F0F2] dark:bg-[#0D2124] overflow-hidden pt-8 sm:pt-12 pb-0">
        {/* Decorative 8-point Islamic stars (subtle line-art) */}
        <IslamicStar
          stroke="#A2A044"
          className="hidden sm:block absolute left-[6%] lg:left-[10%] top-[28%] w-24 h-24 lg:w-28 lg:h-28 opacity-55 pointer-events-none"
        />
        <IslamicStar
          stroke="#176D76"
          className="hidden sm:block absolute right-[6%] lg:right-[10%] top-[20%] w-24 h-24 lg:w-28 lg:h-28 opacity-45 pointer-events-none"
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center relative z-10">
          <p className="text-[13.5px] sm:text-[14.5px] font-semibold text-[#176D76] dark:text-[#7AD1DA] tracking-wide mb-3">
            ইসলামী ও শরয়ী নির্দেশনার নির্ভরযোগ্য সংগ্রহ
          </p>

          <h1 className="text-[28px] sm:text-[40px] lg:text-[46px] font-bold text-[#273D40] dark:text-white leading-[1.3] max-w-3xl mx-auto">
            জীবনের প্রতিটি প্রশ্নে
            <br className="hidden sm:block" />{' '}
            <span className="text-[#176D76] dark:text-[#7AD1DA]">প্রামাণ্য শরয়ী সমাধান</span>
          </h1>

          <p className="text-[15.5px] sm:text-[17.5px] text-[#657879] dark:text-[#AFC6C8] mt-3 max-w-2xl mx-auto leading-relaxed">
            কুরআন-সুন্নাহ ও ফিকহের আলোকে মাসিক আল কাউসারের{' '}
            <strong className="text-[#12545D] dark:text-[#E5F0F2] font-bold">
              {isLoading || !isFullDbLoaded ? TOTAL_FATWA_COUNT_BN : toBengaliNumber(fatwas.length)}+
            </strong>{' '}
            ফতোয়া ও মাসআলা অনুসন্ধান করুন।
          </p>

          {/* Prominent Horizontal White Pill Search Bar */}
          <div className="mt-7 max-w-2xl mx-auto">
            <div className="relative flex items-center bg-white dark:bg-[#112A2E] rounded-full border border-[#DCE7E9] dark:border-[#1F494F] search-shadow p-1.5 sm:p-2">
              <Search className="w-5 h-5 text-[#176D76] dark:text-[#7AD1DA] ml-3.5 sm:ml-4 flex-shrink-0" aria-hidden="true" />
              <input
                type="text"
                placeholder="আপনার মাসআলা লিখে খুঁজুন... (নামায, ওযু, রোজা)"
                aria-label="ফতোয়া বা মাসআলা অনুসন্ধান করুন"
                className="w-full min-h-[46px] sm:min-h-[48px] px-3 bg-transparent outline-none text-[#273D40] dark:text-white placeholder:text-[#657879] dark:placeholder:text-[#8FB0B3] text-[15.5px] sm:text-[16.5px] font-medium"
                value={searchInput}
                onFocus={() => ensureFullDatabaseLoaded()}
                onChange={(e) => {
                  ensureFullDatabaseLoaded();
                  setSearchInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    ensureFullDatabaseLoaded();
                    startTransition(() => {
                      setSearchTerm(searchInput);
                      setCurrentPage(1);
                      setExpandedId(0);
                    });
                    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
              />
              <button
                onClick={() => {
                  ensureFullDatabaseLoaded();
                  startTransition(() => {
                    setSearchTerm(searchInput);
                    setCurrentPage(1);
                    setExpandedId(0);
                  });
                  resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="min-h-[44px] sm:min-h-[46px] px-5 sm:px-7 bg-[#176D76] hover:bg-[#12545D] text-white rounded-full font-bold text-[15px] transition-colors cursor-pointer flex-shrink-0"
                title="অনুসন্ধান করুন"
                aria-label="অনুসন্ধান করুন"
              >
                খুঁজুন
              </button>
            </div>
          </div>
        </div>

        {/* Diagonal Curved SVG Transition from Pale Blue to Pure White (behind Quran rehal) */}
        <div className="relative mt-6 sm:mt-8 z-0 pointer-events-none select-none">
          <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className="w-full h-28 sm:h-48 block" aria-hidden="true">
            <path
              d="M0,155 C340,210 920,70 1440,12 L1440,220 L0,220 Z"
              className="fill-white dark:fill-[#0B1B1D]"
            />
          </svg>
        </div>
      </section>

      {/* =========================================================
          2. CENTRAL QURAN REHAL VISUAL + FLOATING TOPIC PILLS
      ========================================================== */}
      <section className="relative bg-transparent -mt-28 sm:-mt-48 pb-10 sm:pb-16 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 relative flex items-center justify-center">
          {/* Desktop Floating Category Pills (real functional filters!) */}
          <button
            onClick={() => selectCategory('নামায')}
            className="hidden md:flex floating-pill items-center gap-2 px-4 py-2.5 rounded-full text-[14px] font-semibold text-[#273D40] absolute left-4 lg:left-8 top-[16%] cursor-pointer z-20"
          >
            <span className="w-2 h-2 rounded-full bg-[#176D76]"></span>
            <span>নামাযের মাসায়েল</span>
          </button>

          <button
            onClick={() => selectCategory('ব্যবসা ও লেনদেন')}
            className="hidden md:flex floating-pill items-center gap-2 px-4 py-2.5 rounded-full text-[14px] font-semibold text-[#273D40] absolute right-4 lg:right-8 top-[24%] cursor-pointer z-20"
          >
            <span className="w-2 h-2 rounded-full bg-[#A2A044]"></span>
            <span>ব্যবসা ও লেনদেন</span>
          </button>

          <button
            onClick={() => selectCategory('পবিত্রতা')}
            className="hidden md:flex floating-pill items-center gap-2 px-4 py-2.5 rounded-full text-[14px] font-semibold text-[#273D40] absolute left-8 lg:left-16 bottom-[14%] cursor-pointer z-20"
          >
            <span className="w-2 h-2 rounded-full bg-[#176D76]"></span>
            <span>পবিত্রতা ও ওযু</span>
          </button>

          <button
            onClick={() => selectCategory('বিবাহ ও তালাক')}
            className="hidden md:flex floating-pill items-center gap-2 px-4 py-2.5 rounded-full text-[14px] font-semibold text-[#273D40] absolute right-8 lg:right-14 bottom-[18%] cursor-pointer z-20"
          >
            <span className="w-2 h-2 rounded-full bg-[#A2A044]"></span>
            <span>বিবাহ ও তালাক</span>
          </button>

          {/* Small decorative floating circular badges matching reference */}
          <div className="hidden md:flex w-11 h-11 rounded-full bg-[#176D76] text-white items-center justify-center shadow-lg absolute left-[18%] top-[48%] z-20" aria-hidden="true">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="hidden md:flex w-11 h-11 rounded-full bg-[#A2A044] text-white items-center justify-center shadow-lg absolute right-[24%] bottom-[4%] z-20" aria-hidden="true">
            <Search className="w-5 h-5" />
          </div>

          {/* Central Open Quran on Carved Wooden Rehal */}
          <img
            src="/quran-rehal.svg"
            alt="রেহালের ওপর খোলা কুরআন মাজীদ"
            className="w-[290px] sm:w-[400px] lg:w-[450px] h-auto object-contain select-none relative z-10"
            width={560}
            height={400}
          />
        </div>

        {/* Mobile Quick Topic Pills beneath image */}
        <div className="flex md:hidden flex-wrap items-center justify-center gap-2 px-4 mt-2">
          {['নামায', 'ব্যবসা ও লেনদেন', 'পবিত্রতা', 'বিবাহ ও তালাক'].map((cat) => (
            <button
              key={cat}
              onClick={() => selectCategory(cat)}
              className="floating-pill px-3.5 py-2 rounded-full text-[13.5px] font-semibold text-[#12545D] cursor-pointer"
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Editorial About / Credibility Band on White Canvas */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-12 sm:mt-16 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
          <div className="md:col-span-5 relative flex items-center justify-center">
            <div className="relative w-full max-w-xs aspect-[4/3] rounded-[32px] bg-[#E5F0F2] dark:bg-[#10292D] flex items-center justify-center p-6">
              <IslamicStar stroke="#176D76" className="w-40 h-40 opacity-20 absolute" />
              <div className="relative z-10 bg-white dark:bg-[#143338] rounded-2xl p-6 editorial-shadow text-center w-full border border-[#E7E9E2] dark:border-[#1F494F]">
                <div className="text-[36px] font-bold text-[#176D76] dark:text-[#7AD1DA] leading-none">
                  {isLoading || !isFullDbLoaded ? TOTAL_FATWA_COUNT_BN : toBengaliNumber(fatwas.length)}+
                </div>
                <div className="text-[14.5px] font-semibold text-[#273D40] dark:text-white mt-2">
                  প্রামাণ্য ফতোয়া ও মাসআলা
                </div>
                <div className="text-[13px] text-[#657879] dark:text-[#9CB7BA] mt-1">
                  ১৫টি বিষয়ভিত্তিক বিভাগে বিন্যস্ত
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-5">
            <h2 className="text-[24px] sm:text-[28px] font-bold text-[#176D76] dark:text-[#7AD1DA] leading-snug">
              আমাদের ফতোয়া সংগ্রহ সম্পর্কে
            </h2>
            <p className="text-[16px] sm:text-[17px] text-[#4E6365] dark:text-[#B9D0D2] leading-relaxed">
              মাসিক আল কাউসারের প্রশ্নোত্তর বিভাগে প্রকাশিত জীবনঘনিষ্ঠ মাসআলাগুলো সহজ বাংলায়, বিষয়ভিত্তিক ক্যাটাগরি ও উপ-বিভাগে সাজিয়ে উপস্থাপন করা হয়েছে—যাতে যেকোনো বয়সের পাঠক সহজেই সঠিক শরয়ী সমাধান খুঁজে পান।
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E5F0F2] dark:bg-[#16383D] text-[#176D76] dark:text-[#7AD1DA] flex items-center justify-center flex-shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-[15.5px] text-[#273D40] dark:text-white">দ্রুত ও সহজ অনুসন্ধান</div>
                  <div className="text-[13.5px] text-[#657879] dark:text-[#9CB7BA] mt-0.5">যেকোনো শব্দ লিখে মুহূর্তে ফতোয়া খুঁজুন</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F4F5F1] dark:bg-[#1A332C] text-[#A2A044] flex items-center justify-center flex-shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-[15.5px] text-[#273D40] dark:text-white">মূল সূত্র সংযুক্ত</div>
                  <div className="text-[13.5px] text-[#657879] dark:text-[#9CB7BA] mt-0.5">প্রতিটি উত্তরের সাথে আল কাউসারের মূল লিংক</div>
                </div>
              </div>
            </div>

            {/* Subtle Olive Gold Highlight Callout matching Reference */}
            <div className="bg-[#A2A044] text-white rounded-2xl px-5 py-3.5 text-[14.5px] sm:text-[15px] font-medium leading-relaxed shadow-sm">
              এই সংগ্রহের প্রতিটি প্রশ্ন ও উত্তর সরাসরি মাসিক আল কাউসার (alkawsar.com) থেকে সংগৃহীত ও যাচাইকৃত।
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          3. SWEEPING TEAL WAVE + CATEGORY BROWSING SECTION
      ========================================================== */}
      <div className="relative bg-white dark:bg-[#0B1B1D] pointer-events-none select-none -mb-px">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w-full h-16 sm:h-24 block" aria-hidden="true">
          <path
            d="M0,25 C340,120 720,10 1080,85 C1240,115 1360,65 1440,35 L1440,120 L0,120 Z"
            className="fill-[#12545D] dark:fill-[#0F393F]"
          />
        </svg>
      </div>

      <section
        className="relative bg-gradient-to-b from-[#12545D] to-[#176D76] dark:from-[#0F393F] dark:to-[#124B52] text-white pt-6 pb-14 sm:pb-20"
        aria-label="বিষয়ভিত্তিক ক্যাটাগরি"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 text-[#E5F0F2] text-[13.5px] font-semibold mb-2">
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              <span>বিষয়ভিত্তিক বিন্যাস</span>
            </div>
            <h2 className="text-[24px] sm:text-[32px] font-bold text-white leading-snug">
              ফতোয়া সংগ্রহ ও ক্যাটাগরিসমূহ
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[#DCEAE6] mt-1.5 max-w-xl mx-auto">
              আপনার প্রয়োজনীয় বিষয় নির্বাচন করে সংশ্লিষ্ট সকল ফতোয়া ও উপ-বিভাগ একসাথে দেখুন।
            </p>
          </div>

          {/* Balanced Refined White Category Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-3.5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                selectCategory('All');
              }}
              aria-label="সকল ফতোয়া ক্যাটাগরি"
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                selectedCategory === 'All'
                  ? 'bg-[#A2A044] text-white border-[#B9B75A] shadow-lg'
                  : 'bg-white text-[#273D40] border-white/80 hover:bg-[#E5F0F2] hover:-translate-y-0.5'
              }`}
            >
              <div className="min-w-0">
                <span className="block font-bold text-[15px] leading-snug">সকল ফতোয়া</span>
                <span className={`block text-[12.5px] font-medium mt-0.5 ${selectedCategory === 'All' ? 'text-white/90' : 'text-[#657879]'}`}>
                  {isLoading ? `${TOTAL_FATWA_COUNT_BN}টি` : `${toBengaliNumber(fatwas.length)}টি`}
                </span>
              </div>
              {selectedCategory === 'All' && <CheckCircle2 className="w-5 h-5 text-white flex-shrink-0" aria-hidden="true" />}
            </a>

            {categories.filter(c => c !== 'All').map(cat => {
              const meta = CATEGORY_META[cat] || { icon: '', title: cat, description: '' };
              const count = categoryCounts[cat] || 0;
              const isSelected = selectedCategory === cat;

              return (
                <a
                  key={cat}
                  href={getCategoryPath(cat)}
                  onClick={(e) => {
                    e.preventDefault();
                    selectCategory(cat);
                  }}
                  aria-label={`${cat} ক্যাটাগরির ফতোয়া`}
                  title={meta.description}
                  className={`min-h-[60px] px-4 py-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#A2A044] text-white border-[#B9B75A] shadow-lg'
                      : 'bg-white text-[#273D40] border-white/80 hover:bg-[#E5F0F2] hover:-translate-y-0.5'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block font-bold text-[15px] leading-snug">{cat}</span>
                    <span className={`block text-[12.5px] font-medium mt-0.5 ${isSelected ? 'text-white/90' : 'text-[#657879]'}`}>
                      {isLoading ? 'তালিকা' : `${toBengaliNumber(count)}টি`}
                    </span>
                  </div>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-white flex-shrink-0" aria-hidden="true" />}
                </a>
              );
            })}
          </div>

          {selectedCategory !== 'All' && (
            <div className="text-center mt-6">
              <button
                onClick={() => selectCategory('All')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[14px] font-semibold border border-white/30 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>সকল ক্যাটাগরি দেখুন</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Curved Wave Transition Back to Pure White Editorial Results */}
      <div className="relative bg-[#176D76] dark:bg-[#124B52] pointer-events-none select-none -mt-px">
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="w-full h-10 sm:h-16 block" aria-hidden="true">
          <path
            d="M0,10 C420,90 1020,0 1440,50 L1440,80 L0,80 Z"
            className="fill-white dark:fill-[#0B1B1D]"
          />
        </svg>
      </div>

      {/* =========================================================
          4. EDITORIAL FATWA LIST & SUBCATEGORY FILTERS
      ========================================================== */}
      <div ref={resultsRef} className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-16 scroll-mt-24">
        {/* Compact Filter Bar above results */}
        <div className="bg-[#F4F5F1] dark:bg-[#10272B] border border-[#E7E9E2] dark:border-[#1E444A] rounded-2xl p-3.5 sm:p-4 mb-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#176D76] dark:text-[#7AD1DA] w-4 h-4 pointer-events-none" aria-hidden="true" />
            <select
              className="w-full min-h-[46px] pl-10 pr-4 py-2 bg-white dark:bg-[#0B1B1D] border border-[#E7E9E2] dark:border-[#245259] rounded-xl focus:border-[#176D76] outline-none text-[#273D40] dark:text-white cursor-pointer text-[15px] font-semibold"
              value={selectedCategory}
              onChange={(e) => selectCategory(e.target.value)}
              aria-label="ক্যাটাগরি নির্বাচন করুন"
            >
              <option value="All">সব ক্যাটাগরি ({isLoading ? TOTAL_FATWA_COUNT_BN : toBengaliNumber(fatwas.length)})</option>
              {categories.filter(c => c !== 'All').map(cat => (
                <option key={cat} value={cat}>
                  {cat} ({isLoading ? '--' : toBengaliNumber(categoryCounts[cat] || 0)})
                </option>
              ))}
            </select>
          </div>

          {selectedCategory !== 'All' && subcategories.length > 1 && (
            <div className="relative flex-1">
              <select
                className="w-full min-h-[46px] px-4 py-2 bg-white dark:bg-[#0B1B1D] border border-[#E7E9E2] dark:border-[#245259] rounded-xl focus:border-[#176D76] outline-none text-[#273D40] dark:text-white cursor-pointer text-[15px] font-semibold"
                value={selectedSubcategory}
                onChange={(e) => {
                  setSelectedSubcategory(e.target.value);
                  setCurrentPage(1);
                  setExpandedId(0);
                }}
                aria-label="উপ-ক্যাটাগরি নির্বাচন করুন"
              >
                <option value="All">সব উপ-বিভাগ</option>
                {subcategories.filter(s => s !== 'All').map(sub => (
                  <option key={sub} value={sub}>
                    {sub} ({toBengaliNumber(subcategoryCounts[sub] || 0)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(selectedCategory !== 'All' || selectedSubcategory !== 'All' || searchTerm) && (
            <button
              onClick={resetAllFilters}
              className="min-h-[46px] px-5 border border-[#176D76]/30 text-[#12545D] dark:text-[#7AD1DA] bg-white dark:bg-[#0B1B1D] hover:bg-[#E5F0F2] rounded-xl transition-colors text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer"
              title="ফিল্টার ক্লিয়ার করুন"
              aria-label="ফিল্টার রিসেট করুন"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          )}
        </div>

        {/* Subcategory Pills */}
        {selectedCategory !== 'All' && subcategories.length > 1 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#12545D] dark:text-[#7AD1DA] mr-1">
              <Tag className="w-4 h-4" aria-hidden="true" />
              উপ-বিভাগ:
            </span>
            {subcategories.map(sub => {
              const isSubSelected = selectedSubcategory === sub;
              const subCount = sub === 'All'
                ? (categoryCounts[selectedCategory] || 0)
                : (subcategoryCounts[sub] || 0);

              return (
                <button
                  key={sub}
                  onClick={() => {
                    setSelectedSubcategory(sub);
                    setCurrentPage(1);
                    setExpandedId(0);
                  }}
                  aria-label={`${sub} উপ-বিভাগ`}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer flex items-center gap-2 border ${
                    isSubSelected
                      ? 'bg-[#176D76] text-white border-[#176D76]'
                      : 'bg-white dark:bg-[#0F2428] text-[#273D40] dark:text-[#EAF3F4] border-[#E7E9E2] dark:border-[#1E444A] hover:border-[#176D76]'
                  }`}
                >
                  <span>{sub === 'All' ? `সব ${selectedCategory}` : sub}</span>
                  <span className={`text-[12px] px-1.5 py-0.5 rounded-full ${
                    isSubSelected ? 'bg-white/20 text-white' : 'bg-[#E5F0F2] dark:bg-[#173A40] text-[#176D76] dark:text-[#7AD1DA]'
                  }`}>
                    {toBengaliNumber(subCount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Results Count */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-[15px]">
          <div className="text-[#657879] dark:text-[#AFC6C8] font-medium">
            মোট <strong className="text-[#176D76] dark:text-[#7AD1DA] font-bold">{isLoading ? '...' : toBengaliNumber(filteredFatwas.length)}</strong>টি ফতোয়া পাওয়া গেছে
            {selectedCategory !== 'All' && (
              <span className="ml-2 inline-flex items-center bg-[#176D76] text-white px-2.5 py-0.5 rounded-full text-[13px] font-bold">
                {selectedCategory}
              </span>
            )}
            {selectedSubcategory !== 'All' && (
              <span className="ml-1.5 inline-flex items-center bg-[#E5F0F2] dark:bg-[#173A40] text-[#12545D] dark:text-[#A6E3E9] px-2.5 py-0.5 rounded-full text-[13px] font-semibold">
                {selectedSubcategory}
              </span>
            )}
            {searchTerm && (
              <span className="ml-1.5 inline-flex items-center bg-[#F4F5F1] text-[#273D40] border border-[#A2A044]/40 px-2.5 py-0.5 rounded-full text-[13px] font-bold">
                “{searchTerm}”
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <div className="text-[13.5px] text-[#657879] dark:text-[#9CB7BA] font-bold">
              পৃষ্ঠা {toBengaliNumber(currentPage)} / {toBengaliNumber(totalPages)}
            </div>
          )}
        </div>

        {/* Fatwa List */}
        <div className="space-y-5">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <FatwaSkeletonCard key={`skeleton-${i}`} />
            ))
          ) : (
            currentFatwas.map((fatwa, index) => (
              <FatwaCard
                key={`${fatwa.Link}-${index}`}
                fatwa={fatwa}
                index={index}
                isExpanded={expandedId === index}
                onToggleExpand={handleToggleExpand}
                selectCategory={selectCategory}
                meta={CATEGORY_META[fatwa.Category]}
                searchTerm={searchTerm}
                maxSearchScore={maxSearchScore}
                toBengaliNumber={toBengaliNumber}
              />
            ))
          )}

          {!isLoading && preloadedFatwa && !isFullDbLoaded && (
            <div className="pt-4 text-center">
              <button
                onClick={resetAllFilters}
                className="min-h-[48px] px-7 bg-[#176D76] hover:bg-[#12545D] text-white rounded-full text-[15.5px] font-bold transition-colors cursor-pointer shadow-sm"
              >
                সকল {TOTAL_FATWA_COUNT_BN}টি ফতোয়া ব্রাউজ করুন
              </button>
            </div>
          )}

          {!isLoading && currentFatwas.length === 0 && (
            <div className="text-center py-16 px-4 bg-[#F4F5F1] dark:bg-[#0F2428] border border-[#E7E9E2] dark:border-[#1E444A] rounded-2xl">
              <BookOpen className="w-12 h-12 text-[#176D76]/45 mx-auto mb-3" aria-hidden="true" />
              <h3 className="text-[20px] font-bold text-[#273D40] dark:text-white mb-2">কোনো ফতোয়া পাওয়া যায়নি</h3>
              <p className="text-[15.5px] text-[#657879] dark:text-[#AFC6C8] max-w-sm mx-auto mb-5 leading-relaxed">
                আপনার অনুসন্ধানের সাথে মিলে এমন কোনো ফতোয়া পাওয়া যায়নি। অন্য শব্দ দিয়ে আবার চেষ্টা করুন।
              </p>
              <button
                onClick={resetAllFilters}
                aria-label="সকল ফতোয়া দেখুন"
                className="min-h-[44px] px-6 bg-[#176D76] text-white rounded-full text-[15px] font-bold hover:bg-[#12545D] transition-colors cursor-pointer"
              >
                সব ফতোয়া দেখুন
              </button>
            </div>
          )}
        </div>

        {/* Pagination */}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-12">
            <button
              onClick={() => {
                setCurrentPage(p => Math.max(1, p - 1));
                setExpandedId(0);
                if (resultsRef.current) resultsRef.current.scrollIntoView({ behavior: 'smooth' });
              }}
              disabled={currentPage === 1}
              className="min-h-[46px] px-5 border border-[#DCE7E9] dark:border-[#245259] rounded-full bg-white dark:bg-[#0F2428] hover:border-[#176D76] hover:bg-[#E5F0F2] disabled:opacity-40 transition-colors text-[#176D76] dark:text-[#7AD1DA] font-bold text-[15px] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              title="পূর্ববর্তী পৃষ্ঠা"
              aria-label="পূর্ববর্তী পৃষ্ঠা"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              <span>আগে</span>
            </button>

            <span className="text-[15px] font-bold text-[#273D40] dark:text-white px-2">
              {toBengaliNumber(currentPage)} / {toBengaliNumber(totalPages)}
            </span>

            <button
              onClick={() => {
                setCurrentPage(p => Math.min(totalPages, p + 1));
                setExpandedId(0);
                if (resultsRef.current) resultsRef.current.scrollIntoView({ behavior: 'smooth' });
              }}
              disabled={currentPage === totalPages}
              className="min-h-[46px] px-5 border border-[#DCE7E9] dark:border-[#245259] rounded-full bg-white dark:bg-[#0F2428] hover:border-[#176D76] hover:bg-[#E5F0F2] disabled:opacity-40 transition-colors text-[#176D76] dark:text-[#7AD1DA] font-bold text-[15px] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              title="পরবর্তী পৃষ্ঠা"
              aria-label="পরবর্তী পৃষ্ঠা"
            >
              <span>পরে</span>
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

