import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  MessageCircle,
  Phone,
  Printer,
  Share2,
} from 'lucide-react';
import { CustomerLayout, StatusBadge } from '../components/Layout';
import { useMeta } from '../context/MetaContext';
import { API_BASE_URL, api, getErrorMessage } from '../lib/api';
import type { Booking } from '../types';

export function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { settings } = useMeta();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const token = searchParams.get('token') || '';
  const phoneParam = searchParams.get('phone') || '';
  const supportPhone = settings.support_phone || '9006066877';

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/bookings/${id}`, {
          params: {
            token: token || undefined,
            phone: phoneParam || undefined,
          },
        });
        setBooking(res.data.booking);
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load booking confirmation.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, token, phoneParam]);

  if (loading) {
    return (
      <CustomerLayout>
        <div className="max-w-3xl mx-auto px-4 py-12">
          <div className="h-96 rounded-xl bg-white border border-[#E9EAE7] animate-pulse" />
        </div>
      </CustomerLayout>
    );
  }

  if (error || !booking) {
    return (
      <CustomerLayout>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#101D35]">Booking Verification Required</h1>
          <p className="text-sm text-slate-600">{error || 'Booking not found.'}</p>
          <Link to="/track-booking" className="inline-flex px-5 py-2.5 rounded-lg bg-[#E66A35] text-white text-sm font-semibold">
            Lookup with PNR &amp; Mobile
          </Link>
        </div>
      </CustomerLayout>
    );
  }

  const seatsLabel = booking.seats?.map((s) => s.seat_code).join(', ') || '';
  const pdfUrl = `${API_BASE_URL}/bookings/${booking.pnr}/ticket-pdf?token=${encodeURIComponent(
    booking.qr_token
  )}&phone=${encodeURIComponent(booking.contact_phone)}`;

  const whatsappText = encodeURIComponent(
    `Sunny Taxi Services Ticket Confirmed!\nPNR: ${booking.pnr}\nRoute: ${booking.pickup_name} to ${booking.drop_name}\nDate: ${booking.schedule?.departure_date} at ${booking.schedule?.departure_time?.slice(0, 5)}\nSeats: ${seatsLabel}\nTotal: ₹${booking.total_amount}`
  );

  const qrPayload = JSON.stringify({
    pnr: booking.pnr,
    token: booking.qr_token,
    schedule_id: booking.schedule_id,
  });

  return (
    <CustomerLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Confirmation Banner */}
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E9EAE7]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#101D35]">
                  {booking.booking_status === 'confirmed' ? 'Booking Confirmed!' : 'Booking Summary'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Present your PNR or QR code to the driver during boarding.
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-500 uppercase tracking-wider block">PNR Number</span>
              <span className="font-display text-2xl font-extrabold text-[#E66A35]">{booking.pnr}</span>
            </div>
          </div>

          {/* Core Details + QR */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-6 border-b border-[#E9EAE7] items-center">
            <div className="md:col-span-8 grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Pickup Stop</span>
                <span className="font-semibold text-[#101D35]">{booking.pickup_name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Drop Stop</span>
                <span className="font-semibold text-[#101D35]">{booking.drop_name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Departure</span>
                <span className="font-semibold text-[#101D35]">
                  {booking.schedule?.departure_date} • {booking.schedule?.departure_time?.slice(0, 5)}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Seat Numbers</span>
                <span className="font-bold text-[#E66A35]">{seatsLabel}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Vehicle</span>
                <span className="font-semibold text-[#101D35]">
                  {booking.schedule?.vehicle?.model} ({booking.schedule?.vehicle?.registration_number})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Status</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  <StatusBadge status={booking.booking_status} />
                  <StatusBadge status={booking.payment_status} />
                </div>
              </div>
            </div>

            <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-[#F8F7F3] border border-[#E9EAE7]">
              <QRCodeSVG value={qrPayload} size={132} level="M" bgColor="#ffffff" fgColor="#101D35" />
              <span className="text-[11px] font-semibold text-slate-500 mt-2">Driver Scan Verification</span>
            </div>
          </div>

          {/* Passenger Manifest */}
          <div className="py-5 border-b border-[#E9EAE7]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Passenger Manifest</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E9EAE7] text-xs text-slate-500">
                    <th className="py-2 pr-3">Seat</th>
                    <th className="py-2 pr-3">Passenger</th>
                    <th className="py-2 pr-3">Age / Gender</th>
                    <th className="py-2">Boarding</th>
                  </tr>
                </thead>
                <tbody>
                  {booking.passengers?.map((p, idx) => (
                    <tr key={idx} className="border-b border-[#E9EAE7]/60 last:border-0">
                      <td className="py-2.5 pr-3 font-bold text-[#101D35]">{p.seat_code}</td>
                      <td className="py-2.5 pr-3 font-medium">{p.full_name}</td>
                      <td className="py-2.5 pr-3 text-slate-600 capitalize">
                        {p.age || '-'} / {p.gender || '-'}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge status={p.boarding_status || 'pending'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fare Summary */}
          <div className="py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-600">
              Payment Method: <strong className="text-[#101D35] uppercase">{booking.payment_method}</strong>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Total Fare</span>
              <span className="font-display text-2xl font-extrabold text-[#101D35]">
                ₹{Math.round(Number(booking.total_amount))}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-[#E9EAE7] grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="h-11 px-3 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>PDF Ticket</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 px-3 rounded-lg border border-slate-300 bg-white hover:bg-[#F8F7F3] text-[#101D35] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>

            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noreferrer"
              className="h-11 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>

            <a
              href={`tel:+91${supportPhone}`}
              className="h-11 px-3 rounded-lg bg-[#101D35] hover:bg-[#1B2D4F] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4 text-[#E66A35]" />
              <span>Support</span>
            </a>
          </div>
        </div>

        <div className="text-center no-print">
          <a
            href={`https://wa.me/91${supportPhone}?text=${encodeURIComponent(`Hi Sunny Taxi Services Support, query regarding PNR ${booking.pnr}`)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#101D35] hover:text-[#E66A35]"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>Need pickup assistance? Chat with dispatch on WhatsApp</span>
          </a>
        </div>
      </div>
    </CustomerLayout>
  );
}
