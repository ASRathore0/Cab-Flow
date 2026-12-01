import React, { useEffect, useState } from 'react';
import { Download, MailCheck, Plus, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/PortalLayout';
import { StatusBadge } from '../../components/Layout';
import { API_BASE_URL, api, getErrorMessage } from '../../lib/api';
import type { Booking, Driver, RouteItem, Vehicle } from '../../types';
import { ADMIN_NAV_ITEMS } from './AdminNav';

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const loadBookings = () => {
    setLoading(true);
    api
      .get('/admin/bookings', {
        params: {
          search: search || undefined,
          booking_status: statusFilter || undefined,
        },
      })
      .then((res) => setBookings(res.data.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter]);

  const updateBooking = async (id: number, payload: { booking_status?: string; payment_status?: string }) => {
    try {
      await api.patch(`/admin/bookings/${id}/status`, payload);
      setMsg('Booking updated.');
      loadBookings();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const resendConfirmation = async (id: number) => {
    try {
      const res = await api.post(`/admin/bookings/${id}/resend-confirmation`);
      setMsg(res.data.message);
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  return (
    <AdminShell title="Booking Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-4">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadBookings()}
              placeholder="Search by PNR, name, or phone..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="boarded">Boarded</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button type="button" onClick={loadBookings} className="px-4 h-10 rounded-lg bg-[#101D35] text-white text-sm font-semibold">
            Search
          </button>
        </div>

        {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

        <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">PNR</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Journey</th>
                  <th className="p-3">Seats</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-500">
                      Loading bookings...
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                      <td className="p-3 font-bold text-[#101D35]">{b.pnr}</td>
                      <td className="p-3">
                        <div className="font-semibold">{b.contact_name}</div>
                        <div className="text-xs text-slate-500">{b.contact_phone}</div>
                      </td>
                      <td className="p-3 text-xs">
                        <div className="font-medium text-[#101D35]">{b.pickup_name} → {b.drop_name}</div>
                        <div className="text-slate-500">{b.schedule?.departure_date} • {b.schedule?.departure_time?.slice(0, 5)}</div>
                      </td>
                      <td className="p-3 font-bold text-[#E66A35]">{b.seats?.map((s) => s.seat_code).join(', ')}</td>
                      <td className="p-3">
                        <div className="font-bold">₹{Math.round(Number(b.total_amount))} ({b.payment_method})</div>
                        <StatusBadge status={b.payment_status} />
                      </td>
                      <td className="p-3"><StatusBadge status={b.booking_status} /></td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {b.booking_status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => updateBooking(b.id, { booking_status: 'confirmed' })}
                              className="px-2 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Confirm
                            </button>
                          )}
                          {b.payment_status === 'pending' && b.booking_status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => updateBooking(b.id, { payment_status: 'paid' })}
                              className="px-2 py-1 rounded bg-[#101D35] text-white text-xs font-semibold"
                            >
                              Mark Paid
                            </button>
                          )}
                          {b.booking_status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => updateBooking(b.id, { booking_status: 'cancelled' })}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => resendConfirmation(b.id)}
                            title="Resend Notification"
                            className="p-1.5 rounded border border-slate-200 hover:bg-[#F8F7F3]"
                          >
                            <MailCheck className="w-3.5 h-3.5 text-[#101D35]" />
                          </button>
                          <a
                            href={`${API_BASE_URL}/bookings/${b.pnr}/ticket-pdf?token=${encodeURIComponent(b.qr_token)}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Download PDF"
                            className="p-1.5 rounded border border-slate-200 hover:bg-[#F8F7F3]"
                          >
                            <Download className="w-3.5 h-3.5 text-[#E66A35]" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminRoutesPage() {
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [dest, setDest] = useState('');
  const [distance, setDistance] = useState('155');
  const [duration, setDuration] = useState('240');
  const [baseFare, setBaseFare] = useState('499');
  const [stopsText, setStopsText] = useState('Stop 1|City 1|0|0\nStop 2|City 2|120|499');
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get('/admin/routes').then((res) => setRoutes(res.data.routes || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const stops = stopsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [stop_name, city, offset, fareFromOrigin] = line.split('|').map((s) => s?.trim());
        return {
          stop_name: stop_name || `Stop ${idx + 1}`,
          city: city || origin,
          arrival_offset_minutes: Number(offset || idx * 30),
          fare_from_origin: Number(fareFromOrigin || 0),
          fare_to_destination: Number(baseFare),
        };
      });

    try {
      await api.post('/admin/routes', {
        name,
        origin_city: origin,
        destination_city: dest,
        distance_km: Number(distance),
        estimated_duration_minutes: Number(duration),
        base_fare: Number(baseFare),
        stops,
      });
      setName('');
      setOrigin('');
      setDest('');
      setMsg('Route created with stops.');
      load();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const toggleActive = async (id: number) => {
    await api.patch(`/admin/routes/${id}/toggle`);
    load();
  };

  const deleteRoute = async (id: number) => {
    if (!window.confirm('Delete or deactivate this route?')) return;
    await api.delete(`/admin/routes/${id}`);
    load();
  };

  return (
    <AdminShell title="Route & Stop Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-5 bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3 h-fit">
          <h2 className="font-display font-bold text-base text-[#101D35]">Add New Route</h2>
          {msg && <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Route Name (e.g. Siwan to Muzaffarpur Express)"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Origin City"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
            <input
              type="text"
              required
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder="Destination City"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              required
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              placeholder="Km"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
            <input
              type="number"
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="Mins"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
            <input
              type="number"
              required
              value={baseFare}
              onChange={(e) => setBaseFare(e.target.value)}
              placeholder="Fare ₹"
              className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Stops (one per line: Stop Name|City|OffsetMins|FareFromOrigin)
            </label>
            <textarea
              rows={4}
              value={stopsText}
              onChange={(e) => setStopsText(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-slate-200 bg-[#F8F7F3] text-xs font-mono"
            />
          </div>
          <button type="submit" className="w-full h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5">
            <Plus className="w-4 h-4" /> Create Route
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {routes.map((r) => (
            <div key={r.id} className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-[#101D35]">{r.name}</h3>
                  <p className="text-xs text-slate-500">
                    {r.origin_city} → {r.destination_city} • {r.distance_km} km • Base ₹{Math.round(Number(r.base_fare))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(r.id)}
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      r.is_active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {r.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button type="button" onClick={() => deleteRoute(r.id)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {r.stops.map((s) => (
                  <span key={s.id} className="px-2 py-0.5 rounded bg-[#F8F7F3] border border-[#E9EAE7]">
                    {s.stop_order}. {s.stop_name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminSchedulesPage() {
  const [schedules, setSchedules] = useState<Array<{
    id: number;
    departure_date: string;
    departure_time: string;
    fare_per_seat: number;
    seat_capacity: number;
    available_seats_count: number;
    booked_seats_count: number;
    booking_closed: boolean;
    status: string;
    route?: RouteItem;
    vehicle?: Vehicle;
    driver?: Driver | null;
  }>>([]);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);

  const [routeId, setRouteId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [depDate, setDepDate] = useState(new Date().toISOString().split('T')[0]);
  const [depTime, setDepTime] = useState('05:00');
  const [arrTime, setArrTime] = useState('09:00');
  const [fare, setFare] = useState('499');
  const [isRecurring, setIsRecurring] = useState(false);
  const [daysGen, setDaysGen] = useState('7');
  const [msg, setMsg] = useState('');

  const loadAll = () => {
    Promise.all([
      api.get('/admin/schedules'),
      api.get('/admin/routes'),
      api.get('/admin/vehicles'),
      api.get('/admin/drivers'),
    ]).then(([sRes, rRes, vRes, dRes]) => {
      setSchedules(sRes.data.data || []);
      setRoutes(rRes.data.routes || []);
      setVehicles(vRes.data.vehicles || []);
      setDrivers(dRes.data.drivers || []);
      if (!routeId && rRes.data.routes?.[0]) setRouteId(String(rRes.data.routes[0].id));
      if (!vehicleId && vRes.data.vehicles?.[0]) setVehicleId(String(vRes.data.vehicles[0].id));
    });
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/schedules', {
        route_id: Number(routeId),
        vehicle_id: Number(vehicleId),
        driver_id: driverId ? Number(driverId) : null,
        departure_date: depDate,
        departure_time: depTime,
        arrival_time: arrTime || null,
        fare_per_seat: Number(fare),
        is_recurring: isRecurring,
        days_to_generate: isRecurring ? Number(daysGen) : 1,
      });
      setMsg(res.data.message);
      loadAll();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const updateSchedule = async (id: number, payload: Record<string, unknown>) => {
    await api.put(`/admin/schedules/${id}`, payload);
    loadAll();
  };

  return (
    <AdminShell title="Schedule & Dispatch Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3 h-fit">
          <h2 className="font-display font-bold text-base text-[#101D35]">Create Journey Schedule</h2>
          {msg && <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}
          <select value={routeId} onChange={(e) => setRouteId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm">
            {routes.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.model} ({v.registration_number})</option>
            ))}
          </select>
          <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm">
            <option value="">Assign Driver Later</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>{d.full_name} ({d.phone})</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" required value={depDate} onChange={(e) => setDepDate(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
            <input type="number" required value={fare} onChange={(e) => setFare(e.target.value)} placeholder="Fare ₹" className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="time" required value={depTime} onChange={(e) => setDepTime(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
            <input type="time" value={arrTime} onChange={(e) => setArrTime(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={isRecurring} onChange={(e) => setIsRecurring(e.target.checked)} />
            <span>Generate recurring daily schedules</span>
          </label>
          {isRecurring && (
            <input
              type="number"
              min={2}
              max={30}
              value={daysGen}
              onChange={(e) => setDaysGen(e.target.value)}
              placeholder="Days to generate"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
          )}
          <button type="submit" className="w-full h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
            Publish Schedule
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Date &amp; Time</th>
                  <th className="p-3">Route &amp; Vehicle</th>
                  <th className="p-3">Driver</th>
                  <th className="p-3">Seats</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                    <td className="p-3">
                      <div className="font-bold text-[#101D35]">{s.departure_date}</div>
                      <div className="text-xs text-slate-500">{s.departure_time?.slice(0, 5)} • ₹{Math.round(Number(s.fare_per_seat))}</div>
                    </td>
                    <td className="p-3 text-xs">
                      <div className="font-semibold text-[#101D35]">{s.route?.name}</div>
                      <div className="text-slate-500">{s.vehicle?.registration_number}</div>
                    </td>
                    <td className="p-3">
                      <select
                        value={s.driver?.id || ''}
                        onChange={(e) => updateSchedule(s.id, { driver_id: e.target.value ? Number(e.target.value) : null })}
                        className="h-8 px-2 rounded border border-slate-200 bg-[#F8F7F3] text-xs"
                      >
                        <option value="">Unassigned</option>
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>{d.full_name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 text-xs">
                      <strong>{s.available_seats_count}</strong> avail / {s.booked_seats_count} booked
                    </td>
                    <td className="p-3"><StatusBadge status={s.status} /></td>
                    <td className="p-3 space-x-1">
                      <button
                        type="button"
                        onClick={() => updateSchedule(s.id, { booking_closed: !s.booking_closed })}
                        className="px-2 py-1 rounded bg-slate-100 text-xs font-semibold"
                      >
                        {s.booking_closed ? 'Reopen' : 'Close'}
                      </button>
                      {s.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateSchedule(s.id, { status: 'cancelled' })}
                          className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
