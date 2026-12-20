import { User } from 'lucide-react';
import type { AppTab } from '../types/cv';
import type { LocalUser } from '../lib/authLocal';

interface TopBarProps {
  activeTab: AppTab;
  user: LocalUser | null;
  onTabChange: (tab: AppTab) => void;
  onLoginClick: () => void;
  onExportClick: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'templates', label: 'Templates' },
  { id: 'editor', label: 'Editor' },
  { id: 'review', label: 'AI Review' },
  { id: 'saved', label: 'Saved CVs' },
];

export function TopBar({ activeTab, user, onTabChange, onLoginClick, onExportClick }: TopBarProps) {
  const firstName = user?.name.trim().split(/\s+/)[0] || '';

  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
      {/* Main row: single-row on tablet/desktop, top action row on phones */}
      <div className="h-14 flex items-center justify-between gap-3 md:gap-6 px-3 sm:px-6">
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          CVNest
        </button>

        {/* Desktop / tablet inline navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 min-w-0"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1D4ED8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLoginClick}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="max-w-[76px] sm:max-w-[96px] truncate">{firstName || 'Login'}</span>
          </button>

          <button
            type="button"
            onClick={onExportClick}
            className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
          >
            Download PDF
          </button>
        </div>
      </div>

      {/* Clean mobile tab strip so all 5 pages stay easy to tap on Android & iPhone */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden flex items-center justify-between gap-1 px-2 border-t border-slate-100 overflow-x-auto no-scrollbar"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative px-2.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#1D4ED8]' : 'text-slate-600'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-2 right-2 bottom-0 h-[2px] bg-[#1D4ED8]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
