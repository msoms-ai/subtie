import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import LandingHero from './components/LandingHero.jsx';
import Pricing from './components/Pricing.jsx';
import ProjectsGallery from './components/Projects/ProjectsGallery.jsx';
import LoadVideoWizard from './components/Wizard/LoadVideoWizard.jsx';
import SubtitleWorkspace from './components/Editor/SubtitleWorkspace.jsx';
import AboutModal from './components/Modals/AboutModal.jsx';
import ContactModal from './components/Modals/ContactModal.jsx';
import RulesModal from './components/Modals/RulesModal.jsx';

import AuthModal from './components/Auth/AuthModal.jsx';
import UserProfileModal from './components/Profile/UserProfileModal.jsx';
const AdminUserConsoleModal = lazy(() => import('./components/Admin/AdminUserConsoleModal.jsx'));
const AdminLayout = lazy(() => import('./components/Admin/AdminLayout.jsx'));
import AssignAuditorModal from './components/Projects/AssignAuditorModal.jsx';
import ActivitiesModal from './components/Activities/ActivitiesModal.jsx';
import { RefreshCw, CheckCircle2, XCircle, AlertCircle, Loader2, Sparkles, X } from 'lucide-react';

function resolveRouteFromPath(pathname, currentUser, hasProject = false) {
  const p = (pathname || '/').replace(/\/+$/, '') || '/';
  if (p === '/admin') {
    return currentUser?.role === 'Admin' ? 'admin' : 'forbidden';
  }
  if (p === '/pricing') return 'pricing';
  if (p === '/projects') return currentUser ? 'projects' : 'landing';
  if (p === '/wizard') return currentUser ? 'wizard' : 'landing';
  if (p === '/editor') return hasProject ? 'editor' : (currentUser ? 'projects' : 'landing');
  if (p === '/' || p === '/index.html') return 'landing';
  return 'not_found';
}

