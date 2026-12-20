import React from 'react';

export default function Footer({ onOpenAbout, onOpenContact, onOpenRules, lang = 'en' }) {
  const isAr = lang === 'ar';

  return (
    <footer className="w-full border-t border-slate-800/80 theme-light:border-purple-300 bg-slate-950/95 theme-light:bg-white py-10 px-4 sm:px-6 lg:px-8 mt-auto transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col items-center justify-center space-y-6">
        
        {/* Navigation Links */}
        <nav className="flex flex-wrap justify-center items-center gap-6 sm:gap-10 text-sm sm:text-base font-extrabold text-white theme-light:text-slate-950">
          <button
            onClick={onOpenAbout}
            className="hover:text-purple-300 theme-light:text-slate-900 theme-light:hover:text-purple-700 transition-colors"
          >
            {isAr ? 'عن المنصة' : 'About'}
          </button>
          <span className="text-pink-400 font-black">•</span>
          <button
            onClick={onOpenContact}
            className="hover:text-pink-300 theme-light:text-slate-900 theme-light:hover:text-pink-700 transition-colors"
          >
            {isAr ? 'اتصل بنا' : 'Contact'}
          </button>
          <span className="text-pink-400 font-black">•</span>
          <button
            onClick={onOpenRules}
            className="hover:text-purple-300 theme-light:text-slate-900 theme-light:hover:text-purple-700 transition-colors"
          >
            {isAr ? 'القوانين والتعليمات' : 'Rules'}
          </button>
        </nav>

        {/* Required Bottom Branding Line (Guaranteed 100% Pure Bold White Text & Yellow Accent) */}
        <div className="text-center space-y-2">
          <div className="inline-block bg-gradient-to-r from-purple-700 via-pink-600 to-indigo-700 px-6 py-2.5 rounded-full border-2 border-purple-400 shadow-xl footer-white-text">
            <p className="text-xs sm:text-sm font-black tracking-wide">
              {isAr ? 'مبادرة من فريق ' : 'an initiative from '}
              <span className="font-black">msoms.ai</span>
              {isAr ? ' - 2026' : ' team - 2026'}
            </p>
          </div>
          <p className="text-[11px] font-mono text-slate-500 theme-light:text-slate-600">
            Build: {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'} • {typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : ''}
          </p>
        </div>

      </div>
    </footer>
  );
}
