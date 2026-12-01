import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Car,
  Home,
  MapPin,
  Menu,
  Phone,
  Search,
  Ticket,
  User as UserIcon,
  X,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 group">
      <div className="w-9 h-9 rounded-lg bg-[#101D35] border border-white/15 flex items-center justify-center shadow-sm">
        <Car className="w-5 h-5 text-[#E66A35]" strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <span className={`font-display font-bold text-lg tracking-tight ${dark ? 'text-white' : 'text-[#101D35]'}`}>
          Sunny <span className="text-[#E66A35]">Taxi Services</span>
        </span>
        <span className={`block text-[10px] font-medium tracking-wider uppercase ${dark ? 'text-slate-300' : 'text-slate-500'}`}>
          Gopalganj • Siwan • Patna
        </span>
      </div>
    </Link>
  );
}

export function CustomerLayout({ children, hideBottomNav = false }: { children: React.ReactNode; hideBottomNav?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const { settings } = useMeta();
  const location = useLocation();
  const phone = settings.support_phone || '9006066877';

  const accountPath = user
    ? user.role === 'admin' || user.role === 'dispatcher'
      ? '/admin/dashboard'
      : user.role === 'driver'
      ? '/driver/dashboard'
      : '/my-account'
    : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F3] text-[#20252D]">
      {/* Top Helpline Strip (Desktop + Mobile concise) */}
      {/* <div className="bg-[#101D35] text-white text-xs py-2 px-4 border-b border-white/10 no-print">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E66A35] shrink-0" />
            <span className="truncate">Daily AC Shared Cabs: Gopalganj &amp; Siwan ⇄ Patna • ₹499 onwards</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <a href={`tel:+91${phone}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-[#E66A35] transition-colors">
              <Phone className="w-3.5 h-3.5 text-[#E66A35]" />
              <span>{phone}</span>
            </a>
            <Link to="/driver/login" className="hidden sm:inline text-slate-300 hover:text-white">
              Driver Portal
            </Link>
            <Link to="/admin/login" className="hidden sm:inline text-slate-300 hover:text-white">
              Admin
            </Link>
          </div>
        </div>
      </div> */}

      {/* Main Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E9EAE7] no-print">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <BrandLogo />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#20252D]">
            <NavLink to="/" className={({ isActive }) => (isActive ? 'text-[#E66A35] font-semibold' : 'hover:text-[#101D35]')}>
              Home
            </NavLink>
            <NavLink to="/routes" className={({ isActive }) => (isActive ? 'text-[#E66A35] font-semibold' : 'hover:text-[#101D35]')}>
              Routes &amp; Stops
            </NavLink>
            <NavLink to="/search" className={({ isActive }) => (isActive ? 'text-[#E66A35] font-semibold' : 'hover:text-[#101D35]')}>
              Book Ride
            </NavLink>
            <NavLink to="/track-booking" className={({ isActive }) => (isActive ? 'text-[#E66A35] font-semibold' : 'hover:text-[#101D35]')}>
              Track Booking
            </NavLink>
            <NavLink to="/contact" className={({ isActive }) => (isActive ? 'text-[#E66A35] font-semibold' : 'hover:text-[#101D35]')}>
              Contact
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to={accountPath}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E9EAE7] bg-[#F8F7F3] hover:bg-[#E9EAE7] text-sm font-semibold text-[#101D35] transition-colors"
            >
              <UserIcon className="w-4 h-4 text-[#101D35]" />
              <span>{user ? user.name.split(' ')[0] : 'Sign In'}</span>
            </Link>
            <Link
              to="/search"
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Book Seat
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg border border-[#E9EAE7] text-[#101D35] hover:bg-[#F8F7F3]"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="md:hidden bg-white border-b border-[#E9EAE7] px-4 py-4 space-y-2">
            {[
              ['/', 'Home'],
              ['/routes', 'Routes & Timings'],
              ['/search', 'Search Available Rides'],
              ['/track-booking', 'Track / Cancel Booking'],
              [accountPath, user ? `My Account (${user.name.split(' ')[0]})` : 'Customer Login / Register'],
              ['/about-us', 'About Sunny Taxi Services'],
              ['/contact', 'Contact Support'],
              ['/driver/login', 'Driver Portal'],
              ['/admin/login', 'Admin Portal'],
            ].map(([to, label]) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#20252D] hover:bg-[#F8F7F3]"
              >
                {label}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className={`flex-1 ${hideBottomNav ? '' : 'pb-24 md:pb-0'}`}>{children}</main>

      {/* Footer */}
      <footer className="bg-[#101D35] text-slate-300 pt-12 pb-24 md:pb-10 no-print">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <BrandLogo dark />
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Reliable, daily scheduled AC intercity shared cab service connecting Gopalganj, Siwan, and Patna with verified drivers and fixed transparent fares.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <a
                href={`tel:+91${phone}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/15 px-3 py-2 rounded-lg"
              >
                <Phone className="w-4 h-4 text-[#E66A35]" />
                {phone}
              </a>
              <a
                href={`https://wa.me/91${phone}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-2 rounded-lg"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-display font-semibold text-white text-sm uppercase tracking-wider mb-4">Popular Routes</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/routes" className="hover:text-white">Gopalganj to Patna (5:00 AM)</Link></li>
              <li><Link to="/routes" className="hover:text-white">Siwan to Patna (6:20 AM)</Link></li>
              <li><Link to="/routes" className="hover:text-white">Patna to Gopalganj (3:00 PM)</Link></li>
              <li><Link to="/routes" className="hover:text-white">Patna R Block to Siwan</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-white text-sm uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/search" className="hover:text-white">Search Rides</Link></li>
              <li><Link to="/track-booking" className="hover:text-white">Track / Download Ticket</Link></li>
              <li><Link to="/about-us" className="hover:text-white">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white">Help &amp; Support</Link></li>
              <li><Link to="/driver/login" className="hover:text-white">Driver Login</Link></li>
              <li><Link to="/admin/login" className="hover:text-white">Admin Console</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-semibold text-white text-sm uppercase tracking-wider mb-4">Policies</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/cancellation-policy" className="hover:text-white">Cancellation &amp; Refund Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            </ul>
            <p className="mt-4 text-xs text-slate-400">
              Dispatch Office: Near Jamunha Petrol Pump, Gopalganj, Bihar
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
          <p>&copy; {new Date().getFullYear()} Sunny Taxi Services. All rights reserved.</p>
          <p>Safe &amp; Punctual Intercity Mobility • Bihar</p>
        </div>
      </footer>

      {/* Mobile Floating Bottom Navigation */}
      {!hideBottomNav && (
        <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E9EAE7] grid grid-cols-4 h-16 px-2 shadow-[0_10px_30px_rgba(16,29,53,0.16)] no-print">
          {[
            { to: '/', label: 'Home', icon: Home },
            { to: '/search', label: 'Search', icon: Search },
            { to: '/track-booking', label: 'Bookings', icon: Ticket },
            { to: accountPath, label: user ? 'Account' : 'Login', icon: UserIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center justify-center gap-0.5 my-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-[#E66A35] bg-[#E66A35]/10'
                    : 'text-slate-500 hover:text-[#101D35]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['confirmed', 'paid', 'captured', 'collected_cash', 'completed', 'active', 'processed', 'boarded'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['pending', 'pending_cash', 'scheduled', 'boarding', 'started', 'requested', 'initiated'].includes(s)) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (['cancelled', 'failed', 'blocked', 'no_show', 'rejected'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border capitalize ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function GoogleMapLink({ lat, lng, label }: { lat?: number | null; lng?: number | null; label: string }) {
  const href = lat && lng
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label + ', Bihar')}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs font-medium text-[#101D35] hover:text-[#E66A35] underline underline-offset-2"
    >
      <MapPin className="w-3.5 h-3.5 text-[#E66A35]" />
      <span>View on Maps</span>
    </a>
  );
}