export default function App() {
  // Authenticated user state (initialized first so route resolution can inspect role)
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('subtie_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [currentProject, setCurrentProject] = useState(null);
  const [view, setView] = useState(() => {
    try {
      return resolveRouteFromPath(window.location.pathname, user, false);
    } catch (e) {}
    return 'landing';
  }); // 'landing', 'projects', 'wizard', 'editor', 'pricing', 'admin', 'not_found', 'forbidden'

  // App Global Settings (Bilingual & Light/Dark Mode, persisted across reloads even when signed out)
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem('subtie_lang');
      if (saved === 'en' || saved === 'ar') return saved;
    } catch (e) {}
    return user?.preferences?.defaultLanguage || 'ar';
  });
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('subtie_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}
    return user?.preferences?.defaultTheme || 'dark';
  });

  // Modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAdminConsoleOpen, setIsAdminConsoleOpen] = useState(false);
  const [assignAuditorProject, setAssignAuditorProject] = useState(null);

  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isActivitiesOpen, setIsActivitiesOpen] = useState(false);
  const [activeActivitiesCount, setActiveActivitiesCount] = useState(0);
  const [preSelectedFolder, setPreSelectedFolder] = useState('');
  const [lastSelectedFolder, setLastSelectedFolder] = useState(null);
  const [paymentModalData, setPaymentModalData] = useState(null); // { status: 'verifying' | 'success' | 'canceled' | 'error', minutesAdded, newBalance, message }
  const [publicBanner, setPublicBanner] = useState(null);

  useEffect(() => {
    fetch('/api/settings/public', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => { if (d?.success) setPublicBanner(d); })
      .catch(() => {});
  }, []);

  // Normalize auth-gated / editor routes on initial load and browser back/forward
  useEffect(() => {
    const syncPath = () => {
      const p = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
      if ((p === '/projects' || p === '/wizard') && !user) {
        setIsAuthOpen(true);
        setView('landing');
        try { window.history.replaceState({ view: 'landing' }, '', '/'); } catch (e) {}
        return;
      }
      if (p === '/editor' && !currentProject) {
        const nextView = user ? 'projects' : 'landing';
        const nextUrl = user ? '/projects' : '/';
        setView(nextView);
        try { window.history.replaceState({ view: nextView }, '', nextUrl); } catch (e) {}
        return;
      }
      setView(resolveRouteFromPath(p, user, Boolean(currentProject)));
    };
    syncPath();
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, [user, currentProject]);

  // Sync fresh user profile (wallet balance, roles, permissions) from backend
  const refreshUserProfile = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'x-user-id': user.id },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data?.user) {
        setUser(prev => {
          if (!prev) return data.user;
          if (
            prev.minuteBalance !== data.user.minuteBalance ||
            prev.role !== data.user.role ||
            prev.hasPurchased !== data.user.hasPurchased ||
            prev.avatarUrl !== data.user.avatarUrl ||
            prev.firstName !== data.user.firstName ||
            prev.lastName !== data.user.lastName
          ) {
            const updated = { ...prev, ...data.user };
            try {
              localStorage.setItem('subtie_user', JSON.stringify(updated));
            } catch (e) {}
            return updated;
          }
          return prev;
        });
      }
    } catch (e) {
      // ignore
    }
  }, [user?.id]);

  useEffect(() => {
    refreshUserProfile();

    const onFocus = () => refreshUserProfile();
    const onCustomRefresh = (e) => {
      if (e?.detail?.minuteBalance !== undefined) {
        setUser(prev => {
          if (!prev || prev.minuteBalance === e.detail.minuteBalance) return prev;
          const updated = { ...prev, minuteBalance: e.detail.minuteBalance };
          try {
            localStorage.setItem('subtie_user', JSON.stringify(updated));
          } catch (err) {}
          return updated;
        });
      } else {
        refreshUserProfile();
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('subtie_refresh_user', onCustomRefresh);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshUserProfile();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('subtie_refresh_user', onCustomRefresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshUserProfile]);

  const refreshActivitiesCount = useCallback(async () => {
    if (!user?.id) {
      setActiveActivitiesCount(0);
      return;
    }
    try {
      const res = await fetch('/api/activities', {
        headers: { 'x-user-id': user.id },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        if (typeof data.activeCount === 'number') {
          setActiveActivitiesCount(data.activeCount);
        }
        if (typeof data.minuteBalance === 'number') {
          setUser(prev => {
            if (!prev || prev.minuteBalance === data.minuteBalance) return prev;
            const updated = { ...prev, minuteBalance: data.minuteBalance };
            try {
              localStorage.setItem('subtie_user', JSON.stringify(updated));
            } catch (e) {}
            return updated;
          });
        }
      }
    } catch (e) {
      // ignore
    }
  }, [user?.id]);

  useEffect(() => {
    refreshActivitiesCount();
    const actTimer = setInterval(refreshActivitiesCount, 4000);
    return () => clearInterval(actTimer);
  }, [refreshActivitiesCount]);

  // Viewed Projects tracking for Header notification badge
  const [viewedProjectIds, setViewedProjectIds] = useState(() => {
    try {
      const saved = localStorage.getItem('subtie_viewed_projects');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [unreadProjectsCount, setUnreadProjectsCount] = useState(0);

  const markProjectAsViewed = useCallback((projectId) => {
    if (!projectId) return;
    setViewedProjectIds(prev => {
      if (prev.includes(projectId)) return prev;
      const updated = [...prev, projectId];
      try {
        localStorage.setItem('subtie_viewed_projects', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const refreshUnreadProjects = useCallback(async () => {
    if (!user?.id) {
      setUnreadProjectsCount(0);
      return;
    }
    try {
      const res = await fetch('/api/projects', {
        headers: { 'x-user-id': user.id },
        cache: 'no-store'
      });
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.projects || []);
      const unread = list.filter(p => {
        const isDone = p.processingProgress === 100 || p.status === 'Completed';
        return isDone && !viewedProjectIds.includes(p.id);
      }).length;
      setUnreadProjectsCount(unread);
    } catch (e) {
      console.warn('Failed to refresh unread projects count:', e);
    }
  }, [user?.id, viewedProjectIds]);

  useEffect(() => {
    refreshUnreadProjects();
    const timer = setInterval(refreshUnreadProjects, 10000);
    return () => clearInterval(timer);
  }, [refreshUnreadProjects]);

  // Persist user state & preferences
  useEffect(() => {
    if (user) {
      localStorage.setItem('subtie_user', JSON.stringify(user));
      if (user.preferences?.defaultLanguage) setLang(user.preferences.defaultLanguage);
      if (user.preferences?.defaultTheme) setTheme(user.preferences.defaultTheme);
    } else {
      localStorage.removeItem('subtie_user');
    }
  }, [user]);

  // Handle shared URL query parameter (?project=id)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('project');

    if (projectId) {
      fetch(`/api/project/${projectId}`)
        .then(res => res.json())
        .then(data => {
          if (data.id) {
            setCurrentProject(data);
            setView('editor');
          }
        })
        .catch(err => console.error('Failed to load shared project:', err));
    }
  }, []);

  // Handle Ziina Payment Callback (?payment_status=success/cancel&payment_intent_id=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment_status');
    const paymentIntentId = params.get('payment_intent_id');

    if (!paymentStatus && !paymentIntentId) return;

    if (paymentStatus === 'cancel') {
      setPaymentModalData({
        status: 'canceled',
        message: lang === 'ar' ? 'تم إلغاء عملية الدفع، لم يتم خصم أي مبالغ من حسابك.' : 'Payment was canceled. No charges were made.'
      });
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (paymentIntentId) {
      setPaymentModalData({
        status: 'verifying',
        message: lang === 'ar' ? 'جاري التحقق من عملية الدفع عبر بوابة Ziina وتحديث رصيد الدقائق...' : 'Verifying payment with Ziina and updating your minutes...'
      });

      fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId })
      })
        .then(async res => {
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            return res.json();
          }
          const text = await res.text();
          throw new Error(lang === 'ar' ? 'تعذر التحقق من الدفع حالياً، يرجى التواصل مع الدعم الفني.' : 'Unable to verify payment at this time. Please contact support.');
        })
        .then(data => {
          if (data.success && data.status === 'completed') {
            setPaymentModalData({
              status: 'success',
              minutesAdded: data.minutesAdded,
              newBalance: data.minuteBalance,
              packageTitleAr: data.packageTitleAr,
              packageTitleEn: data.packageTitleEn
            });

            // Update user state and local storage immediately
            setUser(prev => {
              if (!prev) return prev;
              const updated = { ...prev, minuteBalance: data.minuteBalance, hasPurchased: true };
              localStorage.setItem('subtie_user', JSON.stringify(updated));
              return updated;
            });
          } else {
            setPaymentModalData({
              status: 'error',
              message: data.message || data.error || (lang === 'ar' ? 'تعذر التحقق من نجاح عملية الدفع.' : 'Could not verify payment intent.')
            });
          }
        })
        .catch(err => {
          console.error('Payment verification failed:', err);
          setPaymentModalData({
            status: 'error',
            message: lang === 'ar' ? 'خطأ في الاتصال أثناء التحقق من الدفع.' : 'Network error verifying payment.'
          });
        })
        .finally(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
        });
    }
  }, [lang]);

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setIsAuthOpen(false);
  };

  const handleUpdateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  useEffect(() => {
    const onPopState = (e) => {
      const state = e.state;
      if (!state || state.view === 'landing') {
        setView('landing');
        setCurrentProject(null);
      } else if (state.view === 'projects') {
        if (!user) { setView('landing'); setCurrentProject(null); return; }
        setView('projects');
        setCurrentProject(null);
        if (state.subtieFolder !== undefined) {
          setLastSelectedFolder(state.subtieFolder);
        }
      } else if (state.view === 'editor') {
        if (!user || !state.projectId) { setView('landing'); setCurrentProject(null); return; }
        setView('editor');
      } else if (state.view === 'wizard') {
        if (!user) { setView('landing'); setCurrentProject(null); setIsAuthOpen(true); return; }
        setView('wizard');
      } else if (state.view === 'pricing') {
        setView('pricing');
      } else if (state.view === 'admin') {
        if (user?.role !== 'Admin') { setView('landing'); return; }
        setView('admin');
      }
    };
    const onPageShow = (e) => {
      if (e.persisted) {
        try {
          if (!localStorage.getItem('subtie_user')) {
            setUser(null);
            setCurrentProject(null);
            setView('landing');
          }
        } catch (_) {}
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch (e) {}
    try {
      localStorage.removeItem('subtie_user');
      localStorage.removeItem('subtie_viewed_projects');
    } catch (e) {}
    setUser(null);
    setCurrentProject(null);
    setAssignAuditorProject(null);
    setPreSelectedFolder('');
    setLastSelectedFolder(null);
    setViewedProjectIds([]);
    setUnreadProjectsCount(0);
    setActiveActivitiesCount(0);
    setPaymentModalData(null);
    setIsAuthOpen(false);
    setIsProfileOpen(false);
    setIsAdminConsoleOpen(false);
    setIsActivitiesOpen(false);
    setIsAboutOpen(false);
    setIsContactOpen(false);
    setIsRulesOpen(false);
    setView('landing');
    try {
      window.history.replaceState({ view: 'landing' }, '', '/');
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartWizard = (folder = '') => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    if (typeof folder === 'string' && folder.trim()) {
      setPreSelectedFolder(folder.trim());
    }
    setView('wizard');
    try {
      window.history.pushState({ view: 'wizard' }, '', '/wizard');
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProjects = () => {
    setView('projects');
    try {
      window.history.pushState({ view: 'projects', subtieFolder: lastSelectedFolder }, '', '/projects');
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteProcess = (project) => {
    if (project && project.id) {
      setCurrentProject(project);
      if (project.projectName) setLastSelectedFolder(project.projectName);
      markProjectAsViewed(project.id);
      setView('editor');
      try {
        window.history.pushState({ view: 'editor', projectId: project.id, folder: project.projectName }, '', '/editor');
      } catch (e) {}
    } else {
      setView('projects');
      try {
        window.history.pushState({ view: 'projects', subtieFolder: lastSelectedFolder }, '', '/projects');
      } catch (e) {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadProject = (project) => {
    if (project && project.id) {
      setCurrentProject(project);
      if (project.projectName) setLastSelectedFolder(project.projectName);
      markProjectAsViewed(project.id);
      setView('editor');
      try {
        window.history.pushState({ view: 'editor', projectId: project.id, folder: project.projectName }, '', '/editor');
      } catch (e) {}
    } else {
      setView('projects');
      try {
        window.history.pushState({ view: 'projects', subtieFolder: lastSelectedFolder }, '', '/projects');
      } catch (e) {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    setView('landing');
    setCurrentProject(null);
    setLastSelectedFolder(null);
    try {
      window.history.pushState({ view: 'landing' }, '', '/');
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleLang = (explicitLang) => {
    setLang(prev => {
      const next = typeof explicitLang === 'string' ? explicitLang : (prev === 'en' ? 'ar' : 'en');
      try { localStorage.setItem('subtie_lang', next); } catch (e) {}
      return next;
    });
  };

  const toggleTheme = (explicitTheme) => {
    setTheme(prev => {
      const next = typeof explicitTheme === 'string' ? explicitTheme : (prev === 'light' ? 'dark' : 'light');
      try { localStorage.setItem('subtie_theme', next); } catch (e) {}
      return next;
    });
  };

  const isAr = lang === 'ar';
  if (view === 'admin' && user?.role === 'Admin') {
    return (
      <Suspense fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-purple-300 font-bold">
          {isAr ? 'جاري تحميل لوحة الإدارة...' : 'Loading Admin Operations Center...'}
        </div>
      }>
        <AdminLayout
          user={user}
          onExit={() => {
            window.history.pushState({ view: 'landing' }, '', '/');
            setView('landing');
          }}
          lang={lang}
          theme={theme}
          onToggleLang={toggleLang}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  const isLight = theme === 'light';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full overflow-x-hidden flex flex-col font-['Outfit'] transition-colors duration-300 ${
        isLight ? 'theme-light bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      
      {/* Global Maintenance / Announcement Banner */}
      {publicBanner?.maintenanceMode && (
        <div className="bg-amber-600 text-white text-xs font-black text-center px-4 py-2 shadow-md">
          ⚠️ {isAr ? publicBanner.maintenanceMessageAr : publicBanner.maintenanceMessageEn}
        </div>
      )}
      {!publicBanner?.maintenanceMode && publicBanner?.announcementEnabled && (isAr ? publicBanner.announcementAr : publicBanner.announcementEn) && (
        <div className="bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 text-white text-xs font-black text-center px-4 py-2 shadow-md">
          📢 {isAr ? publicBanner.announcementAr : publicBanner.announcementEn}
        </div>
      )}

      {/* Header */}
      <Header
        onGoHome={handleGoHome}
        onOpenProjects={handleOpenProjects}
        onStartWizard={handleStartWizard}
        onOpenPricing={() => {
          setView('pricing');
          try { window.history.pushState({ view: 'pricing' }, '', '/pricing'); } catch (e) {}
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenActivities={() => {
          setIsActivitiesOpen(true);
          refreshActivitiesCount();
        }}
        activeActivitiesCount={activeActivitiesCount}
        lang={lang}
        theme={theme}
        onToggleLang={toggleLang}
        onToggleTheme={toggleTheme}
        user={user}
        unreadProjectsCount={unreadProjectsCount}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenAdminConsole={() => {
          try { window.history.pushState({ view: 'admin' }, '', '/admin'); } catch (e) {}
          setView('admin');
        }}
        onLogout={handleLogout}
      />

      {/* Main Content Views */}
      <main className="flex-grow">
        {view === 'forbidden' && (
          <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
            <div className="text-7xl font-black bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 bg-clip-text text-transparent">403</div>
            <h2 className="text-2xl sm:text-3xl font-black text-white theme-light:text-slate-950">
              {isAr ? 'غير مصرح بالوصول' : 'Access Denied'}
            </h2>
            <p className="text-sm text-slate-300 theme-light:text-slate-700 font-bold">
              {isAr
                ? 'هذه الصفحة مخصصة لمديري النظام فقط.'
                : 'This page is restricted to platform administrators only.'}
            </p>
            <button
              type="button"
              onClick={handleGoHome}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white font-black text-sm shadow-lg hover:scale-105 transition wizard-white-text"
            >
              {isAr ? 'العودة إلى الصفحة الرئيسية' : 'Back to Home'}
            </button>
          </div>
        )}

        {view === 'not_found' && (
          <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
            <div className="text-7xl font-black bg-gradient-to-r from-purple-400 via-pink-500 to-indigo-400 bg-clip-text text-transparent">404</div>
            <h2 className="text-2xl sm:text-3xl font-black text-white theme-light:text-slate-950">
              {isAr ? 'الصفحة غير موجودة' : 'Page Not Found'}
            </h2>
            <p className="text-sm text-slate-300 theme-light:text-slate-700 font-bold">
              {isAr
                ? 'عذراً، الرابط الذي تحاول الوصول إليه غير متوفر أو تم نقله.'
                : 'Sorry, the page you are looking for does not exist or has been moved.'}
            </p>
            <button
              type="button"
              onClick={handleGoHome}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white font-black text-sm shadow-lg hover:scale-105 transition wizard-white-text"
            >
              {isAr ? 'العودة إلى الصفحة الرئيسية' : 'Back to Home'}
            </button>
          </div>
        )}
        {view === 'pricing' && (
          <Pricing lang={lang} user={user} onRequireAuth={() => setIsAuthOpen(true)} />
        )}

        {view === 'landing' && (
          <LandingHero
            onStartWizard={handleStartWizard}
            onLoadProject={handleLoadProject}
            onOpenActivities={() => {
              setIsActivitiesOpen(true);
              refreshActivitiesCount();
            }}
            activeActivitiesCount={activeActivitiesCount}
            lang={lang}
          />
        )}

        {view === 'projects' && (
          <ProjectsGallery
            user={user}
            onEditProject={handleLoadProject}
            onStartWizard={handleStartWizard}
            onOpenAssignAuditor={(proj) => setAssignAuditorProject(proj)}
            lang={lang}
            initialFolder={lastSelectedFolder}
            onFolderChange={(f) => setLastSelectedFolder(f)}
          />
        )}

        {view === 'wizard' && (
          <LoadVideoWizard
            user={user}
            initialProjectName={preSelectedFolder}
            onCompleteProcess={(project) => {
              handleCompleteProcess(project);
              setPreSelectedFolder('');
            }}
            onCancel={() => {
              handleGoHome();
              setPreSelectedFolder('');
            }}
            lang={lang}
          />
        )}

        {view === 'editor' && (
          currentProject ? (
            <SubtitleWorkspace
              user={user}
              initialProject={currentProject}
              onSaveAndClose={() => handleOpenProjects(currentProject?.projectName || null)}
              onAddAnotherEpisode={() => handleStartWizard(currentProject.projectName || '')}
              lang={lang}
            />
          ) : (
            <div className="max-w-md mx-auto my-20 p-8 glass-panel rounded-3xl border border-purple-500/30 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-900/50 border border-purple-500/40 flex items-center justify-center mx-auto text-purple-300">
                <RefreshCw className="w-6 h-6 animate-spin text-pink-400" />
              </div>
              <h3 className="text-base font-black text-white">
                {isAr ? 'جاري تحميل المشروع...' : 'Loading Project...'}
              </h3>
              <p className="text-xs text-slate-400">
                {isAr ? 'إذا لم يفتح المحرر تلقائياً، يمكنك العودة لقائمة المشاريع.' : 'If the workspace does not open automatically, return to your projects.'}
              </p>
              <button
                onClick={() => handleOpenProjects()}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black transition shadow-md"
              >
                {isAr ? 'الذهاب إلى مشاريعي' : 'Go to My Projects'}
              </button>
            </div>
          )
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenContact={() => setIsContactOpen(true)}
        onOpenRules={() => setIsRulesOpen(true)}
        lang={lang}
      />

      {/* Auth & Profile Modals */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        lang={lang}
      />

      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={user}
        onUpdateUser={handleUpdateUser}
        lang={lang}
        theme={theme}
        onToggleTheme={toggleTheme}
        onChangeLang={toggleLang}
      />

      {user?.role === 'Admin' && isAdminConsoleOpen && (
        <Suspense fallback={null}>
          <AdminUserConsoleModal
            isOpen={isAdminConsoleOpen}
            onClose={() => setIsAdminConsoleOpen(false)}
            currentUser={user}
            lang={lang}
          />
        </Suspense>
      )}

      <AssignAuditorModal
        isOpen={!!assignAuditorProject}
        onClose={() => setAssignAuditorProject(null)}
        project={assignAuditorProject}
        currentUser={user}
        onAssignedSuccess={() => handleOpenProjects()}
        lang={lang}
      />

      {/* Ongoing Activities & Background Tasks Modal */}
      <ActivitiesModal
        isOpen={isActivitiesOpen}
        onClose={() => {
          setIsActivitiesOpen(false);
          refreshActivitiesCount();
        }}
        onOpenProject={handleLoadProject}
        user={user}
        lang={lang}
      />

      {/* Legacy Modals */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} lang={lang} />
      <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} lang={lang} />
      <RulesModal isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} lang={lang} />

      {/* Ziina Payment Status & Celebration Modal */}
      {paymentModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="relative w-full max-w-md p-6 sm:p-8 rounded-[2rem] bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-purple-500/40 shadow-2xl shadow-purple-950/60 text-center space-y-5">
            <button
              onClick={() => setPaymentModalData(null)}
              className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {paymentModalData.status === 'verifying' && (
              <div className="py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-purple-900/50 border-2 border-purple-400/50 flex items-center justify-center mx-auto text-pink-400 shadow-xl">
                  <Loader2 className="w-8 h-8 animate-spin" />
                </div>
                <h3 className="text-lg font-black text-white">
                  {isAr ? 'جاري التحقق من عملية الدفع...' : 'Verifying Payment...'}
                </h3>
                <p className="text-xs text-slate-400 font-bold max-w-xs mx-auto">
                  {paymentModalData.message}
                </p>
              </div>
            )}

            {paymentModalData.status === 'success' && (
              <div className="py-2 space-y-4">
                <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center mx-auto text-white shadow-2xl shadow-emerald-500/30">
                  <CheckCircle2 className="w-10 h-10" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-yellow-400 flex items-center justify-center text-slate-950 shadow-md">
                    <Sparkles className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-500/30">
                    {isAr ? 'تم الدفع بنجاح عبر Ziina' : 'Payment Completed via Ziina'}
                  </span>
                  <h3 className="text-2xl font-black text-white pt-2">
                    {isAr ? '🎉 مبروك! تم شحن رصيدك' : '🎉 Payment Successful!'}
                  </h3>
                </div>

                <div className="p-4 rounded-2xl bg-purple-950/60 border border-purple-500/30 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span>{isAr ? 'الدقائق المضافة:' : 'Minutes Added:'}</span>
                    <span className="text-emerald-400 font-black text-sm">+{paymentModalData.minutesAdded} {isAr ? 'دقيقة' : 'mins'}</span>
                  </div>
                  <div className="h-px bg-purple-500/20" />
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span>{isAr ? 'الرصيد الكلي الحالي:' : 'New Total Balance:'}</span>
                    <span className="text-yellow-400 font-black text-base flex items-center space-x-1 rtl:space-x-reverse">
                      <span>🪙</span>
                      <span>{paymentModalData.newBalance} {isAr ? 'دقيقة' : 'mins'}</span>
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={() => {
                      setPaymentModalData(null);
                      handleStartWizard();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white font-black text-xs sm:text-sm shadow-lg hover:opacity-95 transition cursor-pointer"
                  >
                    {isAr ? 'ابدأ ترجمة فيديو جديد' : 'Start New Project'}
                  </button>
                  <button
                    onClick={() => {
                      setPaymentModalData(null);
                      handleOpenProjects();
                    }}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs sm:text-sm transition cursor-pointer"
                  >
                    {isAr ? 'مشاريعي' : 'My Projects'}
                  </button>
                </div>
              </div>
            )}

            {paymentModalData.status === 'canceled' && (
              <div className="py-4 space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400/40 flex items-center justify-center mx-auto text-amber-400 shadow-xl">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-white">
                  {isAr ? 'تم إلغاء عملية الدفع' : 'Payment Canceled'}
                </h3>
                <p className="text-xs text-slate-400 font-bold max-w-xs mx-auto">
                  {paymentModalData.message}
                </p>
                <button
                  onClick={() => setPaymentModalData(null)}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs transition cursor-pointer"
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            )}

            {paymentModalData.status === 'error' && (
              <div className="py-4 space-y-4">
                <div className="w-16 h-16 rounded-full bg-rose-500/20 border-2 border-rose-400/40 flex items-center justify-center mx-auto text-rose-400 shadow-xl">
                  <XCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-white">
                  {isAr ? 'فشل التحقق من الدفع' : 'Payment Verification Failed'}
                </h3>
                <p className="text-xs text-rose-300 font-bold max-w-xs mx-auto">
                  {paymentModalData.message}
                </p>
                <button
                  onClick={() => setPaymentModalData(null)}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs transition cursor-pointer"
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
