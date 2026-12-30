import { BookOpen, Calendar, HandHeart, Info, MapPin, Moon, Sun, Map as MapIcon, Star } from 'lucide-react';
import React, { useState, useEffect, Suspense, lazy } from 'react';
import { hajjData, DayGuide, Prayer, Action } from './data';
import { FatwaView } from './components/FatwaView';
import {
  ActiveView,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  parseCurrentRoute,
  updateDocumentSeo,
} from './utils/routes';

declare const __FATWA_COUNT__: number;
const toBengaliDigits = (num: number): string => {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/\d/g, (d) => bn[parseInt(d, 10)] ?? d);
};

// Lazy loaded views to reduce initial bundle and unused JS
const HajjMap = lazy(() => import('./components/HajjMap').then(m => ({ default: m.HajjMap })));
const ArticleView = lazy(() => import('./components/ArticleView').then(m => ({ default: m.ArticleView })));
const BookmarkView = lazy(() => import('./components/BookmarkView').then(m => ({ default: m.BookmarkView })));

const SectionHeader: React.FC<{ title: string, icon: any }> = ({ title, icon: Icon }) => (
  <div className="flex items-center gap-3 border-b border-black/10 dark:border-white/10 pb-3 mb-8">
    <div className="text-[#c48c48]">
      <Icon className="w-5 h-5" />
    </div>
    <h2 className="text-lg font-serif text-gray-900 dark:text-[#f7eee1] tracking-widest">{title}</h2>
  </div>
);

const PrayerCard: React.FC<{ 
  prayer: Prayer;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}> = ({ prayer, isBookmarked, onToggleBookmark }) => (
  <div className="bg-white dark:bg-[#12242c] border border-black/10 dark:border-[#22404c] p-6 mb-6 group hover:border-[#c48c48]/60 transition-colors relative overflow-hidden shadow-sm dark:shadow-none">
    <div className="absolute top-0 right-0 w-16 h-16 border-t border-r border-[#c48c48] opacity-0 group-hover:opacity-30 transition-opacity"></div>
    <div className="flex items-start justify-between mb-5 border-b border-black/10 dark:border-white/10 pb-4">
      <h3 className="font-serif text-[#c48c48] flex items-center gap-3 text-xl pr-8">
        <HandHeart className="w-5 h-5 opacity-80" />
        <span className="leading-snug">{prayer.scenario}</span>
      </h3>
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onToggleBookmark();
        }}
        className={`p-2 transition-colors duration-200 border rounded-md cursor-pointer ${
          isBookmarked 
            ? 'text-[#c48c48] bg-[#c48c48]/15 border-[#c48c48]/40 hover:bg-[#c48c48]/25'
            : 'text-gray-500 dark:text-white/40 hover:text-[#c48c48] hover:bg-[#c48c48]/10 border-black/10 dark:border-white/10'
        }`}
        title={isBookmarked ? 'বুকমার্ক থেকে মুছুন' : 'বুকমার্ক করুন'}
        aria-label={isBookmarked ? 'বুকমার্ক থেকে মুছুন' : 'বুকমার্ক করুন'}
      >
        <Star className={`w-4 h-4 ${isBookmarked ? 'fill-[#c48c48]' : ''}`} />
      </button>
    </div>
    
    <div className="space-y-5">
      <p className="arabic-callout" dir="rtl">
        {prayer.arabic}
      </p>
      
      {prayer.pronunciation && (
        <div className="bg-slate-50 dark:bg-[#182f3a] p-5 border border-black/5 dark:border-[#22404c]">
          <span className="text-[10px] font-bold text-gray-400 dark:text-white/40 uppercase tracking-widest mb-2 block">উচ্চারণ</span>
          <p className="text-gray-600 dark:text-white/70 text-[15px] leading-relaxed">{prayer.pronunciation}</p>
        </div>
      )}
      
      <div className="bg-slate-50 dark:bg-[#182f3a] p-5 border-l-2 border-[#c48c48]">
        <span className="text-[10px] font-bold text-[#c48c48] uppercase tracking-widest mb-2 block">অর্থ</span>
        <p className="text-gray-700 dark:text-[#f7eee1]/80 text-[15px] leading-relaxed">{prayer.meaning}</p>
      </div>
    </div>
  </div>
);

