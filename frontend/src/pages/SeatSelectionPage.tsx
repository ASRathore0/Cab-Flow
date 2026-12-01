import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Droplets,
  Lock,
  Snowflake,
  Star,
} from 'lucide-react';
import { CustomerLayout, GoogleMapLink } from '../components/Layout';
import { api, getErrorMessage } from '../lib/api';
import type { TripItem, VehicleSeat } from '../types';

export function SeatSelectionPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<TripItem | null>(null);
  const [seats, setSeats] = useState<VehicleSeat[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [pickupStopId, setPickupStopId] = useState<number>(0);
  const [dropStopId, setDropStopId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState('');
  const [quote, setQuote] = useState<{
    fare_per_seat: number;
    seat_extra_fare: number;
    subtotal: number;
    total_amount: number;
  } | null>(null);

  const loadTrip = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/trips/${id}`);
      const t: TripItem = res.data.trip;
      setTrip(t);
      setSeats(t.seats || []);

      const stops = t.route.stops || [];
      const qPickup = searchParams.get('pickup');
      const qDrop = searchParams.get('drop');

      const matchedPickup =
        (qPickup && stops.find((s) => s.stop_name.toLowerCase().includes(qPickup.toLowerCase()))) || stops[0];
      const matchedDrop =
        (qDrop && stops.find((s) => s.stop_name.toLowerCase().includes(qDrop.toLowerCase()))) ||
        stops[stops.length - 1];

      if (matchedPickup) setPickupStopId(matchedPickup.id);
      if (matchedDrop) setDropStopId(matchedDrop.id);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load trip details.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrip();
  }, [id]);

  // Poll seat status every 15s to keep availability real-time
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!id) return;
      try {
        const res = await api.get(`/trips/${id}/seats`);
        setSeats(res.data.seats || []);
      } catch {
        // ignore background poll failure
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [id]);

  // Fetch authoritative backend fare quote whenever selection or stops change
  useEffect(() => {
    if (!trip || selectedCodes.length === 0 || !pickupStopId || !dropStopId) {
      setQuote(null);
      return;
    }
    const fetchQuote = async () => {
      try {
        const res = await api.post('/pricing/quote', {
          schedule_id: trip.id,
          pickup_stop_id: pickupStopId,
          drop_stop_id: dropStopId,
          seat_codes: selectedCodes,
        });
        setQuote(res.data);
      } catch {
        setQuote(null);
      }
    };
    fetchQuote();
  }, [trip, selectedCodes, pickupStopId, dropStopId]);

  const rows = useMemo(() => {
    const grouped: Record<number, VehicleSeat[]> = {};
    seats.forEach((s) => {
      if (!grouped[s.row_index]) grouped[s.row_index] = [];
      grouped[s.row_index].push(s);
    });
    return Object.keys(grouped)
      .map(Number)
      .sort((a, b) => a - b)
      .map((r) => grouped[r].sort((a, b) => a.col_index - b.col_index));
  }, [seats]);

  const toggleSeat = (seat: VehicleSeat) => {
    if (!seat.is_bookable || seat.status === 'booked' || seat.status === 'locked' || seat.status === 'blocked') {
      return;
    }
    setError('');
    setSelectedCodes((prev) =>
      prev.includes(seat.seat_code) ? prev.filter((c) => c !== seat.seat_code) : [...prev, seat.seat_code]
    );
  };

  const handleProceed = async () => {
    if (!trip || selectedCodes.length === 0) {
      setError('Please select at least one available seat.');
      return;
    }
    const pickupStop = trip.route.stops.find((s) => s.id === pickupStopId);
    const dropStop = trip.route.stops.find((s) => s.id === dropStopId);
    if (!pickupStop || !dropStop || pickupStop.stop_order >= dropStop.stop_order) {
      setError('Drop stop must come after the selected pickup stop.');
      return;
    }

    setLocking(true);
    setError('');
    try {
      const existingToken = sessionStorage.getItem(`cabflow_lock_${trip.id}`) || undefined;
      const res = await api.post(`/trips/${trip.id}/seats/lock`, {
        seat_codes: selectedCodes,
        lock_token: existingToken,
      });

      sessionStorage.setItem(`cabflow_lock_${trip.id}`, res.data.lock_token);
      sessionStorage.setItem(
        'cabflow_checkout_draft',
        JSON.stringify({
          schedule_id: trip.id,
          pickup_stop_id: pickupStopId,
          drop_stop_id: dropStopId,
          seat_codes: selectedCodes,
          lock_token: res.data.lock_token,
          locked_until: res.data.locked_until,
        })
      );

      navigate('/checkout');
    } catch (err) {
      setError(getErrorMessage(err, 'Selected seats could not be locked. Refreshing seat map...'));
      loadTrip();
    } finally {
      setLocking(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout hideBottomNav>
        <div className="max-w-5xl mx-auto px-4 py-10 space-y-4">
          <div className="h-32 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
          <div className="h-80 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
        </div>
      </CustomerLayout>
    );
  }

  if (!trip) {
    return (
      <CustomerLayout>
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <p className="font-display text-xl font-bold text-[#101D35]">Trip Not Found</p>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="mt-4 px-5 py-2.5 rounded-lg bg-[#E66A35] text-white font-semibold text-sm"
          >
            Back to Search
          </button>
        </div>
      </CustomerLayout>
    );
  }

  const pickupStop = trip.route.stops.find((s) => s.id === pickupStopId);
  const dropStop = trip.route.stops.find((s) => s.id === dropStopId);

  return (
    <CustomerLayout hideBottomNav>
      <div className="bg-[#101D35] text-white py-5 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to results
            </button>
            <h1 className="font-display text-xl sm:text-2xl font-bold">{trip.route.name}</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#E66A35]" /> {trip.departure_date} at {trip.departure_time}
              </span>
              <span>• {trip.vehicle.model}</span>
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-300 block">Starting Fare</span>
            <span className="font-display text-2xl font-extrabold text-[#E66A35]">₹{Math.round(trip.fare_per_seat)}</span>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 pb-32 md:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Seat Map */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg text-[#101D35]">Choose Your Seat(s)</h2>
              <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-[#E66A35]" /> {trip.hold_minutes || 5} min hold
              </span>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-6 p-3 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7]">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded border border-slate-300 bg-white inline-block" />
                <span>Available</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-[#E66A35] inline-block" />
                <span>Selected</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-amber-200 border border-amber-400 inline-block" />
                <span>Reserved</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-slate-300 inline-block" />
                <span>Booked</span>
              </div>
            </div>

            {/* Cabin Frame */}
            <div className="max-w-xs mx-auto bg-[#F8F7F3] border-2 border-[#101D35]/20 rounded-2xl p-4 sm:p-5">
              <div className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 pb-2 border-b border-dashed border-slate-300">
                Front Windshield
              </div>

              <div className="space-y-4">
                {rows.map((rowSeats, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-3 gap-3 items-center">
                    {[1, 2, 3].map((col) => {
                      const seat = rowSeats.find((s) => s.col_index === col);
                      if (!seat) {
                        return <div key={`empty-${rIdx}-${col}`} className="h-16" />;
                      }

                      if (!seat.is_bookable || seat.seat_type === 'driver') {
                        return (
                          <div
                            key={seat.seat_code}
                            className="h-16 rounded-xl bg-[#101D35] text-white flex flex-col items-center justify-center text-[10px] font-semibold opacity-90"
                          >
                            <span>DRIVER</span>
                          </div>
                        );
                      }

                      const isSelected = selectedCodes.includes(seat.seat_code);
                      const isBooked = seat.status === 'booked' || seat.status === 'blocked';
                      const isLocked = seat.status === 'locked';

                      let btnStyle =
                        'bg-white border-2 border-slate-300 text-[#101D35] hover:border-[#101D35] cursor-pointer';
                      if (isSelected) {
                        btnStyle = 'bg-[#E66A35] border-2 border-[#E66A35] text-white shadow-sm cursor-pointer';
                      } else if (isBooked) {
                        btnStyle = 'bg-slate-200 border-2 border-slate-300 text-slate-400 cursor-not-allowed';
                      } else if (isLocked) {
                        btnStyle = 'bg-amber-100 border-2 border-amber-400 text-amber-800 cursor-not-allowed';
                      }

                      return (
                        <button
                          key={seat.seat_code}
                          type="button"
                          disabled={isBooked || isLocked}
                          onClick={() => toggleSeat(seat)}
                          title={`${seat.seat_label} (${seat.status})`}
                          className={`h-16 rounded-xl flex flex-col items-center justify-center transition-all ${btnStyle}`}
                        >
                          <span className="font-display font-bold text-sm">{seat.seat_code}</span>
                          <span className="text-[10px] leading-tight mt-0.5 opacity-90">
                            {isBooked
                              ? 'Booked'
                              : isLocked
                              ? 'Hold'
                              : seat.extra_fare > 0
                              ? `+₹${Math.round(seat.extra_fare)}`
                              : seat.seat_type === 'window'
                              ? 'Window'
                              : 'Seat'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Pickup/Drop & Vehicle Details */}
        <div className="lg:col-span-6 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Pickup & Drop Selection */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg text-[#101D35]">Pickup &amp; Drop Points</h2>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Boarding / Pickup Stop
                </label>
                {pickupStop && <GoogleMapLink lat={pickupStop.latitude} lng={pickupStop.longitude} label={pickupStop.stop_name} />}
              </div>
              <select
                value={pickupStopId}
                onChange={(e) => setPickupStopId(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35]"
              >
                {trip.route.stops
                  .filter((s) => s.is_pickup)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stop_name} ({s.city}) {s.landmark ? `— ${s.landmark}` : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Destination / Drop Stop
                </label>
                {dropStop && <GoogleMapLink lat={dropStop.latitude} lng={dropStop.longitude} label={dropStop.stop_name} />}
              </div>
              <select
                value={dropStopId}
                onChange={(e) => setDropStopId(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35]"
              >
                {trip.route.stops
                  .filter((s) => s.is_drop)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stop_name} ({s.city}) {s.landmark ? `— ${s.landmark}` : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Vehicle & Driver Card */}
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <img
                src={trip.vehicle.photo_url || '/images/innova-crysta.jpg'}
                alt={trip.vehicle.model}
                className="w-24 h-18 rounded-lg object-cover border border-[#E9EAE7]"
              />
              <div>
                <h3 className="font-display font-bold text-[#101D35]">{trip.vehicle.model}</h3>
                <p className="text-xs text-slate-500">
                  {trip.vehicle.registration_number} • {trip.vehicle.vehicle_type}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {trip.vehicle.has_ac && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                      <Snowflake className="w-3 h-3" /> AC Cabin
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Droplets className="w-3 h-3" /> Drinking Water
                  </span>
                  {trip.driver && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {trip.driver.full_name} ({trip.driver.rating})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Continue Card */}
          <div className="hidden md:block bg-white border border-[#E9EAE7] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-xs text-slate-500 block">Selected Seats</span>
                <span className="font-display font-bold text-[#101D35]">
                  {selectedCodes.length > 0 ? selectedCodes.join(', ') : 'None selected'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 block">Estimated Total</span>
                <span className="font-display text-2xl font-extrabold text-[#101D35]">
                  ₹{quote ? Math.round(quote.total_amount) : 0}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={selectedCodes.length === 0 || locking}
              onClick={handleProceed}
              className="w-full h-12 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{locking ? 'Reserving Seats...' : 'Continue to Passenger Details'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Fixed Mobile Bottom Booking Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E9EAE7] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-6px_20px_rgba(16,29,53,0.08)]">
        <div>
          <div className="text-xs text-slate-500">
            {selectedCodes.length > 0 ? `Seats: ${selectedCodes.join(', ')}` : 'Tap a seat above'}
          </div>
          <div className="font-display text-xl font-extrabold text-[#101D35]">
            ₹{quote ? Math.round(quote.total_amount) : 0}
          </div>
        </div>
        <button
          type="button"
          disabled={selectedCodes.length === 0 || locking}
          onClick={handleProceed}
          className="px-5 h-12 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] disabled:bg-slate-300 text-white font-semibold text-sm inline-flex items-center gap-2"
        >
          <span>{locking ? 'Locking...' : 'Continue'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </CustomerLayout>
  );
}
