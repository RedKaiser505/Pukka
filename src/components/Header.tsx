import { Moon, Sun } from 'lucide-react';
import type { AppView, UserAccount } from '../types/marketplace';

interface HeaderProps {
  activeView: AppView;
  currentUser: UserAccount | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  onOpenListModal: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'auctions', label: 'Auctions' },
  { id: 'track', label: 'Track Order' },
  { id: 'escrow', label: 'Escrow' },
  { id: 'dashboard', label: 'Dashboard' },
];

export function Header({
  activeView,
  currentUser,
  isDark,
  onToggleTheme,
  onNavigate,
  onOpenAuth,
  onOpenListModal,
}: HeaderProps) {
  const navItems =
    currentUser?.role === 'admin'
      ? [...NAV_ITEMS, { id: 'admin' as AppView, label: 'Admin' }]
      : NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm transition-colors">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('marketplace')}
          className="font-display text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap shrink-0 hover:text-[#0F766E] dark:hover:text-[#2DD4BF] transition-colors"
        >
          Pukka
        </button>

        {/* Zone 2: Single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
          {navItems.map((item) => {
            const isActive =
              activeView === item.id ||
              (item.id === 'marketplace' && activeView === 'product');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F8FAFC] font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#0F766E] dark:bg-[#2DD4BF]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch + primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#475569] dark:text-[#F1F5F9] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-[#334155] transition-colors shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onOpenListModal}
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
            >
              List Device
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#F1F5F9] dark:border-[#1E293B] px-4 py-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`whitespace-nowrap shrink-0 py-0.5 ${
                isActive ? 'text-[#0F766E] dark:text-[#2DD4BF] font-semibold' : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