const ActionItem: React.FC<{ 
  action: Action;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}> = ({ action, isBookmarked, onToggleBookmark }) => (
  <div className="flex gap-4 mb-5 items-start justify-between group w-full">
    <div className="flex gap-4 items-start flex-1">
      <div className="mt-1">
        <span className="inline-block border border-[#c48c48]/50 text-[#c48c48] px-2 py-1 text-[10px] tracking-widest font-bold whitespace-nowrap bg-[#c48c48]/5 rounded-sm">
          {action.type}
        </span>
      </div>
      <p className="text-gray-600 dark:text-white/70 text-[15px] leading-relaxed">{action.description}</p>
    </div>
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggleBookmark();
      }}
      className={`p-1.5 rounded transition-colors cursor-pointer ${
        isBookmarked 
          ? 'text-[#c48c48] hover:bg-[#c48c48]/10' 
          : 'text-gray-400 dark:text-white/20 hover:text-[#c48c48] hover:bg-black/5 dark:hover:bg-white/5'
      }`}
      title={isBookmarked ? 'বুকমার্ক থেকে মুছুন' : 'বুকমার্ক করুন'}
      aria-label={isBookmarked ? 'বুকমার্ক থেকে মুছুন' : 'বুকমার্ক করুন'}
    >
      <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#c48c48]' : ''}`} />
    </button>
  </div>
);

