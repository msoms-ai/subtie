import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  Layers, Zap, ShieldCheck, Key, Users, Film, Folder,
  HardDrive, Trash2, Cpu, Settings, ArrowLeft, Globe,
  Moon, Sun, Menu, X, Shield, PanelLeftClose, PanelLeftOpen, Loader2, FileWarning, CreditCard
} from 'lucide-react';

const IsometricDashboard = lazy(() => import('./IsometricDashboard'));
const QueueManagerModule = lazy(() => import('./QueueManagerModule'));
const StuckSentinelModule = lazy(() => import('./StuckSentinelModule'));
const GeminiPoolModule = lazy(() => import('./GeminiPoolModule'));
const UsersCrudModule = lazy(() => import('./UsersCrudModule'));
const ProjectsCrudModule = lazy(() => import('./ProjectsCrudModule'));
const CategoriesModule = lazy(() => import('./CategoriesModule'));
const StorageBrowserModule = lazy(() => import('./StorageBrowserModule'));
const GarbageCollectorModule = lazy(() => import('./GarbageCollectorModule'));
const DiagnosticsModule = lazy(() => import('./DiagnosticsModule'));
const GlobalSettingsModule = lazy(() => import('./GlobalSettingsModule'));
const LogsAndSessionsModule = lazy(() => import('./LogsAndSessionsModule'));
const TransactionsModule = lazy(() => import('./TransactionsModule'));

