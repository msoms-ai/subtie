import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Film, Sun, Moon, Globe, FolderKanban, Activity, User, LogIn, LogOut, ShieldCheck, Settings, ChevronDown } from 'lucide-react';

export default function Header({
  onGoHome,
  onOpenProjects,
  onOpenPricing,
  onOpenActivities,
  activeActivitiesCount = 0,
  lang = 'en',
  theme = 'dark',
  onToggleLang,
  onToggleTheme,
  user,
  unreadProjectsCount = 0,
  onOpenAuth,
  onOpenProfile,
  onOpenAdminConsole,
  onLogout
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [dropdownOpen]);

  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-purple-500/10 bg-slate-950/85 backdrop-blur-md theme-light:bg-white/95 theme-light:border-purple-600">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-[4.5rem] py-2 flex flex-wrap items-center justify-between gap-2">
        
        {/* Left Branding */}
        <div className="flex items-center space-x-2 sm:space-x-3 rtl:space-x-reverse cursor-pointer shrink-0" onClick={onGoHome}>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Film className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <span className="hidden lg:inline-block text-xs font-black uppercase tracking-wider text-purple-200 bg-purple-950/80 theme-light:bg-purple-700 theme-light:text-white px-3.5 py-1.5 rounded-full border border-purple-500/30 theme-light:border-purple-800 shadow-sm">
            {isAr ? 'منصة ترجمة الأنمي' : 'Anime Fansub Hub'}
          </span>
        </div>

        {/* Center Title */}
        <div className="relative cursor-pointer group shrink-0" onClick={onGoHome}>
          <div className="absolute -inset-2 bg-gradient-to-r from-purple-600 via-pink-500 to-indigo-600 rounded-lg blur-lg opacity-25 group-hover:opacity-60 transition duration-500"></div>
          <div className="relative flex items-center space-x-1.5 sm:space-x-2 rtl:space-x-reverse">
            <Sparkles className="hidden sm:block w-5 h-5 text-purple-400 animate-pulse" />
            <h1 className="text-xl sm:text-3xl lg:text-4xl font-black tracking-tight glitter-title font-['Outfit']">
              Subtie
            </h1>
            <Sparkles className="hidden sm:block w-5 h-5 text-pink-400 animate-pulse" />
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 min-w-0">
          
          {/* Language Switcher */}
          <button
            onClick={onToggleLang}
            className="flex items-center space-x-1.5 rtl:space-x-reverse px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black bg-purple-950/80 theme-light:bg-purple-700 text-purple-200 theme-light:text-white border border-purple-500/40 theme-light:border-purple-800 shadow-md transition hover:scale-105"
            title="Switch Language / تغيير اللغة"
          >
            <Globe className="w-4 h-4 text-pink-400 theme-light:text-yellow-300" />
            <span className="font-black text-xs">{isAr ? 'EN' : 'عربي'}</span>
          </button>

          {/* Theme Switcher */}
          <button
            onClick={onToggleTheme}
            className="flex items-center space-x-1.5 rtl:space-x-reverse px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black bg-purple-950/80 theme-light:bg-purple-700 text-amber-300 theme-light:text-yellow-300 border border-purple-500/40 theme-light:border-purple-800 shadow-md transition hover:scale-105"
            title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {isLight ? (
              <>
                <Moon className="w-4 h-4 text-yellow-300 fill-yellow-300" />
                <span className="hidden xl:inline text-white font-extrabold">{isAr ? 'داكن' : 'Dark'}</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="hidden xl:inline text-purple-200 font-extrabold">{isAr ? 'مضيء' : 'Light'}</span>
              </>
            )}
          </button>

          {/* Wallet Widget */}
          {user && (
            <button
              onClick={onOpenPricing}
              className="flex items-center space-x-1 sm:space-x-1.5 rtl:space-x-reverse px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black bg-slate-900/80 theme-light:bg-white text-yellow-400 theme-light:text-amber-500 border border-yellow-500/30 shadow-inner hover:scale-105 transition cursor-pointer"
              title={isAr ? 'شراء المزيد من الدقائق' : 'Top up Minutes'}
            >
              <span className="text-sm leading-none">🪙</span>
              <span className="font-extrabold whitespace-nowrap">{user.minuteBalance !== undefined ? user.minuteBalance : 0} {isAr ? 'دقيقة' : 'Mins'}</span>
            </button>
          )}

          {/* Activities Button (Ongoing Tasks) */}
          {user && (
            <button
              onClick={onOpenActivities}
              className="relative flex items-center space-x-1.5 sm:space-x-2 rtl:space-x-reverse text-[10px] sm:text-xs font-black text-white bg-slate-900/90 theme-light:bg-purple-100 theme-light:text-purple-950 border border-purple-500/40 theme-light:border-purple-300 hover:opacity-95 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all shadow-md hover:scale-[1.02] cursor-pointer"
              title={isAr ? 'المهام والنشاطات الجارية' : 'Ongoing Tasks & Activities'}
            >
              <Activity className={`w-4 h-4 text-pink-400 theme-light:text-purple-700 shrink-0 ${activeActivitiesCount > 0 ? 'animate-pulse' : ''}`} />
              <span className="hidden xl:inline">{isAr ? 'النشاطات' : 'Activities'}</span>
              {activeActivitiesCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black text-white bg-emerald-500 border border-emerald-300/40 shadow-sm shrink-0 animate-pulse">
                  {activeActivitiesCount}
                </span>
              )}
            </button>
          )}

          {/* My Projects Button (Only visible if logged in) */}
          {user && (
            <button
              onClick={onOpenProjects}
              className="flex items-center space-x-1.5 sm:space-x-2 rtl:space-x-reverse text-[10px] sm:text-xs font-black text-white bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:opacity-95 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl transition-all shadow-md shadow-purple-500/20 hover:scale-[1.02]"
            >
              <FolderKanban className="w-4 h-4 text-pink-200 shrink-0" />
              <span className="hidden lg:inline">{isAr ? 'مشاريعي' : 'My Projects'}</span>
              {unreadProjectsCount > 0 && (
                <span
                  title={isAr ? `لديك ${unreadProjectsCount} مشروع جاهز جديد!` : `You have ${unreadProjectsCount} new completed project(s)!`}
                  className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black text-white bg-pink-500/90 border border-pink-300/40 shadow-inner shrink-0"
                >
                  {unreadProjectsCount}
                </span>
              )}
            </button>
          )}

          {/* Admin Operations Center Button (Only for Admin) */}
          {user && user.role === 'Admin' && (
            <button
              onClick={onOpenAdminConsole}
              className="flex items-center space-x-1.5 sm:space-x-2 rtl:space-x-reverse text-[10px] sm:text-xs font-black text-white bg-gradient-to-r from-rose-600 to-purple-600 hover:opacity-95 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all shadow-md shadow-rose-600/30 hover:scale-[1.02] cursor-pointer"
              title={isAr ? 'لوحة تحكم المدير ومراقبة النظام' : 'Admin Operations Center'}
            >
              <ShieldCheck className="w-4 h-4 text-rose-300 shrink-0" />
              <span className="hidden xl:inline">{isAr ? 'لوحة المدير' : 'Admin Center'}</span>
            </button>
          )}

          {/* User Profile Avatar & Dropdown Menu */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center space-x-1 sm:space-x-2 rtl:space-x-reverse p-1 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-2xl bg-purple-950/90 theme-light:bg-purple-800 border sm:border-2 border-purple-400/80 shadow-lg hover:scale-105 transition"
              >
                <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-purple-600 to-pink-500 text-white font-black flex items-center justify-center border border-purple-300 overflow-hidden shrink-0">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span>{(user.firstName || 'U')[0].toUpperCase()}</span>
                  )}
                </div>
                <div className="hidden lg:block text-right rtl:text-left text-xs font-black">
                  <span className="block text-white wizard-white-text leading-tight">{user.firstName}</span>
                  <span className="text-[10px] text-pink-300 block">{user.role}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-white" />
              </button>

              {/* Dropdown Menu */}
              {dropdownOpen && (
                <div
                  className="profile-dropdown-menu absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-60 rounded-2xl border shadow-2xl p-2.5 z-50 text-xs font-bold space-y-1.5 transition-all"
                  onClick={() => setDropdownOpen(false)}
                >
                  <div className="p-3 border-b border-purple-500/20 theme-light:border-purple-200 text-center">
                    <span className="block font-black text-sm profile-dropdown-name">{user.firstName} {user.lastName}</span>
                    <span className="text-[11px] block mb-2 profile-dropdown-email">{user.email}</span>
                    <div className="profile-dropdown-wallet rounded-xl p-2 mb-2 flex justify-center items-center space-x-1.5 rtl:space-x-reverse border">
                       <span className="text-sm">🪙</span>
                       <span className="profile-dropdown-wallet-text text-xs font-black">{user.minuteBalance !== undefined ? user.minuteBalance : 0} {isAr ? 'دقيقة متاحة' : 'Minutes left'}</span>
                    </div>
                    <span className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-black ${
                      user.role === 'Admin' ? 'bg-rose-600 text-white' : user.role === 'Auditor' ? 'bg-amber-600 text-white' : 'bg-purple-600 text-white'
                    }`}>
                      {user.role}
                    </span>
                  </div>

                  <button
                    onClick={onOpenProfile}
                    className="w-full flex items-center space-x-2.5 rtl:space-x-reverse px-3 py-2.5 rounded-xl transition profile-dropdown-btn"
                  >
                    <Settings className="w-4 h-4 text-pink-400 theme-light:text-purple-600 shrink-0" />
                    <span>{isAr ? 'الملف الشخصي والإعدادات' : 'Profile & Settings'}</span>
                  </button>

                  {user.role === 'Admin' && (
                    <button
                      onClick={onOpenAdminConsole}
                      className="w-full flex items-center space-x-2.5 rtl:space-x-reverse px-3 py-2.5 rounded-xl transition profile-dropdown-btn-admin font-black"
                    >
                      <ShieldCheck className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>{isAr ? 'لوحة تحكم المدير (Admin)' : 'Admin Console'}</span>
                    </button>
                  )}

                  <button
                    onClick={onLogout}
                    className="w-full flex items-center space-x-2.5 rtl:space-x-reverse px-3 py-2.5 rounded-xl transition profile-dropdown-btn-logout font-black border-t border-purple-500/20 theme-light:border-purple-200 pt-2.5"
                  >
                    <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center space-x-1 sm:space-x-1.5 rtl:space-x-reverse px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black bg-purple-950/90 theme-light:bg-purple-800 text-white border border-purple-400/80 shadow-md hover:scale-105 transition wizard-white-text"
            >
              <LogIn className="w-4 h-4 text-pink-400" />
              <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
            </button>
          )}

        </div>

      </div>
    </header>
  );
}
