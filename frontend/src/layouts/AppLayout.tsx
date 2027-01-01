import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardList,
  Ellipsis,
  Goal,
  LayoutDashboard,
  Landmark,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Scale,
  Settings,
  Shield,
  Sun,
  Wallet,
  FileBarChart,
  CalendarDays,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/deposits', label: 'Deposits', icon: PiggyBank },
  { to: '/contributions', label: 'Contributions', icon: CalendarDays },
  { to: '/withdrawals', label: 'Withdrawals', icon: Wallet },
  { to: '/goals', label: 'Goals', icon: Goal },
  { to: '/balance', label: 'Balance', icon: Landmark },
  { to: '/reconciliation', label: 'Reconciliation', icon: Scale },
  { to: '/reports', label: 'Reports', icon: FileBarChart },
  { to: '/reviews', label: 'Quarterly Reviews', icon: ClipboardList },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/security', label: 'Security', icon: Shield },
];

const bottomLinks = links.slice(0, 4);
const moreLinks = links.slice(4);

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.get<{ unread: number }>('/api/notifications').then((data) => setUnread(data.unread)).catch(() => undefined);
  }, [location.pathname]);

  useEffect(() => {
    setOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle('nav-locked', open || moreOpen);
    return () => document.body.classList.remove('nav-locked');
  }, [open, moreOpen]);

  const moreActive = moreLinks.some((link) => location.pathname === link.to || location.pathname.startsWith(`${link.to}/`));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {open ? (
        <button
          className="fixed inset-0 z-20 bg-slate-950/50 lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col bg-navy-950 text-white transition lg:static lg:w-auto ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="border-b border-white/10 px-5 py-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-gold-400">MariBank Joint Savings</p>
              <h1 className="mt-2 text-xl font-semibold">ZY & ICY</h1>
              <p className="text-sm text-slate-300">Signed in as {user?.displayName}</p>
            </div>
            <button className="rounded-xl p-2 text-slate-300 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
              <X size={18} />
            </button>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm ${isActive ? 'bg-white/10 text-gold-400' : 'text-slate-200 hover:bg-white/5'}`
              }
            >
              <link.icon size={18} />
              {link.label}
              {link.to === '/notifications' && unread > 0 ? (
                <span className="ml-auto rounded-full bg-emerald-500 px-2 text-xs text-white">{unread}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-3 py-3 backdrop-blur sm:px-4 dark:border-slate-800 dark:bg-navy-900/90">
          <button className="btn-secondary px-3 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="hidden text-sm text-slate-500 sm:block dark:text-slate-400">Private household finance</p>
            <p className="truncate font-medium">ZY & ICY Savings</p>
          </div>
          <div className="flex items-center gap-2">
            <NavLink to="/notifications" className="btn-secondary relative px-3" aria-label="Notifications">
              <Bell size={16} />
              {unread > 0 ? (
                <span className="absolute -right-1 -top-1 rounded-full bg-emerald-500 px-1.5 text-[10px] text-white">{unread}</span>
              ) : null}
            </NavLink>
            <button className="btn-secondary px-3" onClick={toggle} aria-label="Toggle theme">
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button
              className="btn-secondary px-3"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              aria-label="Logout"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>
        <main className="p-4 pb-[calc(6.5rem+var(--safe-bottom))] lg:p-8 lg:pb-8">
          <Outlet />
        </main>
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white px-1 pt-1 text-[11px] lg:hidden dark:border-slate-800 dark:bg-navy-900">
          {bottomLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl py-1 ${isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`
              }
            >
              <link.icon size={18} />
              {link.label}
            </NavLink>
          ))}
          <button
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl py-1 ${moreActive || moreOpen ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}
            onClick={() => setMoreOpen(true)}
          >
            <Ellipsis size={18} />
            More
          </button>
        </nav>
      </div>

      {moreOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/50" aria-label="Close more menu" onClick={() => setMoreOpen(false)} />
          <div className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-4 shadow-xl dark:bg-navy-900">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">More</p>
              <button className="btn-secondary px-3" onClick={() => setMoreOpen(false)} aria-label="Close more menu">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moreLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm ${isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-slate-50 dark:bg-navy-950'}`
                  }
                >
                  <link.icon size={16} />
                  {link.label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
