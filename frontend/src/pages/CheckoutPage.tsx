import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Tag,
  Wallet,
} from 'lucide-react';
import { CustomerLayout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../lib/api';
import type { BookingPassenger, SavedPassenger, TripItem } from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface CheckoutDraft {
  schedule_id: number;
  pickup_stop_id: number;
  drop_stop_id: number;
  seat_codes: string[];
  lock_token: string;
  locked_until: string;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [draft] = useState<CheckoutDraft | null>(() => {
    const raw = sessionStorage.getItem('cabflow_checkout_draft');
    return raw ? JSON.parse(raw) : null;
  });

  const [trip, setTrip] = useState<TripItem | null>(null);
  const [savedPassengers, setSavedPassengers] = useState<SavedPassenger[]>([]);
  const [contactName, setContactName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [instructions, setInstructions] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cash'>('cash');

  const [passengers, setPassengers] = useState<BookingPassenger[]>(() =>
    (draft?.seat_codes || []).map((code, idx) => ({
      seat_code: code,
      full_name: idx === 0 && user?.name ? user.name : '',
      age: undefined,
      gender: 'male',
      phone: idx === 0 && user?.phone ? user.phone : '',
    }))
  );

  const [quote, setQuote] = useState<{
    fare_per_seat: number;
    seat_extra_fare: number;
    subtotal: number;
    discount_amount: number;
    promo_code: string | null;
    tax_amount: number;
    total_amount: number;
  } | null>(null);

  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!draft) return;
    api.get(`/trips/${draft.schedule_id}`).then((res) => {
      const t: TripItem = res.data.trip;
      setTrip(t);
      if (t.allow_cash_payment === false) {
        setPaymentMethod('razorpay');
      }
    });

    if (user) {
      api
        .get('/customer/saved-passengers')
        .then((res) => setSavedPassengers(res.data.passengers || []))
        .catch(() => {});
    }
  }, [draft, user]);

  useEffect(() => {
    if (!draft) return;
    const calcCountdown = () => {
      const diff = Math.max(0, Math.floor((new Date(draft.locked_until).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    calcCountdown();
    const t = setInterval(calcCountdown, 1000);
    return () => clearInterval(t);
  }, [draft]);

  const fetchQuote = async (code?: string) => {
    if (!draft) return;
    try {
      const res = await api.post('/pricing/quote', {
        schedule_id: draft.schedule_id,
        pickup_stop_id: draft.pickup_stop_id,
        drop_stop_id: draft.drop_stop_id,
        seat_codes: draft.seat_codes,
        promo_code: code || undefined,
      });
      setQuote(res.data);
      if (code && !res.data.promo_code) {
        setError('Promo code is invalid or minimum seat condition not met.');
      } else if (res.data.promo_code) {
        setAppliedPromo(res.data.promo_code);
        setError('');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    if (draft) fetchQuote(appliedPromo);
  }, [draft, appliedPromo]);

  if (!draft) {
    return (
      <CustomerLayout>
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <h1 className="font-display text-2xl font-bold text-[#101D35]">No Seats Selected</h1>
          <p className="text-sm text-slate-600 mt-2">Choose a trip and lock your seats before proceeding to checkout.</p>
          <Link
            to="/search"
            className="mt-5 inline-flex px-5 py-2.5 rounded-lg bg-[#E66A35] text-white font-semibold text-sm"
          >
            Search Available Rides
          </Link>
        </div>
      </CustomerLayout>
    );
  }

  const updatePassenger = (idx: number, field: keyof BookingPassenger, value: string | number | undefined) => {
    setPassengers((prev) => prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)));
  };

  const applySavedPassenger = (idx: number, sp: SavedPassenger) => {
    setPassengers((prev) =>
      prev.map((p, i) =>
        i === idx
          ? { ...p, full_name: sp.name, age: sp.age || undefined, gender: sp.gender || 'male', phone: sp.phone || '' }
          : p
      )
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const bookingRes = await api.post('/bookings', {
        schedule_id: draft.schedule_id,
        pickup_stop_id: draft.pickup_stop_id,
        drop_stop_id: draft.drop_stop_id,
        seat_codes: draft.seat_codes,
        lock_token: draft.lock_token,
        contact_name: contactName,
        contact_phone: contactPhone,
        contact_email: contactEmail || null,
        special_instructions: instructions || null,
        promo_code: appliedPromo || null,
        payment_method: paymentMethod,
        passengers,
      });

      const booking = bookingRes.data.booking;

      if (paymentMethod === 'cash') {
        sessionStorage.removeItem('cabflow_checkout_draft');
        sessionStorage.removeItem(`cabflow_lock_${draft.schedule_id}`);
        navigate(`/booking-confirmation/${booking.pnr}?token=${booking.qr_token}`);
        return;
      }

      // Razorpay online flow: create order on backend first
      const orderRes = await api.post(`/bookings/${booking.id}/razorpay/order`);
      const orderData = orderRes.data;

      if (!window.Razorpay) {
        setError('Razorpay checkout script could not load. Please check internet connectivity.');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Sunny Taxi Services',
        description: `PNR ${booking.pnr} • Seats ${draft.seat_codes.join(', ')}`,
        order_id: orderData.order_id,
        prefill: {
          name: contactName,
          contact: contactPhone,
          email: contactEmail || undefined,
        },
        theme: { color: '#101D35' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.post(`/bookings/${booking.id}/razorpay/verify`, response);
            sessionStorage.removeItem('cabflow_checkout_draft');
            sessionStorage.removeItem(`cabflow_lock_${draft.schedule_id}`);
            navigate(`/booking-confirmation/${booking.pnr}?token=${booking.qr_token}`);
          } catch (verifyErr) {
            setError(getErrorMessage(verifyErr, 'Payment verification failed.'));
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setError('Payment was cancelled before completion. You can retry or track your pending PNR.');
          },
        },
      });
      rzp.open();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to process checkout.'));
      setSubmitting(false);
    }
  };

  const pickupStop = trip?.route.stops.find((s) => s.id === draft.pickup_stop_id);
  const dropStop = trip?.route.stops.find((s) => s.id === draft.drop_stop_id);
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <CustomerLayout hideBottomNav>
      <div className="bg-[#101D35] text-white py-5 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold">Passenger &amp; Payment Checkout</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              {pickupStop?.stop_name} → {dropStop?.stop_name} • Seats: {draft.seat_codes.join(', ')}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E66A35]" />
            <span>Seat Hold: {mins}:{secs}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleCheckout} className="max-w-5xl mx-auto px-4 py-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Forms */}
        <div className="lg:col-span-7 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Contact */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg text-[#101D35]">Primary Contact Details</h2>
            <p className="text-xs text-slate-500">Ticket PDF &amp; boarding SMS/WhatsApp will be sent to this contact.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Ankit Sharma"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number (10 digits) *</label>
                <input
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Special Instructions (Optional)</label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Luggage / exact pickup landmark"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
            </div>
          </div>

          {/* Per-Seat Passenger Details */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg text-[#101D35]">Passenger Details</h2>

            {passengers.map((p, idx) => (
              <div key={p.seat_code} className="p-4 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[#101D35] text-white">
                    Seat {p.seat_code}
                  </span>

                  {savedPassengers.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-500">Quick fill:</span>
                      {savedPassengers.map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => applySavedPassenger(idx, sp)}
                          className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-300 hover:border-[#101D35] text-[#101D35] font-medium"
                        >
                          {sp.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Passenger Name *</label>
                    <input
                      type="text"
                      required
                      value={p.full_name}
                      onChange={(e) => updatePassenger(idx, 'full_name', e.target.value)}
                      placeholder="Full Name"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Age</label>
                    <input
                      type="number"
                      min={1}
                      max={110}
                      value={p.age || ''}
                      onChange={(e) => updatePassenger(idx, 'age', e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="Age"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Gender</label>
                    <select
                      value={p.gender || 'male'}
                      onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="font-display font-bold text-lg text-[#101D35]">Payment Method</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {trip?.allow_cash_payment !== false && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === 'cash'
                      ? 'border-[#101D35] bg-[#F8F7F3]'
                      : 'border-[#E9EAE7] bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Wallet className="w-5 h-5 text-[#101D35]" />
                    {paymentMethod === 'cash' && <CheckCircle2 className="w-4 h-4 text-[#E66A35]" />}
                  </div>
                  <div className="font-semibold text-sm text-[#101D35] mt-2">Pay Cash to Driver</div>
                  <div className="text-xs text-slate-500 mt-0.5">Instant seat confirmation; pay on boarding</div>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPaymentMethod('razorpay')}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  paymentMethod === 'razorpay'
                    ? 'border-[#101D35] bg-[#F8F7F3]'
                    : 'border-[#E9EAE7] bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <CreditCard className="w-5 h-5 text-[#101D35]" />
                  {paymentMethod === 'razorpay' && <CheckCircle2 className="w-4 h-4 text-[#E66A35]" />}
                </div>
                <div className="font-semibold text-sm text-[#101D35] mt-2">Pay Online (Razorpay)</div>
                <div className="text-xs text-slate-500 mt-0.5">UPI, Cards, NetBanking • Verified checkout</div>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Booking Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 sm:p-6 shadow-sm sticky top-20 space-y-5">
            <h2 className="font-display font-bold text-lg text-[#101D35]">Booking Summary</h2>

            <div className="text-sm space-y-2 pb-4 border-b border-[#E9EAE7]">
              <div className="flex justify-between">
                <span className="text-slate-500">Journey Date</span>
                <span className="font-semibold text-[#101D35]">{trip?.departure_date} • {trip?.departure_time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pickup</span>
                <span className="font-semibold text-[#101D35]">{pickupStop?.stop_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Drop</span>
                <span className="font-semibold text-[#101D35]">{dropStop?.stop_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Selected Seats</span>
                <span className="font-semibold text-[#E66A35]">{draft.seat_codes.join(', ')}</span>
              </div>
            </div>

            {/* Promo Code */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">Promo Code</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Try BIHAR50 or FAMILY10"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fetchQuote(promoCode)}
                  className="px-4 h-10 rounded-lg bg-[#101D35] text-white text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
              {appliedPromo && (
                <p className="text-xs text-emerald-700 font-medium mt-1">Promo {appliedPromo} applied!</p>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 text-sm pt-2 border-t border-[#E9EAE7]">
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Fare ({draft.seat_codes.length} × ₹{quote ? Math.round(quote.fare_per_seat) : '...'})
                </span>
                <span className="font-semibold">₹{quote ? Math.round(quote.subtotal - quote.seat_extra_fare) : 0}</span>
              </div>
              {quote && quote.seat_extra_fare > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Front Window Upgrade</span>
                  <span className="font-semibold">₹{Math.round(quote.seat_extra_fare)}</span>
                </div>
              )}
              {quote && quote.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo Discount</span>
                  <span>- ₹{Math.round(quote.discount_amount)}</span>
                </div>
              )}
              {quote && quote.tax_amount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Taxes &amp; Fees</span>
                  <span>₹{Math.round(quote.tax_amount)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-3 border-t border-[#E9EAE7]">
                <span className="font-display font-bold text-base text-[#101D35]">Total Payable</span>
                <span className="font-display text-2xl font-extrabold text-[#E66A35]">
                  ₹{quote ? Math.round(quote.total_amount) : 0}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || secondsLeft === 0}
              className="w-full h-12 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Confirming Booking...'
                  : paymentMethod === 'razorpay'
                  ? `Pay ₹${quote ? Math.round(quote.total_amount) : ''} with Razorpay`
                  : `Confirm Booking (Pay Cash ₹${quote ? Math.round(quote.total_amount) : ''})`}
              </span>
            </button>
          </div>
        </div>
      </form>
    </CustomerLayout>
  );
}
