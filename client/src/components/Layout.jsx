import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FolderKanban, CheckSquare, Calendar, Sparkles, User, LogOut, Moon, Sun, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ToastProvider } from './Toast.jsx';
import Notifications from './Notifications.jsx';
import Avatar from './Avatar.jsx';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/smart-planner', label: 'Smart Planner', icon: Sparkles },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem('pp_theme') === 'dark');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('pp_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <ToastProvider>
      <div className="min-h-screen flex">
        {/* Sidebar */}
        <aside className={`fixed lg:static z-40 inset-y-0 left-0 w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transform transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="h-16 flex items-center justify-between px-5 border-b border-gray-200 dark:border-gray-800">
            <span className="text-xl font-bold text-brand-600 dark:text-brand-400">Project Planner</span>
            <button className="lg:hidden" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
          </div>
          <nav className="p-3 space-y-1">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                      : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                  }`
                }
              >
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30">
            <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <button onClick={() => setDark(!dark)} className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800" title="Toggle theme">
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
              <Notifications />
              <div className="flex items-center gap-2 pl-2">
                <Avatar name={user?.name} src={user?.avatar} />
                <span className="text-sm font-medium hidden sm:block">{user?.name}</span>
              </div>
              <button onClick={handleLogout} className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-500" title="Logout">
                <LogOut size={19} />
              </button>
            </div>
          </header>
          <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
