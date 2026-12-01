import React, { useState } from 'react';
import { CheckCircle2, MapPin, MessageCircle, Phone, ShieldCheck, Star } from 'lucide-react';
import { CustomerLayout } from '../components/Layout';
import { useMeta } from '../context/MetaContext';
import { api, getErrorMessage } from '../lib/api';

export function ContactPage() {
  const { settings, refreshMeta } = useMeta();
  const phone = settings.support_phone || '9006066877';

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [error, setError] = useState('');

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/reviews', {
        passenger_name: name,
        city,
        rating,
        comment,
      });
      setSubmitted(res.data.message);
      setName('');
      setCity('');
      setComment('');
      refreshMeta();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <CustomerLayout>
      <div className="bg-[#101D35] text-white py-10 px-4">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">24/7 Support Desk</span>
          <h1 className="font-display text-3xl font-bold mt-1">Contact &amp; Feedback</h1>
          <p className="text-sm text-slate-300 mt-1">Gopalganj • Siwan • Patna Intercity Cab Dispatch</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-5 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#101D35]">Reach Dispatch Directly</h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#E66A35] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#101D35]">Booking &amp; Helpline Number</div>
                <a href={`tel:+91${phone}`} className="text-[#E66A35] font-bold text-lg hover:underline">
                  +91 {phone}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#101D35]">WhatsApp Support</div>
                <a
                  href={`https://wa.me/91${phone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 font-semibold hover:underline"
                >
                  Chat on WhatsApp ({phone})
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#101D35] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#101D35]">Primary Boarding &amp; Dispatch Point</div>
                <p className="text-slate-600">
                  {settings.office_address || 'Near Jamunha Petrol Pump, Gopalganj, Bihar 841428'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E9EAE7] rounded-xl p-6 space-y-4 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#101D35]">Share Your Travel Experience</h2>
          {submitted && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitted}</span>
            </div>
          )}
          {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Full Name"
            className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g. Siwan)"
              className="h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            />
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} Stars
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            minLength={10}
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell us about vehicle comfort, AC, and driver punctuality..."
            className="w-full p-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
          />
          <button
            type="submit"
            className="w-full h-11 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
          >
            <Star className="w-4 h-4" /> Submit Review
          </button>
        </form>
      </div>
    </CustomerLayout>
  );
}

export function AboutUsPage() {
  return (
    <CustomerLayout>
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-6">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 sm:p-10 shadow-sm space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E66A35]">About Sunny Taxi Services</span>
          <h1 className="font-display text-3xl font-bold text-[#101D35]">Your Journey, Our Responsibility.</h1>
          <p className="text-slate-600 leading-relaxed">
            Sunny Taxi Services was built to bring dependable, scheduled, air-conditioned shared cab mobility to commuters travelling between Gopalganj, Siwan, and Patna. Starting at just ₹499 per seat, every ride includes reserved seating, chilled drinking water, verified local drivers, and transparent digital ticketing.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            {[
              ['5:00 AM Daily', 'Morning departure from Jamunha Petrol Pump via Line Bazar, Mirganj & Siwan to Patna Gandhi Maidan.'],
              ['3:00 PM Daily', 'Afternoon return from Patna Gandhi Maidan & R Block back to Siwan and Gopalganj.'],
              ['9006066877', 'Dedicated human helpline for pickup assistance and family travel coordination.'],
            ].map(([title, desc]) => (
              <div key={title} className="p-4 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7]">
                <div className="font-display font-bold text-[#101D35]">{title}</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}

export function PolicyPage({ type }: { type: 'cancellation' | 'terms' | 'privacy' }) {
  const titles = {
    cancellation: 'Cancellation & Refund Policy',
    terms: 'Terms & Conditions',
    privacy: 'Privacy Policy',
  };

  return (
    <CustomerLayout>
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 sm:p-10 shadow-sm space-y-4 text-sm text-slate-700 leading-relaxed">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E66A35]">
            <ShieldCheck className="w-4 h-4" /> Sunny Taxi Services Official Policy
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#101D35]">{titles[type]}</h1>

          {type === 'cancellation' && (
            <>
              <p>Cancellations made 12+ hours before scheduled departure qualify for a 100% refund with zero cancellation fee.</p>
              <p>Cancellations between 2 to 12 hours before departure carry a standard 20% cancellation fee. Cancellations within 2 hours of departure carry a 50% fee.</p>
              <p>Online Razorpay refunds are initiated back to the original payment source upon verification and typically reflect in 3–5 business days.</p>
            </>
          )}
          {type === 'terms' && (
            <>
              <p>Passengers are requested to reach their selected boarding stop 15 minutes prior to departure time with a valid photo ID and their PNR/QR ticket.</p>
              <p>Luggage is limited to one medium cabin bag and one personal backpack per seat so all passengers travel comfortably.</p>
            </>
          )}
          {type === 'privacy' && (
            <>
              <p>Customer mobile numbers, names, and booking records are used strictly for trip dispatch, boarding verification, PDF ticketing, and support notifications.</p>
              <p>Payment signatures and card/UPI details are handled securely through Razorpay and are never stored on Sunny Taxi Services servers.</p>
            </>
          )}
        </div>
      </div>
    </CustomerLayout>
  );
}
