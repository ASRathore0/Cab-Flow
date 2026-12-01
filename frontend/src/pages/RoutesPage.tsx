import { Link } from 'react-router-dom';
import { ArrowRight, Clock, MapPin, Navigation } from 'lucide-react';
import { CustomerLayout, GoogleMapLink } from '../components/Layout';
import { useMeta } from '../context/MetaContext';

export function RoutesPage() {
  const { routes, loading } = useMeta();
  const today = new Date().toISOString().split('T')[0];

  return (
    <CustomerLayout>
      <div className="bg-[#101D35] text-white py-10 px-4">
        <div className="max-w-7xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Intercity Network</span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mt-1">Routes, Stops &amp; Timings</h1>
          <p className="text-slate-300 text-sm sm:text-base mt-2 max-w-2xl">
            Every boarding landmark with Google Maps location links and estimated stop-to-stop travel times.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-10 space-y-8">
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="h-72 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
            ))}
          </div>
        ) : routes.length === 0 ? (
          <div className="bg-white border border-[#E9EAE7] rounded-xl p-10 text-center">
            <p className="text-slate-600">No active routes configured right now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {routes.map((route) => {
              const firstStop = route.stops[0]?.stop_name || route.origin_city;
              const lastStop = route.stops[route.stops.length - 1]?.stop_name || route.destination_city;
              return (
                <div key={route.id} className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm">
                  <div className="p-6 border-b border-[#E9EAE7] bg-[#F8F7F3]/60 flex items-start justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E66A35]">
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{route.distance_km} km • ~{Math.round(route.estimated_duration_minutes / 60)} hrs</span>
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#101D35] mt-1">{route.name}</h2>
                      <p className="text-xs text-slate-600 mt-1">{route.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-slate-500">Base Fare</span>
                      <div className="font-display text-2xl font-extrabold text-[#101D35]">
                        ₹{Math.round(Number(route.base_fare))}
                      </div>
                    </div>
                  </div>

                  {/* Visual Route Timeline */}
                  <div className="p-6">
                    <div className="space-y-4">
                      {route.stops.map((stop, idx) => (
                        <div key={stop.id} className="flex items-start gap-4">
                          <div className="flex flex-col items-center">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                                idx === 0 || idx === route.stops.length - 1
                                  ? 'bg-[#101D35] text-white'
                                  : 'bg-[#F8F7F3] border border-slate-300 text-[#101D35]'
                              }`}
                            >
                              {stop.stop_order}
                            </div>
                            {idx < route.stops.length - 1 && <div className="w-0.5 h-8 bg-slate-200 my-1" />}
                          </div>

                          <div className="flex-1 flex flex-wrap items-center justify-between gap-2 pb-1">
                            <div>
                              <div className="font-semibold text-sm text-[#101D35] flex items-center gap-2">
                                <span>{stop.stop_name}</span>
                                <span className="text-xs font-normal text-slate-500">({stop.city})</span>
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> +{stop.arrival_offset_minutes} min
                                </span>
                                {stop.landmark && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> {stop.landmark}
                                  </span>
                                )}
                              </div>
                            </div>
                            <GoogleMapLink lat={stop.latitude} lng={stop.longitude} label={stop.stop_name} />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#E9EAE7] flex items-center justify-between">
                      <span className="text-xs text-slate-500">Select pickup &amp; drop during booking</span>
                      <Link
                        to={`/search?from=${encodeURIComponent(firstStop)}&to=${encodeURIComponent(lastStop)}&date=${today}&passengers=1`}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-sm font-semibold transition-colors"
                      >
                        <span>Check Schedules</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