export default function AdminLayout({ user, onExit, lang = 'en', theme = 'dark', onToggleLang, onToggleTheme }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveStats, setLiveStats] = useState({ keysCount: null, queueCount: null, orphanSizeLabel: null });

  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const loadSummary = async () => {
      try {
        const headers = { 'x-user-id': user.id };
        const [keysRes, gcRes] = await Promise.all([
          fetch('/api/admin/gemini/keys', { credentials: 'include', headers }).catch(() => null),
          fetch('/api/admin/garbage/scan', { credentials: 'include', headers }).catch(() => null)
        ]);
        if (!active) return;
        let keysCount = null;
        let orphanSizeLabel = null;
        if (keysRes?.ok) {
          const kd = await keysRes.json();
          if (Array.isArray(kd.keys)) keysCount = kd.keys.length;
        }
        if (gcRes?.ok) {
          const gd = await gcRes.json();
          const bytes = Number(gd.totalReclaimableBytes || gd.totalBytes || 0);
          if (bytes > 0) {
            orphanSizeLabel = bytes >= 1024 * 1024 * 1024
              ? `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
              : `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
          }
        }
        setLiveStats(prev => ({ ...prev, keysCount, orphanSizeLabel }));
      } catch (_) {}
    };
    loadSummary();
    return () => { active = false; };
  }, [user?.id]);

  const menuItems = [
    { id: 'dashboard', labelEn: '3D Isometric Topology', labelAr: 'خريطة البنية ثلاثية الأبعاد', icon: Layers, badge: isAr ? 'مباشر' : 'Live' },
    { id: 'queue', labelEn: 'BullMQ & Redis Queue', labelAr: 'طوابير BullMQ و Redis', icon: Zap, badge: null },
    { id: 'sentinel', labelEn: 'Stuck Tasks Sentinel', labelAr: 'مراقب المهام المعلقة', icon: ShieldCheck, badge: null },
    { id: 'gemini', labelEn: 'Gemini API Key Pool', labelAr: 'مجمع مفاتيح Gemini', icon: Key, badge: liveStats.keysCount !== null ? `${liveStats.keysCount} ${isAr ? 'مفاتيح' : 'Keys'}` : null },
    { id: 'users', labelEn: 'Users & RBAC Roles', labelAr: 'المستخدمون والصلاحيات', icon: Users, badge: null },
    { id: 'projects', labelEn: 'Projects & Videos', labelAr: 'المشاريع والفيديوهات', icon: Film, badge: null },
    { id: 'categories', labelEn: 'Series & Categories', labelAr: 'السلاسل والتصنيفات', icon: Folder, badge: null },
    { id: 'storage', labelEn: 'Storage & R2 Vault', labelAr: 'التخزين وخزنة R2', icon: HardDrive, badge: 'R2' },
    { id: 'garbage', labelEn: 'Garbage Collector', labelAr: 'تنظيف الملفات اليتيمة', icon: Trash2, badge: liveStats.orphanSizeLabel },
    { id: 'logs', labelEn: 'Logs & Sessions', labelAr: 'السجلات والجلسات', icon: FileWarning, badge: null },
    { id: 'transactions', labelEn: 'Payments & Ledger', labelAr: 'المدفوعات والإيرادات', icon: CreditCard, badge: null },
    { id: 'diagnostics', labelEn: 'Diagnostics & PM2', labelAr: 'التشخيص و PM2', icon: Cpu, badge: null },
    { id: 'settings', labelEn: 'Global Settings', labelAr: 'الإعدادات العامة', icon: Settings, badge: null }
  ];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-['Outfit']">

      {/* Top Admin Operations Bar */}
      <header className="h-16 bg-slate-900/90 border-b border-purple-500/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-3 rtl:space-x-reverse min-w-0">
          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Admin Menu"
            className="md:hidden p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(prev => !prev)}
            aria-label="Collapse Sidebar"
            className="hidden md:inline-flex p-2 rounded-xl bg-slate-800/80 text-slate-300 hover:text-white border border-purple-500/20 transition shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          {/* Admin Shield Brand */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-600/30 shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-white truncate">
                {isAr ? 'مركز عمليات سابتاي' : 'Subtie AI Operations Center'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0">
                V2.1 Admin
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block truncate">
              {window.location.host} | {liveStats.keysCount !== null ? `${liveStats.keysCount}-Key Gemini Pool` : 'Gemini Pool'} | SQLite + BullMQ
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center space-x-2 sm:space-x-3 rtl:space-x-reverse shrink-0">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center space-x-1 rtl:space-x-reverse px-2.5 py-1.5 rounded-xl text-xs font-black bg-slate-800 hover:bg-slate-700 text-purple-200 border border-purple-500/30 transition"
              title="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-pink-400" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>
          )}

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-purple-500/30 transition"
              title="Toggle Theme"
            >
              {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          )}

          {/* Exit to User App Button */}
          <button
            type="button"
            onClick={onExit}
            className="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 rounded-xl text-xs font-black bg-purple-600/20 hover:bg-purple-600 text-purple-200 hover:text-white border border-purple-500/30 transition shadow-sm"
            title={isAr ? 'العودة إلى التطبيق' : 'Exit back to Subtie Fansub Hub'}
          >
            <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">{isAr ? 'العودة للمنصة' : 'Back to App'}</span>
          </button>

          {/* User Pill */}
          <div className="hidden lg:flex items-center space-x-2 rtl:space-x-reverse bg-slate-900 border border-purple-500/20 px-3 py-1.5 rounded-xl text-xs">
            <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-rose-500 to-pink-500 flex items-center justify-center font-bold text-[10px] text-white">
              {(user?.firstName || 'A')[0]}
            </div>
            <span className="font-bold text-white">{user?.firstName}</span>
            <span className="text-[10px] text-rose-400 font-mono">({user?.role})</span>
          </div>
        </div>
      </header>

      {/* Main Admin Workspace (Sidebar + Viewport) */}
      <div className="flex flex-1 relative overflow-hidden">

        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar Navigation (RTL-aware) */}
        <aside className={`
          fixed md:static inset-y-0 left-0 rtl:left-auto rtl:right-0 z-40 ${sidebarCollapsed ? 'md:w-20' : 'w-64'}
          bg-slate-900/95 md:bg-slate-900/60 border-r rtl:border-r-0 rtl:border-l border-purple-500/20
          transform transition-all duration-300 ease-in-out md:translate-x-0 overflow-y-auto flex flex-col justify-between
          ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'}
        `}>
          <div className="p-3 space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                {isAr ? 'وحدات العمليات' : 'Operations Modules'}
              </div>
            )}

            {menuItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const label = isAr ? item.labelAr : item.labelEn;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={label}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left rtl:text-right ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-600/30'
                      : 'text-slate-300 hover:bg-purple-950/40 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 rtl:space-x-reverse truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-purple-400'}`} />
                    {!sidebarCollapsed && <span className="truncate">{label}</span>}
                  </div>

                  {!sidebarCollapsed && item.badge && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-purple-950 text-purple-300 border border-purple-500/30'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sidebar Footer info */}
          {!sidebarCollapsed && (
            <div className="p-4 border-t border-purple-500/10 text-[10px] text-slate-500 font-mono text-center">
              {isAr ? 'سابتاي V2.1 — لوحة العمليات' : 'Subtie V2.1 Microservices'}
              <br />
              {isAr ? 'مراقبة حية للخادم' : 'Live Node Telemetry'}
            </div>
          )}
        </aside>

        {/* Viewport Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          <Suspense fallback={
            <div className="flex items-center justify-center py-24 text-purple-300 space-x-2 rtl:space-x-reverse">
              <Loader2 className="w-6 h-6 animate-spin text-pink-400" />
              <span className="text-sm font-bold">{isAr ? 'جاري تحميل الوحدة...' : 'Loading module...'}</span>
            </div>
          }>
            {activeTab === 'dashboard' && (
              <IsometricDashboard user={user} lang={lang} onNavigateTab={setActiveTab} />
            )}
            {activeTab === 'queue' && (
              <QueueManagerModule user={user} lang={lang} />
            )}
            {activeTab === 'sentinel' && (
              <StuckSentinelModule user={user} lang={lang} />
            )}
            {activeTab === 'gemini' && (
              <GeminiPoolModule user={user} lang={lang} />
            )}
            {activeTab === 'users' && (
              <UsersCrudModule user={user} lang={lang} />
            )}
            {activeTab === 'projects' && (
              <ProjectsCrudModule user={user} lang={lang} />
            )}
            {activeTab === 'categories' && (
              <CategoriesModule user={user} lang={lang} />
            )}
            {activeTab === 'storage' && (
              <StorageBrowserModule user={user} lang={lang} />
            )}
            {activeTab === 'garbage' && (
              <GarbageCollectorModule user={user} lang={lang} />
            )}
            {activeTab === 'logs' && (
              <LogsAndSessionsModule user={user} lang={lang} />
            )}
            {activeTab === 'transactions' && (
              <TransactionsModule user={user} lang={lang} />
            )}
            {activeTab === 'diagnostics' && (
              <DiagnosticsModule user={user} lang={lang} />
            )}
            {activeTab === 'settings' && (
              <GlobalSettingsModule user={user} lang={lang} />
            )}
          </Suspense>
        </main>

      </div>
    </div>
  );
}
