import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Droplets,
  Filter,
  ShieldCheck,
  Snowflake,
  Star,
  Users,
} from 'lucide-react';
import { CustomerLayout } from '../components/Layout';
import { BookingSearchWidget } from '../components/BookingSearchWidget';
import { api, getErrorMessage } from '../lib/api';
import type { TripItem } from '../types';

export function SearchTripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const today = new Date().toISOString().split('T')[0];

  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const date = searchParams.get('date') || today;
  const passengers = Number(searchParams.get('passengers') || 1);

  const [timeSlot, setTimeSlot] = useState<string>('');
  const [vehicleType, setVehicleType] = useState<string>('');
  const [maxFare, setMaxFare] = useState<string>('');
  const [sort, setSort] = useState<string>('departure_asc');

  const [trips, setTrips] = useState<TripItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const fetchTrips = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/trips/search', {
        params: {
          from,
          to,
          date,
          passengers,
          time_slot: timeSlot || undefined,
          vehicle_type: vehicleType || undefined,
          max_fare: maxFare || undefined,
          sort,
        },
      });
      setTrips(res.data.trips || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch available schedules.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, [from, to, date, passengers, timeSlot, vehicleType, maxFare, sort]);

  return (
    <CustomerLayout>
      <div className="bg-[#101D35] py-6 px-4">
        <div className="max-w-7xl mx-auto">
          <BookingSearchWidget
            compact
            initialFrom={from}
            initialTo={to}
            initialDate={date}
            initialPassengers={passengers}
            onSearch={(params) => {
              setSearchParams({
                from: params.from,
                to: params.to,
                date: params.date,
                passengers: String(params.passengers),
              });
            }}
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Filters Sidebar */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="bg-white border border-[#E9EAE7] rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold text-[#101D35] text-sm uppercase tracking-wider flex items-center gap-2">
                  <Filter className="w-4 h-4 text-[#E66A35]" />
                  <span>Filters</span>
                </h2>
                {(timeSlot || vehicleType || maxFare) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTimeSlot('');
                      setVehicleType('');
                      setMaxFare('');
                    }}
                    className="text-xs font-semibold text-[#E66A35] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Departure Window</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['', 'All Times'],
                      ['morning', 'Morning (<12PM)'],
                      ['afternoon', 'Afternoon (12-5)'],
                      ['evening', 'Evening (5PM+)'],
                    ].map(([val, label]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setTimeSlot(val)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                          timeSlot === val
                            ? 'bg-[#101D35] text-white border-[#101D35]'
                            : 'bg-[#F8F7F3] text-[#20252D] border-[#E9EAE7] hover:bg-[#E9EAE7]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Vehicle Type</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  >
                    <option value="">All AC Vehicles</option>
                    <option value="SUV">Innova / AC SUV</option>
                    <option value="MPV">Ertiga / Executive MPV</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Max Fare per Seat</label>
                  <select
                    value={maxFare}
                    onChange={(e) => setMaxFare(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  >
                    <option value="">Any Fare</option>
                    <option value="500">Up to ₹500</option>
                    <option value="550">Up to ₹550</option>
                    <option value="650">Up to ₹650</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Sort By</label>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  >
                    <option value="departure_asc">Earliest Departure</option>
                    <option value="fare_asc">Lowest Fare</option>
                    <option value="seats_desc">Most Available Seats</option>
                  </select>
                </div>
              </div>
            </div>
          </aside>

          {/* Trip Results */}
          <div className="lg:col-span-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#101D35]">
                  {from && to ? `${from} to ${to}` : 'Available Scheduled Cabs'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600">
                  {date} • Minimum {passengers} {passengers === 1 ? 'seat' : 'seats'} • {trips.length} trip(s) found
                </p>
              </div>
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-44 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
                ))}
              </div>
            ) : trips.length === 0 ? (
              <div className="bg-white border border-[#E9EAE7] rounded-xl p-10 text-center">
                <p className="font-display font-bold text-lg text-[#101D35]">No Matching Trips Found</p>
                <p className="text-sm text-slate-600 mt-1">
                  Try another journey date, swap origin/destination, or clear time filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTimeSlot('');
                    setVehicleType('');
                    setMaxFare('');
                    setSearchParams({ from: '', to: '', date, passengers: '1' });
                  }}
                  className="mt-4 px-4 py-2 rounded-lg bg-[#101D35] text-white text-sm font-semibold"
                >
                  Show All Routes for {date}
                </button>
              </div>
            ) : (
              trips.map((trip) => {
                const pickup = trip.matched_pickup?.stop_name || trip.route.stops[0]?.stop_name || trip.route.origin_city;
                const drop =
                  trip.matched_drop?.stop_name ||
                  trip.route.stops[trip.route.stops.length - 1]?.stop_name ||
                  trip.route.destination_city;
                const selectUrl = `/seat-selection/${trip.id}?pickup=${encodeURIComponent(pickup)}&drop=${encodeURIComponent(drop)}`;

                return (
                  <div
                    key={trip.id}
                    className="bg-white border border-[#E9EAE7] rounded-xl p-4 sm:p-6 shadow-sm hover:border-slate-300 transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      {/* Left: Vehicle Photo & Timing */}
                      <div className="flex items-start gap-4 flex-1">
                        <img
                          src={trip.vehicle.photo_url || '/images/innova-crysta.jpg'}
                          alt={trip.vehicle.model}
                          className="w-24 h-20 sm:w-28 sm:h-24 rounded-lg object-cover border border-[#E9EAE7] shrink-0 hidden sm:block"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-xl font-extrabold text-[#101D35]">
                              {trip.departure_time}
                            </span>
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                            <span className="font-display text-lg font-bold text-slate-700">
                              {trip.arrival_time || 'Scheduled'}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-[#F8F7F3] border border-[#E9EAE7] text-slate-600 font-medium inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {Math.round(trip.route.estimated_duration_minutes / 60)}h {trip.route.estimated_duration_minutes % 60}m
                            </span>
                          </div>

                          <div className="mt-1.5 text-sm font-semibold text-[#101D35]">
                            {pickup} <span className="text-slate-400 mx-1">→</span> {drop}
                          </div>

                          <div className="mt-1 text-xs text-slate-500 truncate">
                            Via: {trip.route.stops.map((s) => s.stop_name).join(' • ')}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#101D35]">{trip.vehicle.model}</span>
                            {trip.vehicle.has_ac && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-medium">
                                <Snowflake className="w-3 h-3" /> AC
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                              <Droplets className="w-3 h-3" /> Water
                            </span>
                            {trip.driver && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {trip.driver.rating}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Availability, Fare & CTA */}
                      <div className="flex sm:flex-row md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-[#E9EAE7] shrink-0">
                        <div className="md:text-right">
                          <div className="font-display text-2xl font-extrabold text-[#101D35]">
                            ₹{Math.round(trip.fare_per_seat)}
                          </div>
                          <div className="text-xs text-emerald-700 font-semibold flex items-center md:justify-end gap-1 mt-0.5">
                            <Users className="w-3.5 h-3.5" />
                            <span>{trip.available_seats} of {trip.seat_capacity} seats left</span>
                          </div>
                        </div>

                        <Link
                          to={selectUrl}
                          className="px-5 py-2.5 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm inline-flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          <span>Select Seats</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            <div className="bg-white border border-[#E9EAE7] rounded-xl p-4 flex items-center gap-3 text-xs text-slate-600">
              <ShieldCheck className="w-5 h-5 text-[#101D35] shrink-0" />
              <span>
                All rides are backed by real-time database seat locking. Selected seats are reserved for 5 minutes during checkout.
              </span>
            </div>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
