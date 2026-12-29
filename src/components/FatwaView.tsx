import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Filter, BookOpen, ChevronLeft, ChevronRight, HelpCircle, ChevronUp, ChevronDown, Loader2, RotateCcw, LayoutGrid, CheckCircle2, Sparkles, Share2, Copy, Link as LinkIcon } from 'lucide-react';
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

// Skeleton Card for zero layout shift (CLS = 0)
const FatwaSkeletonCard = React.memo(() => (
  <div className="bg-white dark:bg-[#0c2027] border border-black/10 dark:border-[#1c434f] rounded-xl overflow-hidden shadow-sm p-5 sm:p-7 animate-pulse">
    <div className="flex items-start gap-4">
      <div className="w-10 h-10 sm:w-11 sm:h-11 bg-slate-200 dark:bg-[#15343e] rounded-xl flex-shrink-0 mt-0.5"></div>
      <div className="flex-1 space-y-3">
        <div className="h-5 bg-slate-200 dark:bg-[#15343e] rounded-md w-3/4"></div>
        <div className="h-4 bg-slate-100 dark:bg-[#102931] rounded-md w-full"></div>
        <div className="flex gap-2 pt-1">
          <div className="h-6 w-24 bg-slate-200 dark:bg-[#15343e] rounded-md"></div>
          <div className="h-6 w-20 bg-slate-100 dark:bg-[#102931] rounded-md"></div>
        </div>
      </div>
    </div>
  </div>
));

