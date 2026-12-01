import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardList,
  LogOut,
  MapPin,
  Phone,
  QrCode,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../lib/api';
import type { Booking, Driver, TripItem } from '../../types';

function DriverShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col pb-20">
      <header className="bg-[#101D35] text-white px-4 h-14 flex items-center justify-between sticky top-0 z-40">
        <Link to="/driver/dashboard" className="font-display font-bold text-base flex items-center gap-2">
          <Car className="w-5 h-5 text-[#E66A35]" />
          <span>Sunny Taxi Driver</span>
        </Link>
        <div className="flex items-center gap-3 text-xs">
          <span className="hidden sm:inline text-slate-300">{user?.name}</span>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/driver/login');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">{children}</main>

      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E9EAE7] grid grid-cols-3 h-16">
        {[
          { to: '/driver/dashboard', label: 'Today', icon: Calendar },
          { to: '/driver/trips', label: 'My Trips', icon: ClipboardList },
          { to: '/driver/profile', label: 'Profile', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  isActive ? 'text-[#E66A35]' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

export function DriverLoginPage() {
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
        expected_role: 'driver',
      });
      setSession(res.data.token, res.data.user);
      navigate('/driver/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101D35] flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full bg-white rounded-xl p-6 sm:p-8 shadow-lg">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-lg bg-[#101D35] flex items-center justify-center">
            <Car className="w-5 h-5 text-[#E66A35]" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#101D35]">Driver Partner Login</h1>
            <p className="text-xs text-slate-500">Sunny Taxi Services Dispatch</p>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Registered Mobile or Email</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. 9835011223 or driver1@cabflow.in"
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
            {loading ? 'Signing In...' : 'Sign In to Driver Portal'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#E9EAE7] text-center text-xs text-slate-500">
          <Link to="/" className="text-[#101D35] font-semibold hover:underline">
            ← Back to Sunny Taxi Services Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function DriverDashboardPage() {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [stats, setStats] = useState<{ today_trips_count: number; upcoming_count: number; completed_count: number } | null>(null);
  const [todayTrips, setTodayTrips] = useState<Array<TripItem & { bookings?: Booking[] }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/driver/dashboard')
      .then((res) => {
        setDriver(res.data.driver);
        setStats(res.data.stats);
        setTodayTrips(res.data.today_trips || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <DriverShell>
      {loading ? (
        <div className="h-48 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
      ) : (
        <div className="space-y-5">
          {driver && (
            <div className="bg-[#101D35] text-white rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-wider text-[#E66A35] font-bold">On Duty</span>
                <h1 className="font-display text-xl font-bold mt-0.5">{driver.full_name}</h1>
                <p className="text-xs text-slate-300 mt-1">
                  {driver.assigned_vehicle
                    ? `${driver.assigned_vehicle.model} (${driver.assigned_vehicle.registration_number})`
                    : 'Vehicle assigned per schedule'}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-300">Rating</div>
                <div className="font-display text-2xl font-extrabold text-[#E66A35]">{driver.rating}★</div>
              </div>
            </div>
          )}

          {stats && (
            <div className="grid grid-cols-3 gap-3">
              {[
                ['Today', stats.today_trips_count],
                ['Upcoming', stats.upcoming_count],
                ['Completed', stats.completed_count],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-white border border-[#E9EAE7] rounded-xl p-3.5 text-center">
                  <span className="text-[11px] text-slate-500 block">{label}</span>
                  <span className="font-display text-2xl font-extrabold text-[#101D35]">{val}</span>
                </div>
              ))}
            </div>
          )}

          <div>
            <h2 className="font-display font-bold text-lg text-[#101D35] mb-3">Today's Assigned Trips</h2>
            {todayTrips.length === 0 ? (
              <div className="bg-white border border-[#E9EAE7] rounded-xl p-8 text-center text-sm text-slate-600">
                No trips assigned for today. Check Upcoming Trips.
              </div>
            ) : (
              <div className="space-y-3">
                {todayTrips.map((trip) => (
                  <Link
                    key={trip.id}
                    to={`/driver/trip/${trip.id}`}
                    className="block bg-white border border-[#E9EAE7] rounded-xl p-4 shadow-sm hover:border-[#101D35] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-lg text-[#101D35]">
                        {trip.departure_time?.slice(0, 5)}
                      </span>
                      <StatusBadge status={trip.status} />
                    </div>
                    <div className="font-semibold text-sm text-[#101D35] mt-1">{trip.route?.name}</div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
                      <span>{trip.vehicle?.registration_number}</span>
                      <span className="font-semibold text-[#E66A35]">
                        {trip.bookings?.length || 0} Booking(s) → Manage Trip
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DriverShell>
  );
}

export function DriverTripsPage() {
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'completed'>('upcoming');
  const [trips, setTrips] = useState<Array<TripItem & { bookings?: Booking[] }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/driver/trips', { params: { filter } })
      .then((res) => setTrips(res.data.trips || []))
      .finally(() => setLoading(false));
  }, [filter]);

  return (
    <DriverShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-[#101D35]">Assigned Trips</h1>
          <div className="flex gap-1.5">
            {(['today', 'upcoming', 'completed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  filter === f ? 'bg-[#101D35] text-white' : 'bg-white border border-[#E9EAE7] text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-40 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
        ) : trips.length === 0 ? (
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-8 text-center text-sm text-slate-600">
            No {filter} trips found.
          </div>
        ) : (
          trips.map((trip) => (
            <Link
              key={trip.id}
              to={`/driver/trip/${trip.id}`}
              className="block bg-white border border-[#E9EAE7] rounded-xl p-4 shadow-sm hover:border-[#101D35]"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-[#101D35]">
                  {trip.departure_date} • {trip.departure_time?.slice(0, 5)}
                </span>
                <StatusBadge status={trip.status} />
              </div>
              <div className="text-sm font-semibold text-[#101D35] mt-1">{trip.route?.name}</div>
              <div className="text-xs text-slate-500 mt-1">
                Vehicle: {trip.vehicle?.model} ({trip.vehicle?.registration_number}) • {trip.bookings?.length || 0} Bookings
              </div>
            </Link>
          ))
        )}
      </div>
    </DriverShell>
  );
}

export function DriverTripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [trip, setTrip] = useState<(TripItem & { bookings?: Booking[]; trip_updates?: Array<{ id: number; status: string; message: string; issue_type?: string; created_at: string }> }) | null>(null);
  const [qrInput, setQrInput] = useState('');
  const [issueType, setIssueType] = useState('traffic_delay');
  const [issueMsg, setIssueMsg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadTrip = () => {
    setLoading(true);
    api
      .get(`/driver/trips/${id}`)
      .then((res) => setTrip(res.data.trip))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTrip();
  }, [id]);

  const nextStatusMap: Record<string, { status: 'boarding' | 'started' | 'completed'; label: string }> = {
    scheduled: { status: 'boarding', label: 'Start Boarding' },
    boarding: { status: 'started', label: 'Start Journey' },
    started: { status: 'completed', label: 'Complete Journey' },
  };

  const handleStatusAdvance = async () => {
    if (!trip) return;
    const next = nextStatusMap[trip.status];
    if (!next) return;
    setError('');
    try {
      const res = await api.patch(`/driver/trips/${trip.id}/status`, { status: next.status });
      setFeedback(res.data.message);
      loadTrip();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    setError('');
    setFeedback('');
    try {
      const res = await api.post(`/driver/trips/${trip.id}/verify-qr`, {
        code: qrInput,
        mark_boarded: true,
      });
      setFeedback(res.data.message);
      setQrInput('');
      loadTrip();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handlePassengerAction = async (passengerId: number, status: 'boarded' | 'no_show', collectCash = false) => {
    if (!trip) return;
    try {
      await api.patch(`/driver/trips/${trip.id}/passengers/${passengerId}`, {
        boarding_status: status,
        collect_cash: collectCash,
      });
      setFeedback('Passenger boarding updated.');
      loadTrip();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    try {
      const res = await api.post(`/driver/trips/${trip.id}/issues`, {
        issue_type: issueType,
        message: issueMsg,
      });
      setFeedback(res.data.message);
      setIssueMsg('');
      loadTrip();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <DriverShell>
        <div className="h-64 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
      </DriverShell>
    );
  }

  if (!trip) {
    return (
      <DriverShell>
        <div className="bg-white rounded-xl p-8 text-center">Trip not found or not assigned to you.</div>
      </DriverShell>
    );
  }

  const nextAction = nextStatusMap[trip.status];

  return (
    <DriverShell>
      <div className="space-y-5">
        {/* Header & Workflow Button */}
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500">
                {trip.departure_date} • {trip.departure_time?.slice(0, 5)}
              </span>
              <h1 className="font-display text-xl font-bold text-[#101D35]">{trip.route?.name}</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {trip.vehicle?.model} ({trip.vehicle?.registration_number})
              </p>
            </div>
            <StatusBadge status={trip.status} />
          </div>

          {/* Workflow Progress */}
          <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold text-center">
            {['scheduled', 'boarding', 'started', 'completed'].map((st) => (
              <div
                key={st}
                className={`py-1.5 rounded capitalize ${
                  trip.status === st ? 'bg-[#101D35] text-white' : 'bg-[#F8F7F3] text-slate-500 border border-[#E9EAE7]'
                }`}
              >
                {st}
              </div>
            ))}
          </div>

          {nextAction && (
            <button
              type="button"
              onClick={handleStatusAdvance}
              className="w-full h-12 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm"
            >
              {nextAction.label}
            </button>
          )}
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{feedback}</div>
        )}
        {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

        {/* QR / PNR Verification */}
        <form onSubmit={handleVerifyQr} className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3">
          <h2 className="font-display font-bold text-base text-[#101D35] flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#E66A35]" /> Verify Ticket &amp; Mark Boarded
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Enter PNR or paste QR payload"
              className="flex-1 h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
            <button type="submit" className="px-4 h-11 rounded-lg bg-[#101D35] text-white text-xs font-semibold">
              Verify &amp; Board
            </button>
          </div>
        </form>

        {/* Passenger List */}
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="font-display font-bold text-base text-[#101D35]">
            Passenger Manifest ({trip.bookings?.length || 0} Bookings)
          </h2>

          {(!trip.bookings || trip.bookings.length === 0) && (
            <p className="text-sm text-slate-500">No active bookings on this schedule yet.</p>
          )}

          {trip.bookings?.map((b) => (
            <div key={b.id} className="p-4 rounded-xl bg-[#F8F7F3] border border-[#E9EAE7] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-display font-bold text-[#101D35] mr-2">{b.pnr}</span>
                  <StatusBadge status={b.payment_status} />
                </div>
                <span className="text-xs font-semibold text-[#E66A35]">
                  Seats: {b.seats?.map((s) => s.seat_code).join(', ')}
                </span>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#101D35]" /> {b.pickup_name} → {b.drop_name}
                </span>
                <a href={`tel:+91${b.contact_phone}`} className="inline-flex items-center gap-1 font-semibold text-[#101D35]">
                  <Phone className="w-3.5 h-3.5 text-[#E66A35]" /> {b.contact_phone}
                </a>
                {b.payment_method === 'cash' && b.payment_status === 'pending' && (
                  <span className="font-bold text-amber-800">Collect Cash: ₹{Math.round(Number(b.total_amount))}</span>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/70">
                {b.passengers?.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <strong className="text-[#101D35]">
                        [{p.seat_code}] {p.full_name}
                      </strong>{' '}
                      <StatusBadge status={p.boarding_status || 'pending'} />
                    </div>
                    {p.id && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handlePassengerAction(p.id!, 'boarded', b.payment_method === 'cash' && b.payment_status === 'pending')
                          }
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Boarded
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePassengerAction(p.id!, 'no_show', false)}
                          className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3 h-3" /> No-Show
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Report Issue */}
        <form onSubmit={handleReportIssue} className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3">
          <h2 className="font-display font-bold text-base text-[#101D35] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Report Trip Issue to Dispatch
          </h2>
          <select
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          >
            <option value="traffic_delay">Traffic / Highway Delay</option>
            <option value="vehicle_issue">Vehicle Maintenance Issue</option>
            <option value="passenger_delay">Passenger Late at Stop</option>
            <option value="other">Other Update</option>
          </select>
          <textarea
            required
            rows={2}
            value={issueMsg}
            onChange={(e) => setIssueMsg(e.target.value)}
            placeholder="Describe delay or issue for admin dispatch..."
            className="w-full p-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          />
          <button type="submit" className="px-4 h-10 rounded-lg bg-[#101D35] text-white text-xs font-semibold">
            Send Update
          </button>
        </form>
      </div>
    </DriverShell>
  );
}

export function DriverProfilePage() {
  const { user } = useAuth();
  return (
    <DriverShell>
      <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#101D35] text-white flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-[#E66A35]" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#101D35]">{user?.name}</h1>
            <p className="text-xs text-slate-500">{user?.phone} • {user?.email}</p>
          </div>
        </div>
        {user?.driver && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E9EAE7] text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Driving Licence</span>
              <span className="font-semibold text-[#101D35]">{user.driver.license_number}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Assigned Vehicle</span>
              <span className="font-semibold text-[#101D35]">
                {user.driver.assigned_vehicle
                  ? `${user.driver.assigned_vehicle.model} (${user.driver.assigned_vehicle.registration_number})`
                  : 'Assigned per trip'}
              </span>
            </div>
          </div>
        )}
      </div>
    </DriverShell>
  );
}
