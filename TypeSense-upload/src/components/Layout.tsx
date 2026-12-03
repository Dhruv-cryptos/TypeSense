import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  Cloud,
  CloudOff,
  History,
  Keyboard,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { navigate, practiceHref, type RouteName } from '../state/router';
import { useApp } from '../state/AppStore';
import { cx } from './ui';

const NAV: { name: RouteName; label: string; icon: LucideIcon; href: string }[] = [
  { name: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, href: 'dashboard' },
  { name: 'practice', label: 'Practice', icon: Keyboard, href: 'practice' },
  { name: 'analytics', label: 'Analytics', icon: BarChart3, href: 'analytics' },
  { name: 'history', label: 'History', icon: History, href: 'history' },
  { name: 'settings', label: 'Settings', icon: Settings, href: 'settings' },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative grid size-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#a78bfa] to-[#6d28d9] shadow-[0_0_0_1px_rgba(255,255,255,0.15)_inset,0_6px_20px_-6px_var(--ts-accent-glow)]">
        <svg viewBox="0 0 24 24" className="size-4 text-white" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round">
          <path d="M6 7h12M12 7v11" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">TypeSense</div>
          <div className="text-[10.5px] text-faint">Type smarter. Improve faster.</div>
        </div>
      )}
    </div>
  );
}

function NavItem({
  item,
  active,
  collapsed,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  return (
    <a
      href={`#/${item.href}`}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? item.label : undefined}
      className={cx(
        'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
        active ? 'text-fg' : 'text-muted hover:text-fg',
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-xl border border-line-strong bg-card"
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        />
      )}
      {active && (
        <motion.span
          layoutId="nav-bar"
          className="absolute -left-3 top-2.5 h-5 w-[3px] rounded-r-full bg-accent"
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        />
      )}
      <Icon size={17} className={cx('relative shrink-0', active && 'text-accent-soft')} />
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.span
            className="relative whitespace-nowrap"
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={{ duration: 0.15 }}
          >
            {item.label}
          </motion.span>
        )}
      </AnimatePresence>
    </a>
  );
}

export function Shell({ route, children }: { route: RouteName; children: ReactNode }) {
  const { prefs, attempts, cloud } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const activeName = route === 'results' ? 'practice' : route;

  return (
    <div className="ambient min-h-dvh">
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 248 }}
        transition={{ type: 'spring', stiffness: 400, damping: 40 }}
        className="fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface/70 px-3 py-5 backdrop-blur-xl lg:flex"
      >
        <div className={cx('mb-8 px-2', collapsed && 'px-1')}>
          <Logo compact={collapsed} />
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {NAV.map((item) => (
            <NavItem key={item.name} item={item} active={activeName === item.name} collapsed={collapsed} />
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.button
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => navigate(practiceHref({ duration: prefs.defaultDuration, difficulty: prefs.defaultDifficulty }))}
                className="card overflow-hidden p-3.5 text-left transition-colors hover:border-line-strong"
              >
                <div className="label">Quick start</div>
                <div className="mt-1.5 text-sm font-medium">
                  {prefs.defaultDuration}s · {prefs.defaultDifficulty}
                </div>
                <div className="mt-0.5 text-xs text-faint">
                  {attempts.length ? `${attempts.length} tests completed` : 'Take your first test'}
                </div>
              </motion.button>
            )}
          </AnimatePresence>
          {cloud.enabled && (
            <a
              href="#/settings"
              title={cloud.user ? `Signed in as ${cloud.user.email}` : 'Sign in to sync'}
              className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs text-faint transition-colors hover:bg-card hover:text-muted"
            >
              {cloud.user ? (
                <Cloud size={16} className={cloud.status === 'error' ? 'text-error' : cloud.status === 'syncing' ? 'animate-pulse text-accent-soft' : 'text-success'} />
              ) : (
                <CloudOff size={16} />
              )}
              {!collapsed && (
                <span className="truncate">
                  {cloud.user ? (cloud.status === 'error' ? 'Sync error' : cloud.status === 'syncing' ? 'Syncing…' : 'Synced') : 'Sign in to sync'}
                </span>
              )}
            </a>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs text-faint transition-colors hover:bg-card hover:text-muted"
          >
            {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </motion.aside>

      {/* Mobile top bar */}
      <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line px-4 lg:hidden">
        <Logo />
      </header>

      <main
        style={{ '--sb': collapsed ? '76px' : '248px' } as CSSProperties}
        className="min-h-dvh pb-24 transition-[padding] duration-300 ease-out lg:pb-0 lg:pl-[var(--sb)]"
      >
        <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Main"
        className="glass fixed inset-x-0 bottom-0 z-30 flex border-t border-line px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 lg:hidden"
      >
        {NAV.map((item) => {
          const active = activeName === item.name;
          const Icon = item.icon;
          return (
            <a
              key={item.name}
              href={`#/${item.href}`}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'relative flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10.5px] font-medium',
                active ? 'text-fg' : 'text-faint',
              )}
            >
              {active && (
                <motion.span layoutId="mnav" className="absolute inset-x-3 -top-1.5 h-0.5 rounded-full bg-accent" />
              )}
              <Icon size={19} className={active ? 'text-accent-soft' : undefined} />
              {item.label}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
