<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Sunny Taxi Services Ticket - {{ $booking->pnr }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #20252D; background: #ffffff; margin: 0; padding: 24px; font-size: 12px; }
        .header { background: #101D35; color: #ffffff; padding: 20px 24px; border-radius: 6px; margin-bottom: 18px; }
        .header-table { width: 100%; border-collapse: collapse; }
        .brand { font-size: 20px; font-weight: bold; letter-spacing: 0.5px; color: #ffffff; }
        .brand-sub { font-size: 11px; color: #cbd5e1; margin-top: 3px; }
        .pnr-box { text-align: right; }
        .pnr-label { font-size: 10px; color: #cbd5e1; text-transform: uppercase; letter-spacing: 1px; }
        .pnr-code { font-size: 18px; font-weight: bold; color: #E66A35; margin-top: 2px; }
        .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; }
        .badge-confirmed { background: #dcfce7; color: #166534; }
        .badge-pending { background: #fef3c7; color: #92400e; }
        .card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin-bottom: 14px; background: #F8F7F3; }
        .section-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #64748b; letter-spacing: 0.8px; margin-bottom: 10px; }
        table.grid { width: 100%; border-collapse: collapse; }
        table.grid td { padding: 5px 6px; vertical-align: top; }
        .label { font-size: 10px; color: #64748b; text-transform: uppercase; }
        .val { font-size: 13px; font-weight: bold; color: #101D35; margin-top: 2px; }
        table.passengers { width: 100%; border-collapse: collapse; margin-top: 6px; background: #ffffff; }
        table.passengers th { background: #101D35; color: #ffffff; text-align: left; padding: 8px 10px; font-size: 11px; }
        table.passengers td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; font-size: 12px; }
        .footer { margin-top: 18px; border-top: 1px dashed #cbd5e1; padding-top: 12px; font-size: 10px; color: #64748b; }
        .qr-cell { width: 130px; text-align: right; vertical-align: middle; }
        .qr-img { width: 110px; height: 110px; border: 1px solid #cbd5e1; padding: 4px; background: #fff; }
    </style>
</head>
<body>
    <div class="header">
        <table class="header-table">
            <tr>
                <td>
                    <div class="brand">{{ $companyName }}</div>
                    <div class="brand-sub">Gopalganj &bull; Siwan &bull; Patna Intercity AC Shared Cab Service</div>
                </td>
                <td class="pnr-box">
                    <div class="pnr-label">Booking PNR</div>
                    <div class="pnr-code">{{ $booking->pnr }}</div>
                    <div style="margin-top: 4px;">
                        <span class="badge {{ $booking->booking_status === 'confirmed' ? 'badge-confirmed' : 'badge-pending' }}">
                            {{ strtoupper($booking->booking_status) }} &bull; {{ strtoupper($booking->payment_status) }}
                        </span>
                    </div>
                </td>
            </tr>
        </table>
    </div>

    <div class="card">
        <div class="section-title">Journey &amp; Route Details</div>
        <table class="grid">
            <tr>
                <td width="35%">
                    <div class="label">Pickup Point</div>
                    <div class="val">{{ $booking->pickup_name }}</div>
                </td>
                <td width="35%">
                    <div class="label">Drop Point</div>
                    <div class="val">{{ $booking->drop_name }}</div>
                </td>
                <td width="30%">
                    <div class="label">Journey Date &amp; Time</div>
                    <div class="val">{{ $booking->schedule->departure_date->format('d M Y') }}, {{ substr($booking->schedule->departure_time, 0, 5) }}</div>
                </td>
            </tr>
            <tr>
                <td>
                    <div class="label">Vehicle</div>
                    <div class="val">{{ $booking->schedule->vehicle?->model ?? 'AC MPV' }} ({{ $booking->schedule->vehicle?->registration_number ?? 'Assigned' }})</div>
                </td>
                <td>
                    <div class="label">Driver Contact</div>
                    <div class="val">{{ $booking->schedule->driver?->full_name ?? 'To be assigned' }} {{ $booking->schedule->driver?->phone ? '('.$booking->schedule->driver->phone.')' : '' }}</div>
                </td>
                <td>
                    <div class="label">Seats Reserved</div>
                    <div class="val" style="color: #E66A35;">{{ $booking->seats->pluck('seat_code')->implode(', ') }}</div>
                </td>
            </tr>
        </table>
    </div>

    <div class="card" style="background: #ffffff;">
        <div class="section-title">Passenger Manifest</div>
        <table class="passengers">
            <thead>
                <tr>
                    <th>Seat</th>
                    <th>Passenger Name</th>
                    <th>Age / Gender</th>
                    <th>Contact</th>
                </tr>
            </thead>
            <tbody>
                @foreach($booking->passengers as $p)
                <tr>
                    <td><strong>{{ $p->seat_code }}</strong></td>
                    <td>{{ $p->full_name }}</td>
                    <td>{{ $p->age ?? '-' }} / {{ ucfirst($p->gender ?? '-') }}</td>
                    <td>{{ $p->phone ?: $booking->contact_phone }}</td>
                </tr>
                @endforeach
            </tbody>
        </table>
    </div>

    <div class="card">
        <table class="grid">
            <tr>
                <td>
                    <div class="section-title">Fare &amp; Payment Summary</div>
                    <table class="grid" style="width: 85%;">
                        <tr>
                            <td class="label">Seats ({{ $booking->passenger_count }} &times; Rs. {{ number_format((float)$booking->fare_per_seat, 2) }})</td>
                            <td style="text-align: right; font-weight: bold;">Rs. {{ number_format((float)$booking->subtotal, 2) }}</td>
                        </tr>
                        @if((float)$booking->discount_amount > 0)
                        <tr>
                            <td class="label">Discount {{ $booking->promo_code ? '('.$booking->promo_code.')' : '' }}</td>
                            <td style="text-align: right; color: #166534;">- Rs. {{ number_format((float)$booking->discount_amount, 2) }}</td>
                        </tr>
                        @endif
                        @if((float)$booking->tax_amount > 0)
                        <tr>
                            <td class="label">Taxes &amp; Fees</td>
                            <td style="text-align: right;">Rs. {{ number_format((float)$booking->tax_amount, 2) }}</td>
                        </tr>
                        @endif
                        <tr>
                            <td style="font-size: 13px; font-weight: bold; color: #101D35; border-top: 1px solid #cbd5e1; padding-top: 6px;">Total Payable ({{ strtoupper($booking->payment_method) }})</td>
                            <td style="text-align: right; font-size: 14px; font-weight: bold; color: #E66A35; border-top: 1px solid #cbd5e1; padding-top: 6px;">Rs. {{ number_format((float)$booking->total_amount, 2) }}</td>
                        </tr>
                    </table>
                </td>
                <td class="qr-cell">
                    <img src="{{ $qrUri }}" alt="Ticket QR" class="qr-img">
                    <div style="font-size: 9px; color: #64748b; margin-top: 4px;">Scan at Boarding</div>
                </td>
            </tr>
        </table>
    </div>

    <div class="footer">
        <strong>Boarding Guidelines:</strong> Please reach your pickup stop at least 15 minutes before scheduled departure. Carry a valid photo ID.
        24/7 Helpline &amp; WhatsApp Support: <strong>+91 {{ $supportPhone }}</strong> &bull; Thank you for choosing {{ $companyName }}.
    </div>
</body>
</html>
