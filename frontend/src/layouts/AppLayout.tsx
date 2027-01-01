import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardList,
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

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.get<{ unread: number }>('/api/notifications').then((data) => setUnread(data.unread)).catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-navy-950 text-white transition lg:static ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="border-b border-white/10 px-5 py-6">
          <p className="text-xs uppercase tracking-[0.2em] text-gold-400">MariBank Joint Savings</p>
          <h1 className="mt-2 text-xl font-semibold">ZY & ICY</h1>
          <p className="text-sm text-slate-300">Signed in as {user?.displayName}</p>
        </div>
        <nav className="space-y-1 p-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${isActive ? 'bg-white/10 text-gold-400' : 'text-slate-200 hover:bg-white/5'}`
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
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-navy-900/90">
          <button className="btn-secondary lg:hidden" onClick={() => setOpen((value) => !value)}>
            <Menu size={18} />
          </button>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Private household finance</p>
            <p className="font-medium">Joint Savings Management System</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-secondary" onClick={toggle} aria-label="Toggle theme">
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button
              className="btn-secondary"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </header>
        <main className="p-4 pb-24 lg:p-8">
          <Outlet />
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white p-2 text-xs lg:hidden dark:border-slate-800 dark:bg-navy-900">
          {links.slice(0, 5).map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className="flex flex-col items-center gap-1 py-1">
              <link.icon size={16} />
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
