import React, { useEffect, useState } from 'react';
import { Download, FileText, Plus, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/PortalLayout';
import { StatusBadge } from '../../components/Layout';
import { API_BASE_URL, api, getErrorMessage } from '../../lib/api';
import type { Customer, Driver, RouteItem, Vehicle } from '../../types';
import { ADMIN_NAV_ITEMS } from './AdminNav';

export function AdminVehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reg, setReg] = useState('');
  const [model, setModel] = useState('');
  const [type, setType] = useState('AC SUV (6 Passenger Seats)');
  const [capacity, setCapacity] = useState('6');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/admin/vehicles').then((res) => setVehicles(res.data.vehicles || []));
  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/vehicles', {
        registration_number: reg,
        model,
        vehicle_type: type,
        seat_capacity: Number(capacity),
        has_ac: true,
      });
      setReg('');
      setModel('');
      setMsg('Vehicle & seat configuration added.');
      load();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const toggleStatus = async (v: Vehicle) => {
    const next = v.status === 'active' ? 'maintenance' : 'active';
    await api.put(`/admin/vehicles/${v.id}`, { status: next });
    load();
  };

  return (
    <AdminShell title="Vehicle Fleet Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 bg-white border border-[#E9EAE7] rounded-xl p-5 space-y-3 h-fit">
          <h2 className="font-display font-bold text-[#101D35]">Add Fleet Vehicle</h2>
          {msg && <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}
          <input type="text" required value={reg} onChange={(e) => setReg(e.target.value.toUpperCase())} placeholder="Reg No (e.g. BR28PA9988)" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm uppercase" />
          <input type="text" required value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model (e.g. Toyota Innova Crysta)" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <input type="text" required value={type} onChange={(e) => setType(e.target.value)} placeholder="Vehicle Type" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <input type="number" required min={4} max={15} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="Passenger Seat Capacity" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <button type="submit" className="w-full h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">Add Vehicle</button>
        </form>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {vehicles.map((v) => (
            <div key={v.id} className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
              <img src={v.photo_url || '/images/innova-crysta.jpg'} alt={v.model} className="w-full h-40 object-cover" />
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-[#101D35]">{v.registration_number}</span>
                  <StatusBadge status={v.status} />
                </div>
                <div className="text-sm font-semibold">{v.model}</div>
                <div className="text-xs text-slate-500">{v.vehicle_type} • {v.seat_capacity} bookable seats</div>
                <button
                  type="button"
                  onClick={() => toggleStatus(v)}
                  className="mt-2 px-3 py-1.5 rounded bg-[#F8F7F3] border border-[#E9EAE7] text-xs font-semibold text-[#101D35]"
                >
                  Toggle Active / Maintenance
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminDriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dl, setDl] = useState('');
  const [vehId, setVehId] = useState('');
  const [password, setPassword] = useState('Password@123');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/admin/drivers'), api.get('/admin/vehicles')]).then(([d, v]) => {
      setDrivers(d.data.drivers || []);
      setVehicles(v.data.vehicles || []);
    });
  };
  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/drivers', {
        full_name: name,
        phone,
        license_number: dl,
        assigned_vehicle_id: vehId ? Number(vehId) : null,
        password,
      });
      setName('');
      setPhone('');
      setDl('');
      setMsg('Driver account created.');
      load();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  return (
    <AdminShell title="Driver Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 bg-white border border-[#E9EAE7] rounded-xl p-5 space-y-3 h-fit">
          <h2 className="font-display font-bold text-[#101D35]">Add Driver Partner</h2>
          {msg && <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Driver Full Name" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <input type="tel" required pattern="[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Mobile" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <input type="text" required value={dl} onChange={(e) => setDl(e.target.value)} placeholder="Driving Licence No." className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm uppercase" />
          <select value={vehId} onChange={(e) => setVehId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm">
            <option value="">No Default Vehicle</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.model} ({v.registration_number})</option>
            ))}
          </select>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Login Password" className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
          <button type="submit" className="w-full h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">Add Driver</button>
        </form>

        <div className="lg:col-span-8 bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Driver</th>
                <th className="p-3">Licence</th>
                <th className="p-3">Vehicle</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => (
                <tr key={d.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                  <td className="p-3">
                    <div className="font-semibold text-[#101D35]">{d.full_name}</div>
                    <div className="text-xs text-slate-500">{d.phone} • ★ {d.rating}</div>
                  </td>
                  <td className="p-3 text-xs font-mono">{d.license_number}</td>
                  <td className="p-3 text-xs">{d.assigned_vehicle?.registration_number || 'Flexible'}</td>
                  <td className="p-3"><StatusBadge status={d.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Array<Customer & { bookings_count?: number }>>([]);
  const [search, setSearch] = useState('');

  const load = () => {
    api.get('/admin/customers', { params: { search: search || undefined } }).then((res) => setCustomers(res.data.data || []));
  };
  useEffect(() => {
    load();
  }, []);

  const toggleBlock = async (id: number) => {
    await api.patch(`/admin/customers/${id}/toggle-block`);
    load();
  };

  return (
    <AdminShell title="Customer Management" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-4">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-4 flex gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer by name or mobile..."
            className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          />
          <button type="button" onClick={load} className="px-4 h-10 rounded-lg bg-[#101D35] text-white text-sm font-semibold">
            Search
          </button>
        </div>

        <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Email</th>
                <th className="p-3">Bookings</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                  <td className="p-3">
                    <div className="font-semibold text-[#101D35]">{c.full_name}</div>
                    <div className="text-xs text-slate-500">{c.phone}</div>
                  </td>
                  <td className="p-3 text-xs">{c.email || '-'}</td>
                  <td className="p-3 font-bold">{c.bookings_count || 0}</td>
                  <td className="p-3"><StatusBadge status={c.is_blocked ? 'blocked' : 'active'} /></td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleBlock(c.id)}
                      className={`px-3 py-1 rounded text-xs font-semibold ${
                        c.is_blocked ? 'bg-emerald-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {c.is_blocked ? 'Unblock' : 'Block'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Array<{ id: number; gateway: string; razorpay_payment_id?: string; amount: number; status: string; paid_at?: string; booking?: { pnr: string; contact_name: string } }>>([]);

  useEffect(() => {
    api.get('/admin/payments').then((res) => setPayments(res.data.data || []));
  }, []);

  return (
    <AdminShell title="Payments Ledger" navItems={ADMIN_NAV_ITEMS}>
      <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">PNR</th>
              <th className="p-3">Passenger</th>
              <th className="p-3">Gateway</th>
              <th className="p-3">Reference</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                <td className="p-3 font-bold text-[#101D35]">{p.booking?.pnr}</td>
                <td className="p-3">{p.booking?.contact_name}</td>
                <td className="p-3 uppercase text-xs font-semibold">{p.gateway}</td>
                <td className="p-3 text-xs font-mono">{p.razorpay_payment_id || '-'}</td>
                <td className="p-3 font-bold">₹{Math.round(Number(p.amount))}</td>
                <td className="p-3"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

export function AdminRefundsPage() {
  const [refunds, setRefunds] = useState<Array<{ id: number; amount: number; status: string; gateway_refund_id?: string; booking?: { pnr: string; contact_name: string; payment_method: string } }>>([]);
  const [msg, setMsg] = useState('');

  const load = () => api.get('/admin/refunds').then((res) => setRefunds(res.data.data || []));
  useEffect(() => {
    load();
  }, []);

  const handleManualVerify = async (refundId: number) => {
    const ref = window.prompt('Enter bank/UPI refund transaction reference ID to verify:');
    if (!ref) return;
    try {
      await api.post(`/admin/refunds/${refundId}/process`, { action: 'mark_manual_processed', reference_id: ref });
      setMsg('Refund verified and marked processed.');
      load();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  const handleGatewayRefund = async (refundId: number) => {
    try {
      await api.post(`/admin/refunds/${refundId}/process`, { action: 'gateway_refund' });
      setMsg('Razorpay refund initiated.');
      load();
    } catch (err) {
      setMsg(getErrorMessage(err));
    }
  };

  return (
    <AdminShell title="Cancellations & Refunds" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-4">
        {msg && <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">{msg}</div>}
        <div className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8F7F3] border-b border-[#E9EAE7] text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">PNR</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Refund Amount</th>
                <th className="p-3">Ref ID</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {refunds.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500">No refunds in queue.</td></tr>
              ) : (
                refunds.map((r) => (
                  <tr key={r.id} className="border-b border-[#E9EAE7]/60 last:border-0">
                    <td className="p-3 font-bold text-[#101D35]">{r.booking?.pnr}</td>
                    <td className="p-3">{r.booking?.contact_name}</td>
                    <td className="p-3 font-bold text-[#E66A35]">₹{Math.round(Number(r.amount))}</td>
                    <td className="p-3 text-xs font-mono">{r.gateway_refund_id || '-'}</td>
                    <td className="p-3"><StatusBadge status={r.status} /></td>
                    <td className="p-3 space-x-1.5">
                      {r.status !== 'processed' && (
                        <>
                          {r.booking?.payment_method === 'razorpay' && (
                            <button type="button" onClick={() => handleGatewayRefund(r.id)} className="px-2.5 py-1 rounded bg-[#101D35] text-white text-xs font-semibold">
                              Razorpay Refund
                            </button>
                          )}
                          <button type="button" onClick={() => handleManualVerify(r.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold">
                            Verify Manual Ref
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminReportsPage() {
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]);
  const [to, setTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [report, setReport] = useState<{
    summary: Record<string, number>;
    route_wise: Array<{ route_name: string; bookings: number; seats_sold: number; revenue: number }>;
    vehicle_wise: Array<{ registration_number: string; model: string; trips_count: number; seats_sold: number; occupancy_percent: number }>;
    driver_wise: Array<{ driver_name: string; phone: string; total_trips: number; completed_trips: number }>;
  } | null>(null);

  const load = () => {
    api.get('/admin/reports', { params: { from, to } }).then((res) => setReport(res.data));
  };
  useEffect(() => {
    load();
  }, []);

  const token = localStorage.getItem('cabflow_token') || '';
  const downloadWithAuth = async (format: 'csv' | 'pdf') => {
    const res = await fetch(`${API_BASE_URL}/admin/reports/export-${format}?from=${from}&to=${to}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabflow-report-${from}-to-${to}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell title="Reports & Financial Analytics" navItems={ADMIN_NAV_ITEMS}>
      <div className="space-y-6">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm" />
            <button type="button" onClick={load} className="px-4 h-10 rounded-lg bg-[#101D35] text-white text-sm font-semibold">Apply</button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => downloadWithAuth('csv')} className="px-4 h-10 rounded-lg border border-slate-300 bg-white text-xs font-semibold inline-flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button type="button" onClick={() => downloadWithAuth('pdf')} className="px-4 h-10 rounded-lg bg-[#E66A35] text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </div>

        {report && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                ['Total Bookings', report.summary.total_bookings],
                ['Online (Razorpay)', `₹${Math.round(report.summary.online_revenue)}`],
                ['Cash Collected', `₹${Math.round(report.summary.cash_collected)}`],
                ['Cash Pending', `₹${Math.round(report.summary.cash_pending)}`],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-white border border-[#E9EAE7] rounded-xl p-4">
                  <span className="text-xs text-slate-500 block">{label}</span>
                  <span className="font-display text-2xl font-extrabold text-[#101D35]">{val}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E9EAE7] rounded-xl p-5">
                <h2 className="font-display font-bold text-[#101D35] mb-3">Route-Wise Revenue</h2>
                <div className="space-y-2 text-sm">
                  {report.route_wise.map((r) => (
                    <div key={r.route_name} className="flex justify-between p-2.5 rounded bg-[#F8F7F3]">
                      <span>{r.route_name} ({r.seats_sold} seats)</span>
                      <strong>₹{Math.round(r.revenue)}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E9EAE7] rounded-xl p-5">
                <h2 className="font-display font-bold text-[#101D35] mb-3">Vehicle Occupancy &amp; Driver Trips</h2>
                <div className="space-y-2 text-sm">
                  {report.vehicle_wise.map((v) => (
                    <div key={v.registration_number} className="flex justify-between p-2.5 rounded bg-[#F8F7F3]">
                      <span>{v.registration_number} ({v.trips_count} trips)</span>
                      <strong>{v.occupancy_percent}% occupancy</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, { value: string | boolean | number; description?: string }>>({});
  const [integrations, setIntegrations] = useState<Record<string, boolean>>({});
  const [rules, setRules] = useState<Array<{ id: number; name: string; rule_type: string; promo_code?: string; discount_flat?: number; discount_percent?: number; route?: RouteItem }>>([]);
  const [promoName, setPromoName] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoFlat, setPromoFlat] = useState('50');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/admin/settings'), api.get('/admin/pricing-rules')]).then(([sRes, pRes]) => {
      setSettings(sRes.data.settings || {});
      setIntegrations(sRes.data.integrations || {});
      setRules(pRes.data.rules || []);
    });
  };
  useEffect(() => {
    load();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {};
    Object.entries(settings).forEach(([k, v]) => {
      payload[k] = v.value;
    });
    await api.put('/admin/settings', { settings: payload });
    setMsg('Business settings saved.');
  };

  const addPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/pricing-rules', {
      name: promoName,
      rule_type: 'promo',
      promo_code: promoCode,
      discount_flat: Number(promoFlat),
      is_active: true,
    });
    setPromoName('');
    setPromoCode('');
    load();
  };

  const deleteRule = async (id: number) => {
    await api.delete(`/admin/pricing-rules/${id}`);
    load();
  };

  return (
    <AdminShell title="Pricing Rules & System Settings" navItems={ADMIN_NAV_ITEMS}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={saveSettings} className="lg:col-span-7 bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#101D35]">Platform Configuration</h2>
          {msg && <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}
          {Object.entries(settings).map(([key, obj]) => (
            <div key={key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E9EAE7]/70">
              <div>
                <div className="text-xs font-bold uppercase text-[#101D35]">{key.replace(/_/g, ' ')}</div>
                <div className="text-xs text-slate-500">{obj.description}</div>
              </div>
              {typeof obj.value === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={obj.value}
                  onChange={(e) => setSettings((prev) => ({ ...prev, [key]: { ...obj, value: e.target.checked } }))}
                  className="w-5 h-5"
                />
              ) : (
                <input
                  type="text"
                  value={String(obj.value ?? '')}
                  onChange={(e) => setSettings((prev) => ({ ...prev, [key]: { ...obj, value: e.target.value } }))}
                  className="h-9 px-3 rounded border border-slate-200 bg-[#F8F7F3] text-sm sm:w-60"
                />
              )}
            </div>
          ))}
          <button type="submit" className="px-5 h-10 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
            Save Configuration
          </button>
        </form>

        <div className="lg:col-span-5 space-y-6">
          {/* Integrations Health */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-[#101D35]">External Integration Status</h2>
            {Object.entries(integrations).map(([k, ok]) => (
              <div key={k} className="flex items-center justify-between text-xs py-1.5 border-b border-[#E9EAE7]/60 last:border-0">
                <span className="font-semibold uppercase text-slate-700">{k.replace(/_/g, ' ')}</span>
                <span className={`px-2 py-0.5 rounded font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                  {ok ? 'Configured' : 'Requires .env Keys'}
                </span>
              </div>
            ))}
          </div>

          {/* Promo / Pricing Rules */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-[#101D35]">Promo Codes &amp; Pricing Rules</h2>
            <form onSubmit={addPromo} className="space-y-2">
              <input type="text" required value={promoName} onChange={(e) => setPromoName(e.target.value)} placeholder="Offer Name" className="w-full h-9 px-3 rounded border border-slate-200 bg-[#F8F7F3] text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="CODE" className="h-9 px-3 rounded border border-slate-200 bg-[#F8F7F3] text-sm uppercase" />
                <input type="number" required value={promoFlat} onChange={(e) => setPromoFlat(e.target.value)} placeholder="Flat ₹ Off" className="h-9 px-3 rounded border border-slate-200 bg-[#F8F7F3] text-sm" />
              </div>
              <button type="submit" className="w-full h-9 rounded bg-[#101D35] text-white text-xs font-semibold inline-flex items-center justify-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Add Promo Code
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-2.5 rounded bg-[#F8F7F3] text-xs">
                  <div>
                    <strong className="text-[#101D35]">{r.promo_code || r.rule_type}</strong> — {r.name}
                  </div>
                  <button type="button" onClick={() => deleteRule(r.id)} className="text-rose-600 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