const DaySection: React.FC<{ 
  data: DayGuide;
  bookmarkedDuas: string[];
  bookmarkedActions: string[];
  onToggleDuaBookmark: (scenario: string) => void;
  onToggleActionBookmark: (description: string) => void;
}> = ({ data, bookmarkedDuas, bookmarkedActions, onToggleDuaBookmark, onToggleActionBookmark }) => (
  <div className="bg-slate-50 dark:bg-[#12242c] border border-black/10 dark:border-[#22404c] overflow-hidden mb-12 relative rounded-xl">
    <div className="bg-white dark:bg-[#0c1a20] p-8 md:p-10 border-b border-black/10 dark:border-[#22404c] relative overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-t from-slate-100 dark:from-[#09151a] via-transparent to-transparent opacity-60 pointer-events-none"></div>
      <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
         <div className="w-full h-full bg-[repeating-linear-gradient(45deg,rgba(0,0,0,1)_0,rgba(0,0,0,1)_1px,transparent_0,transparent_50%)] dark:bg-[repeating-linear-gradient(45deg,rgba(255,255,255,1)_0,rgba(255,255,255,1)_1px,transparent_0,transparent_50%)] bg-[length:20px_20px]"></div>
      </div>
      
      <div className="relative z-10 text-center sm:text-left">
        <div className="text-xs uppercase tracking-[0.3em] text-[#c48c48] font-bold mb-3">{data.day}</div>
        <h2 className="text-3xl md:text-4xl font-serif text-gray-900 dark:text-[#f7eee1] leading-tight">{data.title}</h2>
      </div>
    </div>
    
    <div className="p-8 md:p-12">
      <div className="border-l-2 border-[#c48c48]/60 pl-6 mb-12 text-gray-600 dark:text-white/60 leading-relaxed text-base md:text-lg max-w-4xl font-serif italic">
        <p>{data.intro}</p>
      </div>
      
      <div className="grid lg:grid-cols-2 gap-12 lg:gap-16">
        <div>
          <SectionHeader title="আমলসমূহ (Actions & Rites)" icon={MapPin} />
          <div className="space-y-2">
            {data.actions.map((action, idx) => (
              <ActionItem 
                key={idx} 
                action={action} 
                isBookmarked={bookmarkedActions.includes(action.description)}
                onToggleBookmark={() => onToggleActionBookmark(action.description)}
              />
            ))}
          </div>
        </div>
        
        <div>
          <SectionHeader title="মাসনুন দোয়া (Prayers)" icon={BookOpen} />
          <div>
            {data.prayers.map((prayer, idx) => (
              <PrayerCard 
                key={idx} 
                prayer={prayer} 
                isBookmarked={bookmarkedDuas.includes(prayer.scenario)}
                onToggleBookmark={() => onToggleDuaBookmark(prayer.scenario)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default function App() {
  const [blessingVisible, setBlessingVisible] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>(() => parseCurrentRoute().view);

  const navigateToView = (view: ActiveView, resetToHome = false) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const pathMap: Record<ActiveView, string> = {
        fatwa: '/',
        guide: '/guide/',
        articles: '/articles/',
        bookmarks: '/bookmarks/',
      };
      const targetPath = pathMap[view];
      if (view !== 'fatwa' || resetToHome) {
        if (window.location.pathname !== targetPath || window.location.hash) {
          window.history.pushState(null, '', targetPath);
        }
      }
      if (view === 'guide') {
        updateDocumentSeo(
          'সহজ হজ্জ গাইড ও ইন্টারেক্টিভ ম্যাপ | মাসিক আল কাউসারের ফতোয়া',
          'হজ্জ ও ওমরাহর বিস্তারিত নিয়মকানুন, মিনা-আরাফাহ-মুযদালিফার আমল, দোয়া ও ইন্টারেক্টিভ হজ্জ ম্যাপ।',
          '/guide/'
        );
      } else if (view === 'articles') {
        updateDocumentSeo(
          'ইসলামিক প্রবন্ধ ও নিবন্ধসমূহ | মাসিক আল কাউসারের ফতোয়া',
          'হজ্জ, ওমরাহ ও সমসাময়িক ইসলামিক বিষয়াবলী নিয়ে প্রামাণ্য প্রবন্ধ ও নিবন্ধসমূহ।',
          '/articles/'
        );
      } else if (view === 'bookmarks') {
        updateDocumentSeo(
          'সংরক্ষিত বুকমার্ক | মাসিক আল কাউসারের ফতোয়া',
          'আপনার বুকমার্ক করা মাসনূন দোয়া ও গুরুত্বপূর্ণ আমলসমূহের তালিকা।',
          '/bookmarks/'
        );
      } else if (resetToHome) {
        updateDocumentSeo(DEFAULT_TITLE, DEFAULT_DESCRIPTION, '/');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseCurrentRoute();
      setActiveView(parsed.view);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [bookmarkedDuas, setBookmarkedDuas] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('bookmarked_duas') || '[]');
    } catch {
      return [];
    }
  });

  const [bookmarkedActions, setBookmarkedActions] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('bookmarked_actions') || '[]');
    } catch {
      return [];
    }
  });

  const toggleDuaBookmark = (scenario: string) => {
    setBookmarkedDuas(prev => {
      const updated = prev.includes(scenario)
        ? prev.filter(s => s !== scenario)
        : [...prev, scenario];
      localStorage.setItem('bookmarked_duas', JSON.stringify(updated));
      return updated;
    });
  };

  const toggleActionBookmark = (description: string) => {
    setBookmarkedActions(prev => {
      const updated = prev.includes(description)
        ? prev.filter(d => d !== description)
        : [...prev, description];
      localStorage.setItem('bookmarked_actions', JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B1B1D] text-[#273D40] dark:text-[#EAF3F4] font-sans selection:bg-[#176D76]/15 selection:text-[#12545D] overflow-x-hidden transition-colors duration-200">
      {/* Refined Editorial Header with Distinct Top Accent Border & Crisp White Surface */}
      <nav className="sticky top-0 z-50 bg-white/95 dark:bg-[#0B1D20]/95 backdrop-blur-md border-b border-[#CBE0E3] dark:border-[#1B3C41] shadow-[0_6px_24px_-14px_rgba(18,84,93,0.18)]">
        {/* Multi-tone Deep Teal → Olive-Gold → Primary Teal Top Accent Strip */}
        <div
          className="h-1.5 w-full bg-gradient-to-r from-[#12545D] via-[#A2A044] to-[#176D76]"
          style={{ minHeight: '6px' }}
          aria-hidden="true"
        ></div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-3.5">
            {/* Brand Identity */}
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateToView('fatwa', true);
              }}
              className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
              aria-label="মাসিক আল কাউসারের ফতোয়া হোমপেজ"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-[#176D76] to-[#12545D] rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ring-1 ring-[#A2A044]/35">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[16.5px] sm:text-[18.5px] font-bold text-[#12545D] dark:text-white leading-tight group-hover:text-[#176D76] transition-colors">
                  মাসিক আল কাউসারের ফতোয়া
                </span>
                <span className="text-[12px] sm:text-[12.5px] text-[#657879] dark:text-[#9CB7BA] font-medium leading-snug mt-0.5 truncate">
                  {toBengaliDigits(__FATWA_COUNT__)}টি প্রামাণ্য প্রশ্নোত্তর
                </span>
              </div>
            </a>

            {/* Desktop Inline Navigation */}
            <div className="hidden md:flex items-center gap-1 lg:gap-2">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToView('fatwa', true);
                }}
                aria-label="ফতোয়া ও মাসায়েল ট্যাব"
                className={`px-4 py-2 rounded-full text-[15px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'fatwa'
                    ? 'text-[#12545D] dark:text-white bg-[#E5F0F2] dark:bg-[#173A40] border border-[#CBE0E3] dark:border-[#245259]'
                    : 'text-[#273D40] dark:text-[#B9D0D2] hover:text-[#176D76] hover:bg-[#F4F8F9] dark:hover:bg-[#132E33]'
                }`}
              >
                ফতোয়া ও মাসায়েল
              </a>
              <a
                href="/guide/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToView('guide');
                }}
                aria-label="হজ্জ গাইড ট্যাব"
                className={`px-4 py-2 rounded-full text-[15px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'guide'
                    ? 'text-[#12545D] dark:text-white bg-[#E5F0F2] dark:bg-[#173A40] border border-[#CBE0E3] dark:border-[#245259]'
                    : 'text-[#273D40] dark:text-[#B9D0D2] hover:text-[#176D76] hover:bg-[#F4F8F9] dark:hover:bg-[#132E33]'
                }`}
              >
                হজ্জ গাইড
              </a>
              <a
                href="/articles/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToView('articles');
                }}
                aria-label="প্রবন্ধসমূহ ট্যাব"
                className={`px-4 py-2 rounded-full text-[15px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'articles'
                    ? 'text-[#12545D] dark:text-white bg-[#E5F0F2] dark:bg-[#173A40] border border-[#CBE0E3] dark:border-[#245259]'
                    : 'text-[#273D40] dark:text-[#B9D0D2] hover:text-[#176D76] hover:bg-[#F4F8F9] dark:hover:bg-[#132E33]'
                }`}
              >
                প্রবন্ধসমূহ
              </a>
            </div>

            {/* Right Controls: Bookmarks Pill + Theme Toggle */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <a
                href="/bookmarks/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToView('bookmarks');
                }}
                aria-label="বুকমার্ক ট্যাব"
                className={`hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[14px] font-semibold border transition-colors cursor-pointer ${
                  activeView === 'bookmarks'
                    ? 'bg-[#176D76] text-white border-[#176D76]'
                    : 'bg-[#F4F8F9] dark:bg-[#132E33] text-[#273D40] dark:text-[#EAF3F4] border-[#CBE0E3] dark:border-[#244E54] hover:border-[#176D76] hover:text-[#176D76]'
                }`}
              >
                <Star className="w-4 h-4" />
                <span>সেভ</span>
              </a>

              <button
                onClick={() => setIsDark(!isDark)}
                className="min-w-[40px] min-h-[40px] p-2 rounded-full bg-[#F4F8F9] dark:bg-[#132E33] border border-[#CBE0E3] dark:border-[#244E54] text-[#176D76] dark:text-[#7AD1DA] hover:border-[#176D76] transition-colors cursor-pointer flex items-center justify-center"
                aria-label={isDark ? "লাইট মোড চালু করুন" : "ডার্ক মোড চালু করুন"}
                title={isDark ? "লাইট মোড চালু করুন" : "ডার্ক মোড চালু করুন"}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Compact Pill Tab Strip */}
          <div className="flex md:hidden items-center gap-1.5 pb-3 overflow-x-auto no-scrollbar">
            {[
              { id: 'fatwa' as ActiveView, label: 'ফতোয়া', href: '/' },
              { id: 'guide' as ActiveView, label: 'হজ্জ গাইড', href: '/guide/' },
              { id: 'articles' as ActiveView, label: 'প্রবন্ধ', href: '/articles/' },
              { id: 'bookmarks' as ActiveView, label: 'সেভ', href: '/bookmarks/' },
            ].map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToView(item.id, item.id === 'fatwa');
                }}
                className={`flex-1 text-center whitespace-nowrap px-3 py-2 rounded-full text-[14px] font-semibold transition-colors cursor-pointer ${
                  activeView === item.id
                    ? 'bg-[#176D76] text-white shadow-xs'
                    : 'bg-[#E5F0F2]/75 dark:bg-[#132E33] text-[#273D40] dark:text-[#B9D0D2]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </nav>

      {activeView === 'guide' ? (
        <>
          {/* Hero Section */}
          <div id="overview" className="relative border-b border-black/10 dark:border-white/10">  
        <div className="max-w-7xl mx-auto px-8 md:px-12 py-16 md:py-24 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-7">
              <h2 className="text-[#c48c48] font-serif italic text-xl md:text-2xl mb-6 flex items-center gap-3">
                <Calendar className="w-5 h-5 opacity-70" />
                ৮-১৩ জিলহজ (8th - 13th Dhul Hijjah)
              </h2>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif leading-tight mb-8 text-gray-900 dark:text-[#f7eee1]">
                {hajjData.title.split(' (')[0]} <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-gray-900 to-[#c48c48] dark:from-white dark:to-[#deb37d] italic text-2xl md:text-3xl lg:text-4xl mt-3 block">
                  {hajjData.subtitle}
                </span>
              </h1>
              <div className="flex gap-4 sm:gap-6 mt-10">
                <a href="#rites" className="inline-block px-8 py-4 bg-[#c48c48] text-white dark:text-[#0c1a20] font-bold tracking-widest text-[10px] md:text-xs hover:bg-[#a87132] dark:hover:bg-[#deb37d] transition-colors uppercase text-center rounded-sm shadow-md shadow-[#c48c48]/20">
                  গাইড শুরু করুন
                </a>
                <button 
                  onClick={() => {
                    alert('হজ্জ মাবরুর! (May your Hajj be accepted!)');
                    setBlessingVisible(!blessingVisible);
                  }}
                  className="px-8 py-4 border border-black/20 dark:border-white/20 text-gray-900 dark:text-white font-bold tracking-widest text-[10px] md:text-xs hover:bg-black/5 dark:hover:bg-white/10 transition-colors uppercase rounded-sm">
                  {blessingVisible ? "Hide Blessing" : "Show Blessing"}
                </button>
              </div>
              {blessingVisible && (
                <div className="mt-6 p-4 border-l-2 border-[#c48c48] bg-slate-50 dark:bg-[#182f3a] max-w-md animate-in fade-in slide-in-from-top-2 rounded-r-md">
                  <p className="text-[#c48c48] font-serif italic text-lg leading-relaxed">
                    "হজ্জ মাবরুর, যাম্বুন মাগফুর, সা'য়ুন মাশকুরা"<br />
                    <span className="text-gray-500 dark:text-white/60 text-sm block mt-2 font-sans not-italic">May your Hajj be accepted, your sins forgiven, and your efforts rewarded.</span>
                  </p>
                </div>
              )}
            </div>
            
            <div className="lg:col-span-5 relative hidden md:block mt-8 lg:mt-0">
              <div className="aspect-[4/5] bg-slate-50 dark:bg-[#12242c] border border-black/10 dark:border-[#22404c] overflow-hidden relative group p-10 flex flex-col justify-end rounded-xl">
                <div className="absolute inset-0 bg-gradient-to-t from-[#fbf7f0] dark:from-[#0c1a20] via-[#fbf7f0]/60 dark:via-[#0c1a20]/60 to-transparent z-10 opacity-80"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-full h-full bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0.03)_0,rgba(0,0,0,0.03)_1px,transparent_0,transparent_50%)] dark:bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.02)_0,rgba(255,255,255,0.02)_1px,transparent_0,transparent_50%)] bg-[length:20px_20px]"></div>
                </div>
                <div className="relative z-20">
                   <div className="text-[10px] uppercase tracking-[0.3em] text-[#c48c48] font-bold mb-4">Introduction</div>
                   <div className="space-y-4">
                     {hajjData.intro.map((p, i) => (
                       <p key={i} className="text-gray-600 dark:text-white/60 text-[15px] font-sans leading-relaxed">{p}</p>
                     ))}
                   </div>
                </div>
              </div>
              
              <div className="absolute -top-4 -right-4 w-24 h-24 border-t border-r border-[#c48c48] opacity-50"></div>
              <div className="absolute -bottom-4 -left-4 w-24 h-24 border-b border-l border-[#c48c48] opacity-50"></div>
            </div>

            {/* Mobile intro fallback */}
            <div className="md:hidden space-y-4 border-l-2 pl-5 border-[#c48c48]/50 mt-8">
              {hajjData.intro.map((p, i) => (
                 <p key={i} className="text-gray-600 dark:text-white/60 text-sm font-sans leading-relaxed">{p}</p>
              ))}
            </div>

          </div>
        </div>
      </div>

      {/* Main Content */}
      <main id="rites" className="max-w-7xl mx-auto px-4 md:px-12 py-16 md:py-24 relative z-20 scroll-mt-24">
        
        <div className="mb-20">
          <div className="flex items-center gap-4 mb-8">
            <div className="p-3 bg-[#c48c48]/15 rounded-full">
              <MapIcon className="w-6 h-6 text-[#c48c48]" />
            </div>
            <div>
              <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white">Interactive Hajj Map</h2>
              <p className="text-gray-500 dark:text-white/60 text-sm mt-1">Tap on locations to view integrated actions and prayers</p>
            </div>
          </div>
          <Suspense fallback={
            <div className="h-[600px] w-full rounded-xl bg-slate-100 dark:bg-[#12242c] flex flex-col items-center justify-center text-gray-500">
              <MapIcon className="w-8 h-8 text-[#c48c48] animate-bounce mb-2" />
              <span>ইন্টারেক্টিভ ম্যাপ লোড হচ্ছে...</span>
            </div>
          }>
            <HajjMap locations={[
              { id: '1', name: 'Masjid al-Haram (Kaaba)', coord: [21.4225, 39.8262], dataRef: hajjData.makkahArrival },
              { id: '2', name: 'Safa and Marwa', coord: [21.4227, 39.8280], dataRef: hajjData.makkahArrival },
              { id: '3', name: 'Mina', coord: [21.4133, 39.8933], dataRef: hajjData.days[0] }, // Day 1 details
              { id: '4', name: 'Mount Arafat', coord: [21.3549, 39.9841], dataRef: hajjData.days[1] }, // Day 2 details
              { id: '5', name: 'Muzdalifah', coord: [21.3879, 39.9079], dataRef: hajjData.days[2] } // Muzdalifah is eve of 10th (included in Day 2 night or Day 3)
            ]} />
          </Suspense>
        </div>

        <div className="space-y-8">
          <DaySection 
            data={hajjData.makkahArrival} 
            bookmarkedDuas={bookmarkedDuas}
            bookmarkedActions={bookmarkedActions}
            onToggleDuaBookmark={toggleDuaBookmark}
            onToggleActionBookmark={toggleActionBookmark}
          />
          {hajjData.days.map((day, idx) => (
            <DaySection 
              key={idx} 
              data={day} 
              bookmarkedDuas={bookmarkedDuas}
              bookmarkedActions={bookmarkedActions}
              onToggleDuaBookmark={toggleDuaBookmark}
              onToggleActionBookmark={toggleActionBookmark}
            />
          ))}
          
          <div id="post-hajj" className="py-16 flex items-center justify-center relative scroll-mt-24">
            <div className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/20 to-transparent"></div>
            <div className="bg-[#fbf7f0] dark:bg-[#0c1a20] px-8 relative z-10 flex flex-col items-center">
               <div className="w-4 h-4 border border-[#c48c48] rotate-45 mb-4 bg-white dark:bg-transparent"></div>
               <h2 className="text-[10px] font-bold text-gray-400 dark:text-white/40 uppercase tracking-[0.3em] text-center">হজ্জ পরবর্তী আমল<br/><span className="mt-1 block text-gray-400 dark:text-white/20">Post-Hajj Observances</span></h2>
            </div>
          </div>
          
          <DaySection 
            data={hajjData.tatawafElWida} 
            bookmarkedDuas={bookmarkedDuas}
            bookmarkedActions={bookmarkedActions}
            onToggleDuaBookmark={toggleDuaBookmark}
            onToggleActionBookmark={toggleActionBookmark}
          />
          <DaySection 
            data={hajjData.madinahZiyarat} 
            bookmarkedDuas={bookmarkedDuas}
            bookmarkedActions={bookmarkedActions}
            onToggleDuaBookmark={toggleDuaBookmark}
            onToggleActionBookmark={toggleActionBookmark}
          />
          
        </div>
      </main>
      </>
      ) : activeView === 'articles' ? (
        <Suspense fallback={<div className="max-w-4xl mx-auto px-6 py-24 text-center text-gray-600 dark:text-white/60">প্রবন্ধসমূহ লোড হচ্ছে...</div>}>
          <ArticleView />
        </Suspense>
      ) : activeView === 'fatwa' ? (
        <FatwaView />
      ) : (
        <Suspense fallback={<div className="max-w-4xl mx-auto px-6 py-24 text-center text-gray-600 dark:text-white/60">বুকমার্ক লোড হচ্ছে...</div>}>
          <BookmarkView 
            bookmarkedDuas={bookmarkedDuas}
            bookmarkedActions={bookmarkedActions}
            onToggleDuaBookmark={toggleDuaBookmark}
            onToggleActionBookmark={toggleActionBookmark}
            onNavigateToGuide={() => navigateToView('guide')}
          />
        </Suspense>
      )}

      {/* Editorial Pale-Blue & White Footer inspired by Reference */}
      <footer className="relative bg-[#E5F0F2] dark:bg-[#0D2124] text-[#273D40] dark:text-[#EAF3F4] overflow-hidden border-t border-[#D2E2E5] dark:border-[#1B3C41]">
        {/* Soft organic decorative circle */}
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-white/55 dark:bg-[#176D76]/15 pointer-events-none" aria-hidden="true"></div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-start">
            {/* Brand Summary */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-gradient-to-br from-[#176D76] to-[#12545D] rounded-xl flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-[19px] font-bold text-[#12545D] dark:text-white leading-tight">
                    মাসিক আল কাউসারের ফতোয়া
                  </div>
                  <div className="text-[13px] text-[#657879] dark:text-[#9CB7BA] font-medium">
                    সহজ দ্বীনি সফরসঙ্গী
                  </div>
                </div>
              </div>
              <p className="text-[15px] text-[#4E6365] dark:text-[#B9D0D2] leading-relaxed max-w-md pt-1">
                জীবনঘনিষ্ঠ জিজ্ঞাসা ও মাসিক আল কাউসারের প্রামাণ্য শরয়ী সমাধান, বিষয়ভিত্তিক ক্যাটাগরি ও সহজ অনুসন্ধান ব্যবস্থাসহ।
              </p>
            </div>

            {/* Navigation Links */}
            <div className="md:col-span-3">
              <h3 className="text-[15px] font-bold text-[#12545D] dark:text-[#7AD1DA] mb-3">প্রধান বিভাগ</h3>
              <ul className="space-y-2 text-[14.5px] text-[#4E6365] dark:text-[#B9D0D2]">
                <li><a href="/" onClick={(e) => { e.preventDefault(); navigateToView('fatwa', true); }} className="hover:text-[#176D76] transition-colors">ফতোয়া ও মাসায়েল</a></li>
                <li><a href="/guide/" onClick={(e) => { e.preventDefault(); navigateToView('guide'); }} className="hover:text-[#176D76] transition-colors">হজ্জ গাইড</a></li>
                <li><a href="/articles/" onClick={(e) => { e.preventDefault(); navigateToView('articles'); }} className="hover:text-[#176D76] transition-colors">প্রবন্ধসমূহ</a></li>
                <li><a href="/bookmarks/" onClick={(e) => { e.preventDefault(); navigateToView('bookmarks'); }} className="hover:text-[#176D76] transition-colors">সংরক্ষিত বুকমার্ক</a></li>
              </ul>
            </div>

            {/* Archive Stats */}
            <div className="md:col-span-4">
              <h3 className="text-[15px] font-bold text-[#12545D] dark:text-[#7AD1DA] mb-3">সংগ্রহের তথ্য</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/85 dark:bg-[#132E33] border border-[#D2E2E5] dark:border-[#1F494F] rounded-2xl p-4">
                  <div className="text-[24px] font-bold text-[#176D76] dark:text-[#7AD1DA] leading-none">{toBengaliDigits(__FATWA_COUNT__)}+</div>
                  <div className="text-[13px] text-[#657879] dark:text-[#9CB7BA] mt-1 font-medium">প্রামাণ্য ফতোয়া</div>
                </div>
                <div className="bg-white/85 dark:bg-[#132E33] border border-[#D2E2E5] dark:border-[#1F494F] rounded-2xl p-4">
                  <div className="text-[24px] font-bold text-[#A2A044] leading-none">১৫টি</div>
                  <div className="text-[13px] text-[#657879] dark:text-[#9CB7BA] mt-1 font-medium">বিষয়ভিত্তিক বিভাগ</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#C9DCE0] dark:border-[#1F494F] flex flex-col sm:flex-row items-center justify-between gap-2 text-[13.5px] text-[#657879] dark:text-[#9CB7BA]">
            <span>সূত্র: মাসিক আল কাউসার (alkawsar.com)</span>
            <span>বিষয়ভিত্তিক শরয়ী প্রশ্নোত্তর ও হজ্জ গাইড</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
