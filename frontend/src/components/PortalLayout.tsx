import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Car, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function AdminShell({
  title,
  navItems,
  children,
}: {
  title: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#101D35] text-white px-4 h-14 flex items-center justify-between sticky top-0 z-40">
        <Link to="/admin/dashboard" className="font-display font-bold text-lg flex items-center gap-2">
          <Car className="w-5 h-5 text-[#E66A35]" />
          <span>Sunny Taxi Admin</span>
        </Link>
        <button type="button" onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-white/10">
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'fixed inset-0 z-50 block' : 'hidden'
        } lg:block lg:w-64 bg-[#101D35] text-slate-200 flex-shrink-0`}
      >
        <div className="h-full flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between px-2 pb-5 mb-4 border-b border-white/10">
              <Link to="/admin/dashboard" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E66A35] flex items-center justify-center">
                  <Car className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="font-display font-bold text-white text-base leading-none">Sunny Taxi</div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Operations Console</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        isActive ? 'bg-[#E66A35] text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2">
            <div className="px-2 text-xs text-slate-400 truncate">
              Signed in as <strong className="text-white block truncate">{user?.name}</strong>
            </div>
            <Link to="/" className="block px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10">
              View Customer Website →
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/admin/login');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:bg-white/10"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="hidden lg:flex bg-white border-b border-[#E9EAE7] h-16 px-6 items-center justify-between">
          <h1 className="font-display font-bold text-xl text-[#101D35]">{title}</h1>
          <div className="text-xs text-slate-500">
            Role: <strong className="text-[#101D35] uppercase">{user?.role}</strong>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
