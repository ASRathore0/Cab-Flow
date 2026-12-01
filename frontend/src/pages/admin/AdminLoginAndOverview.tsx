import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AdminShell } from '../../components/PortalLayout';
import { StatusBadge } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../lib/api';
import type { Booking } from '../../types';
import { ADMIN_NAV_ITEMS } from './AdminNav';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', {
        identifier: identifier.trim(),
        password,
        expected_role: 'admin,dispatcher',
      });
      setSession(res.data.token, res.data.user);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101D35] flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full bg-white rounded-xl p-6 sm:p-8 shadow-lg">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-10 h-10 rounded-lg bg-[#101D35] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#E66A35]" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#101D35]">Sunny Taxi Services Admin</h1>
            <p className="text-xs text-slate-500">Operations, Fleet &amp; Finance Login</p>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Admin Email or Mobile</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@cabflow.in"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm"
          >
            {loading ? 'Signing In...' : 'Sign In to Admin'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#E9EAE7] text-center text-xs">
          <Link to="/" className="text-[#101D35] font-semibold hover:underline">
            ← Back to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}

interface OverviewResponse {
  kpis: {
    total_bookings: number;
    today_bookings: number;
    upcoming_journeys: number;
    completed_trips: number;
    cancelled_bookings: number;
    total_revenue: number;
    pending_payments: number;
    occupancy_rate: number;
    available_seats: number;
  };
  charts: {
    daily_bookings: Array<{ date: string; bookings: number; revenue: number }>;
    monthly_revenue: Array<{ month: string; bookings: number; revenue: number }>;
    popular_routes: Array<{ id: number; name: string; bookings_count: number; revenue: number }>;
    payment_methods: Array<{ payment_method: string; count: number; total: number }>;
  };
  recent_bookings: Booking[];
}

export function AdminDashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/overview')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  const maxDaily = Math.max(1, ...(data?.charts.daily_bookings.map((d) => d.bookings) || [1]));
  const maxMonthly = Math.max(1, ...(data?.charts.monthly_revenue.map((m) => m.revenue) || [1]));

  return (
    <AdminShell title="Business Overview" navItems={ADMIN_NAV_ITEMS}>
      {loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              ['Total Bookings', data.kpis.total_bookings, 'text-[#101D35]'],
              ["Today's Bookings", data.kpis.today_bookings, 'text-[#E66A35]'],
              ['Upcoming Trips', data.kpis.upcoming_journeys, 'text-[#101D35]'],
              ['Completed Trips', data.kpis.completed_trips, 'text-emerald-700'],
              ['Cancelled', data.kpis.cancelled_bookings, 'text-rose-600'],
              ['Total Revenue', `₹${Math.round(data.kpis.total_revenue).toLocaleString()}`, 'text-emerald-700'],
              ['Pending Payments', `₹${Math.round(data.kpis.pending_payments).toLocaleString()}`, 'text-amber-700'],
              ['Occupancy (7d)', `${data.kpis.occupancy_rate}%`, 'text-[#101D35]'],
              ['Available Seats (7d)', data.kpis.available_seats, 'text-[#101D35]'],
            ].map(([label, val, color]) => (
              <div key={String(label)} className="bg-white border border-[#E9EAE7] rounded-xl p-4 shadow-sm">
                <span className="text-xs text-slate-500 block">{label}</span>
                <span className={`font-display text-2xl font-extrabold mt-1 block ${color}`}>{val}</span>
              </div>
            ))}
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Bookings Bar Chart */}
            <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
              <h2 className="font-display font-bold text-base text-[#101D35] mb-4">Daily Bookings (Last 14 Days)</h2>
              <div className="h-48 flex items-end gap-1.5 pt-4">
                {data.charts.daily_bookings.map((d) => (
                  <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full group">
                    <span className="text-[10px] font-bold text-[#101D35] mb-1">{d.bookings > 0 ? d.bookings : ''}</span>
                    <div
                      className="w-full bg-[#101D35] group-hover:bg-[#E66A35] rounded-t transition-colors"
                      style={{ height: `${Math.max(6, (d.bookings / maxDaily) * 130)}px` }}
                      title={`${d.date}: ${d.bookings} bookings (₹${d.revenue})`}
                    />
                    <span className="text-[9px] text-slate-500 mt-1.5 truncate w-full text-center">
                      {d.date.split(' ')[0]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Revenue Bar Chart */}
            <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
              <h2 className="font-display font-bold text-base text-[#101D35] mb-4">Monthly Collected Revenue</h2>
              <div className="h-48 flex items-end gap-3 pt-4">
                {data.charts.monthly_revenue.map((m) => (
                  <div key={m.month} className="flex-1 flex flex-col items-center justify-end h-full">
                    <span className="text-[10px] font-bold text-emerald-700 mb-1">
                      {m.revenue > 0 ? `₹${Math.round(m.revenue)}` : ''}
                    </span>
                    <div
                      className="w-full bg-[#E66A35] rounded-t"
                      style={{ height: `${Math.max(8, (m.revenue / maxMonthly) * 130)}px` }}
                    />
                    <span className="text-[10px] text-slate-600 mt-1.5 text-center">{m.month}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Popular Routes & Payment Methods */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
              <h2 className="font-display font-bold text-base text-[#101D35] mb-3">Popular Routes</h2>
              <div className="space-y-3">
                {data.charts.popular_routes.map((r) => (
                  <div key={r.id} className="p-3 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7] flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-[#101D35]">{r.name}</div>
                      <div className="text-xs text-slate-500">{r.bookings_count} booking(s)</div>
                    </div>
                    <div className="font-display font-bold text-[#101D35]">₹{Math.round(r.revenue)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
              <h2 className="font-display font-bold text-base text-[#101D35] mb-3">Payment Method Distribution</h2>
              <div className="space-y-3">
                {data.charts.payment_methods.map((pm) => (
                  <div key={pm.payment_method} className="p-3 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7] flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-[#101D35] uppercase">{pm.payment_method}</div>
                      <div className="text-xs text-slate-500">{pm.count} booking(s)</div>
                    </div>
                    <div className="font-display font-bold text-[#E66A35]">₹{Math.round(Number(pm.total))}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Bookings */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-[#E9EAE7] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#101D35]">Recent Bookings</h2>
              <Link to="/admin/bookings" className="text-xs font-semibold text-[#E66A35] hover:underline">
                View All →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8F7F3] text-xs uppercase text-slate-500 border-b border-[#E9EAE7]">
                  <tr>
                    <th className="p-3">PNR</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Route</th>
                    <th className="p-3">Seats</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_bookings.map((b) => (
                    <tr key={b.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                      <td className="p-3 font-bold text-[#101D35]">{b.pnr}</td>
                      <td className="p-3">
                        <div className="font-medium">{b.contact_name}</div>
                        <div className="text-xs text-slate-500">{b.contact_phone}</div>
                      </td>
                      <td className="p-3 text-xs">{b.pickup_name} → {b.drop_name}</td>
                      <td className="p-3 font-semibold text-[#E66A35]">{b.seats?.map((s) => s.seat_code).join(', ')}</td>
                      <td className="p-3 font-bold">₹{Math.round(Number(b.total_amount))}</td>
                      <td className="p-3"><StatusBadge status={b.booking_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
