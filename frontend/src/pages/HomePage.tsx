import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Armchair,
  ArrowRight,
  CheckCircle2,
  Clock,
  Droplets,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Snowflake,
  Star,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { CustomerLayout } from '../components/Layout';
import { BookingSearchWidget } from '../components/BookingSearchWidget';
import { useMeta } from '../context/MetaContext';

export function HomePage() {
  const { routes, vehicles, reviews, settings } = useMeta();
  const phone = settings.support_phone || '9006066877';
  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <CustomerLayout>
      {/* Mobile Hero: Pure full-fit 16:9 Video with Zero Text */}
      <section className="md:hidden bg-[#101D35] overflow-hidden">
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/innova-crysta.jpg"
          className="w-full aspect-video object-cover block"
        >
          <source src="/videos/hero-cab.mp4" type="video/mp4" />
        </video>
      </section>

      {/* Mobile Search Widget directly below hero video */}
      <section className="md:hidden px-4 pt-1">
        <BookingSearchWidget />
      </section>

      {/* Desktop Hero Section with Video Background */}
      <section className="hidden md:block relative bg-[#101D35] text-white overflow-hidden">
        <div className="absolute inset-0">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/images/innova-crysta.jpg"
            className="w-full h-full object-cover object-center opacity-50"
          >
            <source src="/videos/hero-cab.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-[#101D35]/65" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 pt-16 pb-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-medium text-slate-200 mb-5">
              <span className="w-2 h-2 rounded-full bg-[#E66A35]" />
              <span>Daily AC Shared Cab Service • Starting ₹499 / seat</span>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="font-display text-5xl font-extrabold tracking-tight text-white leading-[1.12]"
            >
              Your Journey, Our Responsibility.
            </motion.h1>

            <p className="mt-4 text-lg text-slate-200 max-w-2xl leading-relaxed">
              Comfortable, punctual AC shared intercity cabs connecting <strong className="text-white">Gopalganj, Siwan &amp; Patna</strong>. Choose your exact seat online, enjoy complimentary drinking water, and travel with verified local drivers.
            </p>
          </div>

          {/* Primary Search Widget */}
          <div className="mt-8">
            <BookingSearchWidget />
          </div>

          {/* Key Trust Bar */}
          <div className="mt-6 grid grid-cols-4 gap-3 text-sm text-slate-200">
            <div className="flex items-center gap-2">
              <Snowflake className="w-4 h-4 text-[#E66A35] shrink-0" />
              <span>100% AC Fleet</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#E66A35] shrink-0" />
              <span>On-Time 5 AM &amp; 3 PM Departures</span>
            </div>
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#E66A35] shrink-0" />
              <span>Free Drinking Water</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E66A35] shrink-0" />
              <span>Verified Drivers &amp; QR Ticket</span>
            </div>
          </div>
        </div>
      </section>

      {/* Our AC Fleet & Per-Seat Fares */}
      {vehicles.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 pt-12 pb-4 md:pt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">AC Shared Fleet</span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] mt-1">
                Choose Your Cab &amp; Fare
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Clean, air-conditioned MPVs with reserved seating and complimentary drinking water.
              </p>
            </div>
            <Link
              to={`/search?date=${todayStr}&passengers=1`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#101D35] hover:text-[#E66A35]"
            >
              <span>View today&apos;s schedules</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {vehicles.map((veh) => {
              const price = Math.round(Number(veh.schedules_min_fare_per_seat || 499));
              return (
                <div
                  key={veh.id}
                  className="bg-white border border-[#E9EAE7] rounded-xl overflow-hidden shadow-sm flex flex-col justify-between group"
                >
                  <div>
                    <div className="relative h-52 bg-[#F8F7F3] overflow-hidden">
                      <img
                        src={veh.photo_url || '/images/innova-crysta.jpg'}
                        alt={veh.model}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#101D35]/95 text-white shadow-sm">
                        <span className="text-[10px] uppercase tracking-wider text-slate-300 block leading-none">From</span>
                        <span className="font-display text-lg font-extrabold text-[#E66A35]">₹{price}</span>
                        <span className="text-[10px] text-slate-300"> / seat</span>
                      </div>
                    </div>

                    <div className="p-5">
                      <div className="text-xs font-semibold text-[#E66A35] uppercase tracking-wider">
                        {veh.vehicle_type}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#101D35] mt-1">{veh.model}</h3>

                      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                        {veh.has_ac && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-medium">
                            <Snowflake className="w-3 h-3" /> AC
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F8F7F3] text-[#101D35] border border-[#E9EAE7] font-medium">
                          {veh.seat_capacity} Passenger Seats
                        </span>
                        {(veh.amenities || []).slice(0, 2).map((a) => (
                          <span key={a} className="px-2 py-0.5 rounded bg-[#F8F7F3] text-slate-600 border border-[#E9EAE7]">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-[#E9EAE7] flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-slate-500 block">Per Seat Fare</span>
                      <span className="font-display text-xl font-extrabold text-[#101D35]">₹{price}</span>
                    </div>
                    <Link
                      to={`/search?date=${todayStr}&passengers=1`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-sm font-semibold transition-colors"
                    >
                      <span>Book Seat</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Popular Routes Section */}
      <section className="max-w-7xl mx-auto px-4 py-12 md:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Scheduled Daily</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] mt-1">
              Popular Intercity Routes
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Fixed pickup and drop points across Gopalganj, Siwan, and Patna.
            </p>
          </div>
          <Link
            to="/routes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#101D35] hover:text-[#E66A35]"
          >
            <span>Explore all stops &amp; map</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {routes.map((route) => {
            const today = new Date().toISOString().split('T')[0];
            const firstStop = route.stops[0]?.stop_name || route.origin_city;
            const lastStop = route.stops[route.stops.length - 1]?.stop_name || route.destination_city;

            return (
              <div
                key={route.id}
                className="bg-white border border-[#E9EAE7] rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-1 rounded bg-[#F8F7F3] border border-[#E9EAE7] text-xs font-semibold text-[#101D35]">
                        {route.origin_city} ⇄ {route.destination_city}
                      </span>
                      <h3 className="font-display text-xl font-bold text-[#101D35] mt-2.5">{route.name}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-slate-500 block">Starting</span>
                      <span className="font-display text-2xl font-extrabold text-[#101D35]">
                        ₹{Math.round(Number(route.base_fare))}
                      </span>
                      <span className="text-xs text-slate-500 block">per seat</span>
                    </div>
                  </div>

                  {/* Stops Chain */}
                  <div className="mt-5 pt-4 border-t border-[#E9EAE7]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                      Boarding &amp; Drop Stops ({route.distance_km} km • ~{Math.round(route.estimated_duration_minutes / 60)} hrs)
                    </p>
                    <div className="flex flex-wrap items-center gap-y-2 gap-x-1.5 text-xs sm:text-sm">
                      {route.stops.map((stop, idx) => (
                        <div key={stop.id} className="inline-flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-md bg-[#F8F7F3] text-[#20252D] font-medium border border-[#E9EAE7]">
                            {stop.stop_name}
                          </span>
                          {idx < route.stops.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-400" />}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E9EAE7] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-[#101D35]">AC SUV / MPV</span> • Mineral Water Included
                  </div>
                  <Link
                    to={`/search?from=${encodeURIComponent(firstStop)}&to=${encodeURIComponent(lastStop)}&date=${today}&passengers=1`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-sm font-semibold transition-colors"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-[#E9EAE7] py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Simple 4-Step Booking</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] mt-1">
              How Sunny Taxi Services Works
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Select Route & Date',
                desc: 'Pick your exact pickup and drop landmark from Gopalganj, Siwan, or Patna.',
                icon: MapPin,
              },
              {
                step: '02',
                title: 'Choose Your Seat',
                desc: 'View the live vehicle layout and lock your preferred window or middle seat.',
                icon: Armchair,
              },
              {
                step: '03',
                title: 'Pay Online or Cash',
                desc: 'Checkout safely with Razorpay UPI/Cards or choose Pay Cash to Driver.',
                icon: Ticket,
              },
              {
                step: '04',
                title: 'Board with QR Ticket',
                desc: 'Show your PNR or QR ticket to the driver at boarding and enjoy an AC ride.',
                icon: CheckCircle2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="p-5 rounded-xl bg-[#F8F7F3] border border-[#E9EAE7]">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-[#101D35] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#E66A35]" />
                    </div>
                    <span className="font-display text-2xl font-extrabold text-slate-300">{item.step}</span>
                  </div>
                  <h3 className="font-display font-bold text-[#101D35] text-lg">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Travel With Us & Facilities (Authentic Fleet & Cabin Photos) */}
      <section className="max-w-7xl mx-auto px-4 py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <img
              src="/images/cabin-interior.jpg"
              alt="Clean AC MPV Interior Cabin"
              className="rounded-xl object-cover h-56 sm:h-72 w-full border border-[#E9EAE7] shadow-sm"
            />
            <img
              src="/images/bihar-highway.jpg"
              alt="Smooth Intercity Highway Travel"
              className="rounded-xl object-cover h-56 sm:h-72 w-full border border-[#E9EAE7] shadow-sm mt-6"
            />
          </div>

          <div className="lg:col-span-6">
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Why Travel With Us</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] mt-1">
              Built for Safe, Timely &amp; Dignified Highway Travel
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              No last-minute haggling, no over-crowded seating, and no unpredictable bus delays. Every Sunny Taxi Services departure runs on schedule with inspected AC MPVs.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: Snowflake, title: 'Climate-Controlled AC', desc: 'Clean dual-zone AC cabins maintained before every trip.' },
                { icon: Droplets, title: 'Drinking Water Facility', desc: 'Complimentary sealed drinking water for every passenger.' },
                { icon: UserCheck, title: 'Verified Local Drivers', desc: 'Licensed, experienced highway drivers familiar with every stop.' },
                { icon: Clock, title: 'Guaranteed Seat & Timing', desc: 'Your booked seat number is locked exclusively for you.' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="flex items-start gap-3 p-3.5 rounded-lg bg-white border border-[#E9EAE7]">
                    <div className="w-9 h-9 rounded-lg bg-[#F8F7F3] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#E66A35]" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-[#101D35]">{feat.title}</h4>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      <section className="bg-white border-t border-[#E9EAE7] py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">Passenger Reviews</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35] mt-1">
              Trusted by Daily Commuters &amp; Families
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-6 rounded-xl bg-[#F8F7F3] border border-[#E9EAE7] flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1 text-[#E66A35] mb-3">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#E66A35]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#20252D] leading-relaxed">"{rev.comment}"</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E9EAE7] flex items-center justify-between text-xs">
                  <span className="font-bold text-[#101D35]">{rev.passenger_name}</span>
                  <span className="text-slate-500">{rev.city || 'Bihar'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact & Support CTA Strip */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="bg-[#101D35] rounded-2xl p-6 sm:p-10 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">24/7 Booking Desk</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Need Help with Group Booking or Pickup?
            </h2>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Speak directly with our Gopalganj &amp; Patna dispatch desk for instant assistance, route queries, or PNR support.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={`tel:+91${phone}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>Call {phone}</span>
            </a>
            <a
              href={`https://wa.me/91${phone}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors border border-white/15"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>WhatsApp Support</span>
            </a>
          </div>
        </div>
      </section>
    </CustomerLayout>
  );
}
