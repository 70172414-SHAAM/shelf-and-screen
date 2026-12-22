import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Compass, Library, LogOut, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Discover', icon: Compass },
  { to: '/vibe', label: 'Vibe Matcher', icon: Sparkles },
  { to: '/shelf', label: 'My Shelf', icon: Library },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function Navbar() {
  const location = useLocation();
  const { user, openAuth, logout } = useAuth();

  const isActive = (to) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0b0d10]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/10 text-amber-300 group-hover:bg-amber-400/20 transition-colors">
            <BookOpen size={16} />
          </span>
          <span className="font-serif text-2xl tracking-tight text-[#f2eee7]">
            Shelf <span className="text-amber-400">&amp;</span> Screen
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  active
                    ? 'bg-white/10 text-[#f2eee7] font-medium'
                    : 'text-[#9c968c] hover:bg-white/5 hover:text-[#edeae4]'
                }`}
              >
                <Icon size={15} className={active ? 'text-amber-300' : ''} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#edeae4] hover:border-amber-400/40 transition-colors"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/20 text-[10px] font-semibold uppercase text-amber-300">
                  {user.username.slice(0, 1)}
                </span>
                <span className="hidden sm:inline">{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-2 text-[#8e8980] hover:bg-white/6 hover:text-[#edeae4] transition-colors"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-amber-300 transition-colors"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      <nav className="flex md:hidden items-center justify-around border-t border-white/6 px-2 py-1.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs ${
                active ? 'bg-white/10 text-amber-200 font-medium' : 'text-[#8e8980]'
              }`}
            >
              <Icon size={13} />
              <span>{label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
