import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CreditCard,
  Download,
  HelpCircle,
  History,
  LogOut,
  Plus,
  Ticket,
  Trash2,
  User as UserIcon,
  Users,
  XCircle,
} from 'lucide-react';
import { CustomerLayout, StatusBadge } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { API_BASE_URL, api, getErrorMessage } from '../lib/api';
import type { Booking, SavedPassenger } from '../types';

export function CustomerDashboardPage() {
  const { user, logout, refreshUser } = useAuth();
  const { settings } = useMeta();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState<'upcoming' | 'history' | 'payments' | 'passengers' | 'profile' | 'support'>(
    location.pathname === '/my-bookings' ? 'history' : 'upcoming'
  );
  const [stats, setStats] = useState<{
    upcoming_count: number;
    completed_count: number;
    cancelled_count: number;
    total_spent: number;
    saved_passengers_count: number;
  } | null>(null);
  const [upcoming, setUpcoming] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Array<{ id: number; gateway: string; amount: number; status: string; created_at: string; booking?: { pnr: string; pickup_name: string; drop_name: string } }>>([]);
  const [savedPassengers, setSavedPassengers] = useState<SavedPassenger[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Saved passenger form
  const [spName, setSpName] = useState('');
  const [spAge, setSpAge] = useState('');
  const [spGender, setSpGender] = useState<'male' | 'female' | 'other'>('male');
  const [spPhone, setSpPhone] = useState('');

  // Profile form
  const [profName, setProfName] = useState(user?.name || '');
  const [profEmail, setProfEmail] = useState(user?.email || '');
  const [profEmergency, setProfEmergency] = useState(user?.customer?.emergency_contact || '');
  const [profStop, setProfStop] = useState(user?.customer?.default_pickup_stop || '');

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashRes, bookRes, payRes, spRes] = await Promise.all([
        api.get('/customer/dashboard'),
        api.get('/customer/bookings'),
        api.get('/customer/payments'),
        api.get('/customer/saved-passengers'),
      ]);
      setStats(dashRes.data.stats);
      setUpcoming(dashRes.data.upcoming_trips || []);
      setAllBookings(bookRes.data.data || []);
      setPayments(payRes.data.data || []);
      setSavedPassengers(spRes.data.passengers || []);
      if (dashRes.data.customer) {
        setProfName(dashRes.data.customer.full_name || '');
        setProfEmail(dashRes.data.customer.email || '');
        setProfEmergency(dashRes.data.customer.emergency_contact || '');
        setProfStop(dashRes.data.customer.default_pickup_stop || '');
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const handleCancelBooking = async (booking: Booking) => {
    const reason = window.prompt(`Cancel booking ${booking.pnr}? Enter cancellation reason:`);
    if (!reason) return;
    try {
      const res = await api.post(`/bookings/${booking.id}/cancel`, { reason });
      setFeedback(res.data.message);
      loadData();
    } catch (err) {
      setFeedback(getErrorMessage(err));
    }
  };

  const handleAddPassenger = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/customer/saved-passengers', {
        name: spName,
        age: spAge ? Number(spAge) : null,
        gender: spGender,
        phone: spPhone || null,
      });
      setSpName('');
      setSpAge('');
      setSpPhone('');
      setFeedback('Saved passenger added.');
      loadData();
    } catch (err) {
      setFeedback(getErrorMessage(err));
    }
  };

  const handleDeletePassenger = async (id: number) => {
    await api.delete(`/customer/saved-passengers/${id}`);
    loadData();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/customer/profile', {
        name: profName,
        email: profEmail || null,
        emergency_contact: profEmergency || null,
        default_pickup_stop: profStop || null,
      });
      await refreshUser();
      setFeedback('Profile updated successfully.');
    } catch (err) {
      setFeedback(getErrorMessage(err));
    }
  };

  const supportPhone = settings.support_phone || '9006066877';

  return (
    <CustomerLayout>
      <div className="bg-[#101D35] text-white py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Customer Portal</span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Welcome, {user?.name}</h1>
            <p className="text-xs sm:text-sm text-slate-300">{user?.phone || user?.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/search"
              className="px-4 py-2 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-xs sm:text-sm font-semibold"
            >
              + Book New Ride
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Quick Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              ['Upcoming Rides', stats.upcoming_count],
              ['Completed Trips', stats.completed_count],
              ['Saved Passengers', stats.saved_passengers_count],
              ['Total Paid', `₹${Math.round(stats.total_spent)}`],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-white border border-[#E9EAE7] rounded-xl p-4 shadow-sm">
                <span className="text-xs text-slate-500 block">{label}</span>
                <span className="font-display text-2xl font-extrabold text-[#101D35] mt-1 block">{val}</span>
              </div>
            ))}
          </div>
        )}

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {feedback}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#E9EAE7] pb-3">
          {[
            ['upcoming', 'Upcoming Trips', Ticket],
            ['history', 'Booking History', History],
            ['payments', 'Payments', CreditCard],
            ['passengers', 'Saved Passengers', Users],
            ['profile', 'Profile', UserIcon],
            ['support', 'Support', HelpCircle],
          ].map(([key, label, Icon]) => {
            const IconComp = Icon as typeof Ticket;
            const active = tab === key;
            return (
              <button
                key={String(key)}
                type="button"
                onClick={() => setTab(key as typeof tab)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  active ? 'bg-[#101D35] text-white' : 'bg-white border border-[#E9EAE7] text-slate-700 hover:bg-[#F8F7F3]'
                }`}
              >
                <IconComp className="w-4 h-4" />
                <span>{String(label)}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Contents */}
        {loading ? (
          <div className="h-48 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
        ) : (
          <>
            {(tab === 'upcoming' || tab === 'history') && (
              <div className="space-y-4">
                {(tab === 'upcoming' ? upcoming : allBookings).length === 0 ? (
                  <div className="bg-white border border-[#E9EAE7] rounded-xl p-10 text-center">
                    <p className="font-display font-bold text-[#101D35]">No bookings in this view</p>
                    <Link to="/search" className="mt-3 inline-flex px-4 py-2 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
                      Book a Cab
                    </Link>
                  </div>
                ) : (
                  (tab === 'upcoming' ? upcoming : allBookings).map((b) => (
                    <div key={b.id} className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display font-extrabold text-[#101D35]">{b.pnr}</span>
                          <StatusBadge status={b.booking_status} />
                          <StatusBadge status={b.payment_status} />
                        </div>
                        <div className="text-sm font-semibold text-[#101D35]">
                          {b.pickup_name} → {b.drop_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {b.schedule?.departure_date} at {b.schedule?.departure_time?.slice(0, 5)} • Seats:{' '}
                          <strong className="text-[#E66A35]">{b.seats?.map((s) => s.seat_code).join(', ')}</strong> • ₹
                          {Math.round(Number(b.total_amount))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/booking-confirmation/${b.pnr}?token=${encodeURIComponent(b.qr_token)}`}
                          className="px-3.5 py-2 rounded-lg border border-[#E9EAE7] bg-[#F8F7F3] text-xs font-semibold text-[#101D35]"
                        >
                          View Ticket
                        </Link>
                        <a
                          href={`${API_BASE_URL}/bookings/${b.pnr}/ticket-pdf?token=${encodeURIComponent(b.qr_token)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-lg bg-[#101D35] text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </a>
                        {!['cancelled', 'completed'].includes(b.booking_status) && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(b)}
                            className="px-3.5 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'payments' && (
              <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
                      <tr>
                        <th className="p-3.5">PNR</th>
                        <th className="p-3.5">Route</th>
                        <th className="p-3.5">Gateway</th>
                        <th className="p-3.5">Amount</th>
                        <th className="p-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                          <td className="p-3.5 font-bold text-[#101D35]">{p.booking?.pnr}</td>
                          <td className="p-3.5 text-slate-600">{p.booking?.pickup_name} → {p.booking?.drop_name}</td>
                          <td className="p-3.5 uppercase text-xs font-semibold">{p.gateway}</td>
                          <td className="p-3.5 font-bold">₹{Math.round(Number(p.amount))}</td>
                          <td className="p-3.5"><StatusBadge status={p.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'passengers' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <form onSubmit={handleAddPassenger} className="md:col-span-5 bg-white border border-[#E9EAE7] rounded-xl p-5 space-y-3">
                  <h3 className="font-display font-bold text-[#101D35]">Add Saved Passenger</h3>
                  <input
                    type="text"
                    required
                    value={spName}
                    onChange={(e) => setSpName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={spAge}
                      onChange={(e) => setSpAge(e.target.value)}
                      placeholder="Age"
                      className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                    />
                    <select
                      value={spGender}
                      onChange={(e) => setSpGender(e.target.value as 'male' | 'female' | 'other')}
                      className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <input
                    type="tel"
                    value={spPhone}
                    onChange={(e) => setSpPhone(e.target.value)}
                    placeholder="Mobile (optional)"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <button type="submit" className="w-full h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5">
                    <Plus className="w-4 h-4" /> Save Passenger
                  </button>
                </form>

                <div className="md:col-span-7 space-y-3">
                  {savedPassengers.map((sp) => (
                    <div key={sp.id} className="bg-white border border-[#E9EAE7] rounded-xl p-4 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-[#101D35]">{sp.name}</div>
                        <div className="text-xs text-slate-500 capitalize">
                          {sp.age || '-'} yrs • {sp.gender || '-'} {sp.phone ? `• ${sp.phone}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePassenger(sp.id)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <form onSubmit={handleUpdateProfile} className="max-w-lg bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-4">
                <h3 className="font-display font-bold text-lg text-[#101D35]">Profile Management</h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={profEmail}
                    onChange={(e) => setProfEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Emergency Contact</label>
                  <input
                    type="tel"
                    value={profEmergency}
                    onChange={(e) => setProfEmergency(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Pickup Stop</label>
                  <input
                    type="text"
                    value={profStop}
                    onChange={(e) => setProfStop(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                </div>
                <button type="submit" className="px-5 h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
                  Save Changes
                </button>
              </form>
            )}

            {tab === 'support' && (
              <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-3">
                <h3 className="font-display font-bold text-lg text-[#101D35]">Customer Support &amp; Helpline</h3>
                <p className="text-sm text-slate-600">
                  For immediate pickup coordination, schedule inquiries, or refund assistance, contact our Bihar dispatch desk.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <a href={`tel:+91${supportPhone}`} className="px-4 py-2.5 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
                    Call {supportPhone}
                  </a>
                  <a
                    href={`https://wa.me/91${supportPhone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
                  >
                    WhatsApp Support
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