// Memoized FatwaCard component for performance
const FatwaCard = React.memo(({ 
  fatwa, 
  index, 
  isExpanded, 
  onToggleExpand, 
  selectCategory, 
  meta, 
  searchTerm, 
  maxSearchScore,
  toBengaliNumber 
}: any) => {
  const idParts = fatwa.Link?.split('/').filter(Boolean) || [];
  const fatwaId = idParts[idParts.length - 1] || '';
  const fatwaPath = getFatwaPath(fatwaId);
  const plainQuestion = fatwa.Question?.replace(/<[^>]+>/g, '').slice(0, 60) || '';

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (fatwaId) {
      const url = `${SITE_URL}${fatwaPath}`;
      navigator.clipboard.writeText(url);
      alert('ফতোয়ার লিংক কপি করা হয়েছে!');
    }
  };

  return (
    <div 
      id={`fatwa-${fatwaId}`}
      className="bg-white dark:bg-[#0c2027] border border-black/10 dark:border-[#1c434f] hover:border-[#2b7284]/60 rounded-xl overflow-hidden shadow-sm transition-all duration-200 scroll-mt-24"
    >
      {/* Header Section */}
      <div 
        className="p-5 sm:p-7 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-[#0e2730]/50 transition-colors"
        onClick={() => onToggleExpand(index, fatwa)}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={`ফতোয়া বিস্তারিত দেখুন: ${plainQuestion}`}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggleExpand(index, fatwa); }}
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#123944]/10 dark:bg-[#123944]/40 text-[#123944] dark:text-[#7fd4e6] border border-[#1b4e5b]/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 font-serif font-bold text-lg">
            প্র
          </div>
          
          <div className="flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 
                className="text-base sm:text-lg font-serif text-gray-900 dark:text-white leading-relaxed font-bold pr-8" 
                dangerouslySetInnerHTML={{ __html: fatwa.Question }} 
              />
              {isExpanded ? (
                <ChevronUp className="text-[#174653] dark:text-[#deb37d] w-5 h-5 flex-shrink-0" />
              ) : (
                <ChevronDown className="text-gray-500 dark:text-white/50 group-hover:text-[#174653] dark:group-hover:text-[#deb37d] w-5 h-5 flex-shrink-0" />
              )}
            </div>
            
            {!isExpanded && (
              <p className="text-sm text-gray-600 dark:text-gray-300 font-serif leading-relaxed mb-3 opacity-90">
                {getAnswerPreview(fatwa.Answer, 130)}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 mt-1">
              <a
                href={getCategoryPath(fatwa.Category)}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  selectCategory(fatwa.Category);
                }}
                aria-label={`${fatwa.Category} ক্যাটাগরির ফতোয়া দেখুন`}
                className="bg-[#123944]/10 hover:bg-[#123944]/20 text-[#123944] dark:text-[#7fd4e6] dark:bg-[#123944]/30 border border-[#1b4e5b]/20 px-2.5 py-1 text-xs rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-[#123944]"
              >
                <span>{meta?.icon || '📌'}</span>
                <span>{fatwa.Category}</span>
              </a>

              {fatwa.Subcategory && fatwa.Subcategory !== 'Unknown' && (
                <span className="bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-white/70 px-2.5 py-1 text-xs rounded-md font-medium">
                  {fatwa.Subcategory}
                </span>
              )}

              {searchTerm && fatwa.searchScore !== undefined && (
                <span className="text-[11px] px-2 py-0.5 rounded font-bold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20">
                  মিল: {toBengaliNumber(Math.max(15, Math.min(100, Math.round((fatwa.searchScore / Math.max(1, maxSearchScore)) * 100))))}%
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Answer Section */}
      {isExpanded && (
        <div className="border-t border-black/5 dark:border-[#1c434f] p-5 sm:p-8 bg-slate-50/50 dark:bg-[#07161c]">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 sm:w-11 sm:h-11 bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 font-serif font-bold text-lg">
              উ
            </div>
            
            <div className="flex-1 overflow-hidden">
              <div 
                className="text-gray-800 dark:text-[#f2f2f2]/90 text-[15px] sm:text-base leading-relaxed mb-6 font-serif break-words"
                dangerouslySetInnerHTML={{ __html: fatwa.Answer }} 
              />
              
              <div className="border-t border-dashed border-gray-200 dark:border-[#1c434f] pt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-gray-600 dark:text-white/70 font-medium">
                  মাসিক আল কাউসার প্রশ্নোত্তর ও ফতোয়া বিভাগ
                </span>
                <div className="flex flex-wrap items-center gap-4">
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
                      className="text-xs text-gray-600 hover:text-[#174653] dark:text-gray-300 dark:hover:text-[#deb37d] font-semibold flex items-center gap-1 transition-colors focus:outline-none focus:ring-1 focus:ring-[#174653] rounded"
                      title="ফতোয়ার স্থায়ী পেজ"
                    >
                      <span>স্থায়ী লিংক</span>
                    </a>
                  )}

                  <button 
                    onClick={handleCopyLink}
                    className="text-xs text-gray-600 hover:text-[#174653] dark:text-gray-300 dark:hover:text-[#deb37d] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#174653] rounded"
                    title="লিংক কপি করুন"
                    aria-label="ফতোয়ার লিংক কপি করুন"
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>লিংক কপি</span>
                  </button>
                  
                  {fatwa.Link && (
                    <a 
                      href={fatwa.Link} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-xs text-[#174653] dark:text-[#deb37d] hover:underline font-semibold flex items-center gap-1 focus:outline-none focus:ring-1 focus:ring-[#174653] rounded"
                      aria-label="মাসিক আল কাউসার ওয়েবসাইট থেকে মূল ফতোয়া দেখুন"
                    >
                      <span>মূল ফতোয়া দেখুন</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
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
    <div className="max-w-7xl mx-auto px-4 sm:px-8 md:px-12 py-8 md:py-14 relative z-20">
      
      {/* Header Banner: Deep Starry Oceanic Teal */}
      <div className="bg-gradient-to-br from-[#091a1f] via-[#0f2d36] to-[#174653] text-white border border-[#205260]/60 rounded-2xl p-6 sm:p-10 mb-10 shadow-xl shadow-[#091a1f]/35 relative overflow-hidden">
        {/* Subtle Starry Background Accents */}
        <div className="absolute top-3 right-16 w-1.5 h-1.5 rounded-full bg-white/70 blur-[0.5px] pointer-events-none animate-pulse"></div>
        <div className="absolute top-12 right-48 w-1 h-1 rounded-full bg-white/50 blur-[0.5px] pointer-events-none"></div>
        <div className="absolute bottom-8 right-28 w-2 h-2 rounded-full bg-[#deb37d]/80 blur-[0.5px] pointer-events-none"></div>
        <div className="absolute top-8 left-1/2 w-1 h-1 rounded-full bg-white/40 pointer-events-none"></div>
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-[#1f5d6f]/25 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-gradient-to-tr from-[#123944] to-[#205f70] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-[#091a1f]/50 border border-[#2f7d92]/40 flex-shrink-0">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#deb37d]/15 text-[#deb37d] text-xs font-bold uppercase tracking-wider mb-2 border border-[#deb37d]/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>প্রামাণ্য শরয়ী সমাধান</span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-white leading-tight">
                মাসিক আল কাউসারের ফতোয়া
              </h1>
              <p className="text-[#d5e8ed] text-sm sm:text-base font-serif mt-1 max-w-2xl leading-relaxed">
                জীবনঘনিষ্ঠ বিভিন্ন জিজ্ঞাসা ও তার প্রামাণ্য শরয়ী সমাধান। বিষয়ভিত্তিক ক্যাটাগরি ও উপ-ক্যাটাগরির আলোকে সাজানো হয়েছে।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto bg-[#0a1e24]/75 backdrop-blur-md border border-[#205260]/60 px-5 py-3.5 rounded-xl shadow-inner">
            <div className="text-right">
              <span className="block text-2xl font-bold font-serif text-[#deb37d] leading-none">
                {isLoading || !isFullDbLoaded ? TOTAL_FATWA_COUNT_BN : toBengaliNumber(fatwas.length)}
              </span>
              <span className="text-[11px] text-[#d5eaf0] font-medium">সর্বমোট ফতোয়া</span>
            </div>
            <div className="w-px h-8 bg-white/15 mx-1"></div>
            <div>
              <span className="block text-2xl font-bold font-serif text-white leading-none">
                {isLoading ? '১৫' : toBengaliNumber(categories.length - 1)}
              </span>
              <span className="text-[11px] text-[#d5eaf0] font-medium">ক্যাটাগরি</span>
            </div>
          </div>
        </div>
      </div>

      {/* Category Section: বিষয়ভিত্তিক ক্যাটাগরি */}
      <div className="mb-12">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-[#174653] dark:text-[#deb37d]" />
            <h2 className="text-lg sm:text-xl font-serif font-bold text-gray-900 dark:text-white tracking-wide">
              বিষয়ভিত্তিক ক্যাটাগরি
            </h2>
          </div>
          {selectedCategory !== 'All' && (
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                selectCategory('All');
              }}
              aria-label="সকল ক্যাটাগরি দেখুন"
              className="text-xs text-[#174653] dark:text-[#deb37d] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>সকল ক্যাটাগরি দেখুন</span>
            </a>
          )}
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          
          {/* All Categories Link */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              selectCategory('All');
            }}
            aria-label="সকল ফতোয়া ক্যাটাগরি"
            className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
              selectedCategory === 'All'
                ? 'bg-gradient-to-br from-[#0f2d36] to-[#184956] text-white border-[#2b7284] shadow-lg shadow-[#091a1f]/35 scale-[1.02]'
                : 'bg-white dark:bg-[#0c2027] border-black/10 dark:border-[#1c434f] hover:border-[#2b7284] hover:bg-[#0f2d36]/5 dark:hover:bg-[#0f2d36]/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl">📚</span>
              {selectedCategory === 'All' && <CheckCircle2 className="w-4 h-4 text-[#deb37d]" />}
            </div>
            <div>
              <h3 className={`font-serif font-bold text-sm sm:text-base leading-tight ${selectedCategory === 'All' ? 'text-white' : 'text-gray-900 dark:text-white'}`}>
                সকল ফতোয়া
              </h3>
              <p className={`text-[11px] mt-1 font-medium ${selectedCategory === 'All' ? 'text-[#cde5ea]' : 'text-gray-600 dark:text-white/60'}`}>
                {isLoading ? `${TOTAL_FATWA_COUNT_BN} টি ফতোয়া` : `${toBengaliNumber(fatwas.length)} টি ফতোয়া`}
              </p>
            </div>
          </a>

          {/* Individual Category Cards */}
          {categories.filter(c => c !== 'All').map(cat => {
            const meta = CATEGORY_META[cat] || { icon: '📌', title: cat, description: '' };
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
                className={`p-4 rounded-xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between group ${
                  isSelected
                    ? 'bg-gradient-to-br from-[#0f2d36] to-[#184956] text-white border-[#2b7284] shadow-lg shadow-[#091a1f]/35 scale-[1.02]'
                    : 'bg-white dark:bg-[#0c2027] border-black/10 dark:border-[#1c434f] hover:border-[#2b7284] hover:bg-[#0f2d36]/5 dark:hover:bg-[#0f2d36]/40'
                }`}
                title={meta.description}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl">{meta.icon}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-[#deb37d]" />}
                </div>
                <div>
                  <h3 className={`font-serif font-bold text-sm sm:text-base leading-tight group-hover:text-[#174653] dark:group-hover:text-[#deb37d] ${
                    isSelected ? 'text-white group-hover:text-white' : 'text-gray-900 dark:text-white'
                  }`}>
                    {cat}
                  </h3>
                  <p className={`text-[11px] mt-1 font-medium ${
                    isSelected ? 'text-[#cde5ea]' : 'text-gray-600 dark:text-white/60'
                  }`}>
                    {isLoading ? 'ফতোয়া তালিকা' : `${toBengaliNumber(count)} টি ফতোয়া`}
                  </p>
                </div>
              </a>
            );
          })}
        </div>

        {/* Active Category Subcategories Chips */}
        {selectedCategory !== 'All' && subcategories.length > 1 && (
          <div className="mt-5 p-4 bg-[#0f2d36]/5 dark:bg-[#0c2027] border border-[#205260]/30 rounded-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold text-[#174653] dark:text-[#deb37d] uppercase tracking-wider">
                🏷️ {selectedCategory} এর উপ-বিভাগসমূহ:
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSubSelected
                        ? 'bg-[#123944] text-white shadow-sm font-bold border border-[#276e80]'
                        : 'bg-white dark:bg-[#09181d] text-gray-700 dark:text-white/80 border border-black/10 dark:border-[#1c434f] hover:border-[#276e80]/50'
                    }`}
                  >
                    <span>{sub === 'All' ? `সকল ${selectedCategory}` : sub}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isSubSelected ? 'bg-black/20 text-[#deb37d]' : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-white/60'
                    }`}>
                      {toBengaliNumber(subCount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Search and Filter Section */}
      <div ref={resultsRef} className="scroll-mt-20">
        <div className="bg-white dark:bg-[#0c2027] border border-black/10 dark:border-[#1c434f] p-4 sm:p-6 mb-8 rounded-xl shadow-sm flex flex-col md:flex-row gap-4">
          <div className="relative flex-1 flex">
            <input 
              type="text" 
              placeholder="ফতোয়া বা মাসআলা অনুসন্ধান করুন... (যেমন: নামাযে ভুল, ওযু, সেহরি, কসর)" 
              aria-label="ফতোয়া বা মাসআলা অনুসন্ধান করুন"
              className="w-full pl-4 pr-14 py-3 bg-slate-50 dark:bg-[#08171c] border-2 border-black/10 dark:border-[#1c434f] rounded-lg focus:border-[#205e70] dark:focus:border-[#2b7284] focus:ring-4 focus:ring-[#205e70]/20 outline-none text-gray-900 dark:text-white transition-all shadow-sm"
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
              }}
              className="absolute right-1 top-1 bottom-1 px-4 bg-[#123944] hover:bg-[#194e5c] text-white rounded-md flex items-center justify-center transition-colors cursor-pointer shadow-sm"
              title="অনুসন্ধান করুন"
              aria-label="অনুসন্ধান করুন"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            {/* Category Dropdown Filter */}
            <div className="relative w-full sm:w-48">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#174653] dark:text-[#deb37d] w-4 h-4 pointer-events-none" />
              <select 
                className="w-full pl-9 pr-4 py-3 bg-slate-50 dark:bg-[#08171c] border border-black/10 dark:border-[#1c434f] rounded-lg focus:border-[#205e70] outline-none text-gray-900 dark:text-white appearance-none cursor-pointer text-sm"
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

            {/* Subcategory Dropdown if Category is selected */}
            {selectedCategory !== 'All' && subcategories.length > 1 && (
              <div className="relative w-full sm:w-48">
                <select 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-[#08171c] border border-black/10 dark:border-[#1c434f] rounded-lg focus:border-[#205e70] outline-none text-gray-900 dark:text-white appearance-none cursor-pointer text-sm"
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
                className="px-4 py-3 border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                title="ফিল্টার ক্লিয়ার করুন"
                aria-label="ফিল্টার রিসেট করুন"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>রিসেট</span>
              </button>
            )}
          </div>
        </div>

        {/* Results Count & Current Active Filters Summary */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="text-gray-600 dark:text-white/60 font-medium">
            সর্বমোট <strong className="text-[#174653] dark:text-[#deb37d] font-bold">{isLoading ? '...' : toBengaliNumber(filteredFatwas.length)}</strong> টি ফতোয়া পাওয়া গেছে
            {selectedCategory !== 'All' && (
              <span className="ml-2 inline-flex items-center gap-1 bg-[#123944]/10 dark:bg-[#123944]/40 text-[#123944] dark:text-[#7fd4e6] border border-[#1b4e5b]/20 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                ক্যাটাগরি: {selectedCategory}
              </span>
            )}
            {selectedSubcategory !== 'All' && (
              <span className="ml-1 inline-flex items-center gap-1 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-white/70 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                উপ-বিভাগ: {selectedSubcategory}
              </span>
            )}
            {searchTerm && (
              <span className="ml-1 inline-flex items-center gap-1 bg-[#123944]/10 dark:bg-[#123944]/30 text-[#174653] dark:text-[#7fd4e6] border border-[#1b4e5b]/20 px-2.5 py-0.5 rounded-full text-xs">
                অনুসন্ধান: "{searchTerm}"
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <div className="text-xs text-gray-500 dark:text-white/50 font-bold uppercase tracking-widest">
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
                className="px-6 py-3 bg-[#123944] hover:bg-[#194e5c] text-white rounded-xl text-sm font-bold transition-colors cursor-pointer shadow-sm"
              >
                সকল {TOTAL_FATWA_COUNT_BN}টি ফতোয়া ব্রাউজ করুন
              </button>
            </div>
          )}

          {!isLoading && currentFatwas.length === 0 && (
            <div className="text-center py-20 bg-white dark:bg-[#0c2027] border border-black/10 dark:border-[#1c434f] rounded-xl">
              <BookOpen className="w-12 h-12 text-gray-300 dark:text-white/20 mx-auto mb-4" />
              <h3 className="text-xl font-serif text-gray-700 dark:text-white/70 mb-2">কোনো ফতোয়া পাওয়া যায়নি</h3>
              <p className="text-sm text-gray-600 dark:text-white/60 max-w-sm mx-auto mb-4">
                আপনার অনুসন্ধানের সাথে মিলে এমন কোনো ফতোয়া পাওয়া যায়নি। অন্য কোনো শব্দ দিয়ে অনুসন্ধান করুন।
              </p>
              <button
                onClick={resetAllFilters}
                aria-label="সকল ফতোয়া দেখুন"
                className="px-5 py-2.5 bg-[#123944] text-white rounded-lg text-xs font-bold hover:bg-[#194e5c] transition-colors cursor-pointer"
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
              className="p-2.5 border border-black/10 dark:border-[#1c434f] rounded-lg hover:border-[#205e70] dark:hover:border-[#2b7284] disabled:opacity-30 transition-colors text-gray-900 dark:text-white cursor-pointer disabled:cursor-not-allowed"
              title="পূর্ববর্তী পৃষ্ঠা"
              aria-label="পূর্ববর্তী পৃষ্ঠা"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <span className="text-xs font-bold tracking-widest uppercase text-gray-600 dark:text-white/60 px-3">
              পৃষ্ঠা {toBengaliNumber(currentPage)} / {toBengaliNumber(totalPages)}
            </span>

            <button 
              onClick={() => { 
                setCurrentPage(p => Math.min(totalPages, p + 1)); 
                setExpandedId(0);
                if (resultsRef.current) resultsRef.current.scrollIntoView({ behavior: 'smooth' });
              }} 
              disabled={currentPage === totalPages} 
              className="p-2.5 border border-black/10 dark:border-[#1c434f] rounded-lg hover:border-[#205e70] dark:hover:border-[#2b7284] disabled:opacity-30 transition-colors text-gray-900 dark:text-white cursor-pointer disabled:cursor-not-allowed"
              title="পরবর্তী পৃষ্ঠা"
              aria-label="পরবর্তী পৃষ্ঠা"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

