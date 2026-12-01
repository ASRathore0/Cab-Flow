import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Download, Search, XCircle } from 'lucide-react';
import { CustomerLayout, StatusBadge } from '../components/Layout';
import { API_BASE_URL, api, getErrorMessage } from '../lib/api';
import type { Booking } from '../types';

export function TrackBookingPage() {
  const [pnr, setPnr] = useState('');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState('');

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setCancelMessage('');
    try {
      const res = await api.post('/bookings/lookup', { pnr: pnr.trim(), phone: phone.trim() });
      setBooking(res.data.booking);
    } catch (err) {
      setBooking(null);
      setError(getErrorMessage(err, 'No booking matched this PNR and mobile number.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setCancelling(true);
    setError('');
    try {
      const res = await api.post(`/bookings/${booking.id}/cancel`, {
        reason: cancelReason || 'Cancelled by passenger',
        phone: booking.contact_phone,
      });
      setCancelMessage(res.data.message);
      setBooking((prev) => (prev ? { ...prev, ...res.data.booking } : prev));
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="bg-[#101D35] text-white py-10 px-4">
        <div className="max-w-3xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Guest &amp; Registered Lookup</span>
          <h1 className="font-display text-3xl font-bold mt-1">Track or Manage Booking</h1>
          <p className="text-sm text-slate-300 mt-1">
            Enter your Booking PNR and mobile number to download your ticket, check trip status, or request cancellation.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <form onSubmit={handleLookup} className="bg-white border border-[#E9EAE7] rounded-xl p-5 sm:p-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1.5">PNR Number</label>
              <input
                type="text"
                required
                value={pnr}
                onChange={(e) => setPnr(e.target.value.toUpperCase())}
                placeholder="e.g. CF261201204"
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold uppercase"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1.5">Verified Mobile Number</label>
              <input
                type="tel"
                required
                pattern="[6-9][0-9]{9}"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 px-4 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>{loading ? 'Checking...' : 'Find Ticket'}</span>
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {cancelMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{cancelMessage}</span>
          </div>
        )}

        {booking && (
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E9EAE7]">
              <div>
                <span className="text-xs text-slate-500">Booking PNR</span>
                <h2 className="font-display text-2xl font-extrabold text-[#101D35]">{booking.pnr}</h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={booking.booking_status} />
                <StatusBadge status={booking.payment_status} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Route</span>
                <span className="font-semibold text-[#101D35]">
                  {booking.pickup_name} → {booking.drop_name}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Schedule</span>
                <span className="font-semibold text-[#101D35]">
                  {booking.schedule?.departure_date} • {booking.schedule?.departure_time?.slice(0, 5)}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Seats</span>
                <span className="font-bold text-[#E66A35]">{booking.seats?.map((s) => s.seat_code).join(', ')}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Vehicle</span>
                <span className="font-medium">
                  {booking.schedule?.vehicle?.model} ({booking.schedule?.vehicle?.registration_number})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Driver</span>
                <span className="font-medium">
                  {booking.schedule?.driver?.full_name || 'Assigned soon'} {booking.schedule?.driver?.phone ? `(${booking.schedule.driver.phone})` : ''}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Total Fare</span>
                <span className="font-bold text-[#101D35]">₹{Math.round(Number(booking.total_amount))}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={`/booking-confirmation/${booking.pnr}?phone=${encodeURIComponent(booking.contact_phone)}`}
                className="px-4 py-2.5 rounded-lg bg-[#101D35] text-white text-sm font-semibold"
              >
                View Full Ticket &amp; QR
              </Link>
              <a
                href={`${API_BASE_URL}/bookings/${booking.pnr}/ticket-pdf?phone=${encodeURIComponent(booking.contact_phone)}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-lg bg-[#E66A35] text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download PDF
              </a>
            </div>

            {/* Cancellation Form */}
            {!['cancelled', 'completed'].includes(booking.booking_status) && (
              <form onSubmit={handleCancel} className="pt-5 border-t border-[#E9EAE7] space-y-3">
                <h3 className="font-semibold text-sm text-[#101D35] flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 text-rose-600" /> Request Cancellation
                </h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation (e.g. Change of plan)"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={cancelling}
                    className="px-4 h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
                  >
                    {cancelling ? 'Processing...' : 'Cancel Booking'}
                  </button>
                </div>
              </form>
            )}

            {booking.cancellation && (
              <div className="p-4 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7] text-xs space-y-1">
                <div className="font-bold text-[#101D35]">Cancellation &amp; Refund Details</div>
                <div>Reason: {booking.cancellation.reason}</div>
                <div>Cancellation Fee: ₹{booking.cancellation.cancellation_fee}</div>
                <div>Refund Amount: ₹{booking.cancellation.refund_amount}</div>
                {booking.cancellation.refund && (
                  <div>
                    Refund Status: <StatusBadge status={booking.cancellation.refund.status} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
