import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Calendar, MapPin, Search, Users } from 'lucide-react';
import { useMeta } from '../context/MetaContext';

interface SearchWidgetProps {
  initialFrom?: string;
  initialTo?: string;
  initialDate?: string;
  initialPassengers?: number;
  compact?: boolean;
  onSearch?: (params: { from: string; to: string; date: string; passengers: number }) => void;
}

export function BookingSearchWidget({
  initialFrom = 'Jamunha Petrol Pump',
  initialTo = 'Patna Gandhi Maidan',
  initialDate,
  initialPassengers = 1,
  compact = false,
  onSearch,
}: SearchWidgetProps) {
  const { stops } = useMeta();
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split('T')[0];

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [date, setDate] = useState(initialDate || todayStr);
  const [passengers, setPassengers] = useState(initialPassengers);

  const stopOptions = useMemo(() => {
    if (stops.length > 0) return stops.map((s) => s.stop_name);
    return [
      'Jamunha Petrol Pump',
      'Line Bazar',
      'Mirganj',
      'Siwan',
      'Patna Gandhi Maidan',
      'R Block',
    ];
  }, [stops]);

  const handleSwap = () => {
    const prevFrom = from;
    setFrom(to);
    setTo(prevFrom);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch({ from, to, date, passengers });
      return;
    }
    const qs = new URLSearchParams({
      from,
      to,
      date,
      passengers: String(passengers),
    });
    navigate(`/search?${qs.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-[#E9EAE7] rounded-xl shadow-[0_12px_32px_rgba(16,29,53,0.08)] ${
        compact ? 'p-4' : 'p-4 sm:p-6'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        {/* From & To with Swap */}
        <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              From Pickup
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#101D35] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full h-12 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35] focus:outline-none focus:border-[#101D35]"
              >
                <option value="">All Pickup Points</option>
                {stopOptions.map((s) => (
                  <option key={`from-${s}`} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            title="Swap pickup and destination"
            className="h-12 w-full sm:w-10 rounded-lg border border-slate-200 bg-white hover:bg-[#F8F7F3] flex items-center justify-center text-[#101D35] transition-colors shrink-0"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              To Drop
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#E66A35] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full h-12 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35] focus:outline-none focus:border-[#101D35]"
              >
                <option value="">All Destinations</option>
                {stopOptions.map((s) => (
                  <option key={`to-${s}`} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Date */}
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Journey Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              min={todayStr}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full h-12 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35] focus:outline-none focus:border-[#101D35]"
            />
          </div>
        </div>

        {/* Passengers */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Seats
          </label>
          <div className="relative">
            <Users className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={passengers}
              onChange={(e) => setPassengers(Number(e.target.value))}
              className="w-full h-12 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm font-semibold text-[#101D35] focus:outline-none focus:border-[#101D35]"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Seat' : 'Seats'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search CTA */}
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full h-12 px-4 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>Search Rides</span>
          </button>
        </div>
      </div>
    </form>
  );
}
