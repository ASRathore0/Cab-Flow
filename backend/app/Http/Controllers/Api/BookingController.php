<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingPassenger;
use App\Models\BookingSeat;
use App\Models\Cancellation;
use App\Models\Customer;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\RouteStop;
use App\Models\Schedule;
use App\Models\ScheduleSeat;
use App\Models\Setting;
use App\Services\AuditLogger;
use App\Services\BookingPricingService;
use App\Services\NotificationService;
use App\Services\RazorpayService;
use App\Services\SeatLockService;
use App\Services\TicketPdfService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class BookingController extends Controller
{
    public function store(
        Request $request,
        SeatLockService $seatLocks,
        BookingPricingService $pricing,
        NotificationService $notifications
    ): JsonResponse {
        // Optional bearer auth (works for logged-in users AND guest checkout when enabled)
        $user = $this->resolveOptionalUser($request);
        $allowGuest = (bool) Setting::getValue('allow_guest_booking', true);

        if (!$user && !$allowGuest) {
            return response()->json(['message' => 'Please login to create a booking.'], 401);
        }

        $data = $request->validate([
            'schedule_id' => ['required', 'exists:schedules,id'],
            'pickup_stop_id' => ['required', 'exists:route_stops,id'],
            'drop_stop_id' => ['required', 'exists:route_stops,id'],
            'seat_codes' => ['required', 'array', 'min:1', 'max:6'],
            'seat_codes.*' => ['required', 'string', 'max:16'],
            'lock_token' => ['nullable', 'string', 'max:80'],
            'contact_name' => ['required', 'string', 'max:120'],
            'contact_phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'contact_email' => ['nullable', 'email', 'max:150'],
            'special_instructions' => ['nullable', 'string', 'max:500'],
            'promo_code' => ['nullable', 'string', 'max:32'],
            'payment_method' => ['required', 'in:razorpay,cash'],
            'passengers' => ['required', 'array', 'min:1'],
            'passengers.*.seat_code' => ['required', 'string'],
            'passengers.*.full_name' => ['required', 'string', 'max:120'],
            'passengers.*.age' => ['nullable', 'integer', 'min:1', 'max:110'],
            'passengers.*.gender' => ['nullable', 'in:male,female,other'],
            'passengers.*.phone' => ['nullable', 'string', 'max:20'],
        ]);

        if ($data['payment_method'] === 'cash' && !(bool) Setting::getValue('allow_cash_payment', true)) {
            return response()->json(['message' => 'Cash payment to driver is currently disabled by admin.'], 422);
        }

        $seatCodes = array_values(array_unique($data['seat_codes']));
        if (count($data['passengers']) !== count($seatCodes)) {
            return response()->json(['message' => 'Passenger details must match the selected seat count.'], 422);
        }

        $schedule = Schedule::with(['route', 'vehicle.seats'])->findOrFail($data['schedule_id']);
        if ($schedule->booking_closed || in_array($schedule->status, ['cancelled', 'completed'], true)) {
            return response()->json(['message' => 'This trip is closed for booking.'], 422);
        }

        $pickupStop = RouteStop::findOrFail($data['pickup_stop_id']);
        $dropStop = RouteStop::findOrFail($data['drop_stop_id']);
        if ($pickupStop->route_id !== $schedule->route_id || $dropStop->route_id !== $schedule->route_id || $pickupStop->stop_order >= $dropStop->stop_order) {
            return response()->json(['message' => 'Pickup stop must precede drop stop on this route.'], 422);
        }

        $quote = $pricing->calculateFare($schedule, $pickupStop, $dropStop, count($seatCodes), $data['promo_code'] ?? null);
        $extraFare = (float) $schedule->vehicle->seats->whereIn('seat_code', $seatCodes)->sum('extra_fare');
        $quote['subtotal'] = round($quote['subtotal'] + $extraFare, 2);
        $quote['total_amount'] = round($quote['total_amount'] + $extraFare, 2);

        try {
            $booking = DB::transaction(function () use ($data, $seatCodes, $schedule, $pickupStop, $dropStop, $quote, $user, $seatLocks) {
                $seatLocks->ensureScheduleSeats($schedule);
                $seatLocks->releaseExpiredLocks($schedule->id);

                $lockedSeats = ScheduleSeat::where('schedule_id', $schedule->id)
                    ->whereIn('seat_code', $seatCodes)
                    ->lockForUpdate()
                    ->get();

                if ($lockedSeats->count() !== count($seatCodes)) {
                    throw new \RuntimeException('Selected seats are invalid.');
                }

                $token = $data['lock_token'] ?? null;
                foreach ($lockedSeats as $sSeat) {
                    $owned = $sSeat->status === 'locked' && $token && $sSeat->locked_by_token === $token;
                    if ($sSeat->status !== 'available' && !$owned) {
                        throw new \RuntimeException("Seat {$sSeat->seat_code} has already been reserved or booked.");
                    }
                }

                $customer = $user?->customer ?: Customer::firstOrCreate(
                    ['phone' => $data['contact_phone']],
                    [
                        'user_id' => $user?->id,
                        'full_name' => $data['contact_name'],
                        'email' => $data['contact_email'] ?? null,
                        'referral_code' => strtoupper(Str::random(8)),
                    ]
                );

                $isCash = $data['payment_method'] === 'cash';
                $pnr = 'CF' . now()->format('ymd') . strtoupper(Str::random(4));
                while (Booking::where('pnr', $pnr)->exists()) {
                    $pnr = 'CF' . now()->format('ymd') . strtoupper(Str::random(4));
                }

                $booking = Booking::create([
                    'pnr' => $pnr,
                    'customer_id' => $customer->id,
                    'user_id' => $user?->id,
                    'schedule_id' => $schedule->id,
                    'pickup_stop_id' => $pickupStop->id,
                    'drop_stop_id' => $dropStop->id,
                    'pickup_name' => $pickupStop->stop_name,
                    'drop_name' => $dropStop->stop_name,
                    'contact_name' => $data['contact_name'],
                    'contact_phone' => $data['contact_phone'],
                    'contact_email' => $data['contact_email'] ?? null,
                    'passenger_count' => count($seatCodes),
                    'fare_per_seat' => $quote['fare_per_seat'],
                    'subtotal' => $quote['subtotal'],
                    'tax_amount' => $quote['tax_amount'],
                    'discount_amount' => $quote['discount_amount'],
                    'total_amount' => $quote['total_amount'],
                    'promo_code' => $quote['promo_code'],
                    'payment_method' => $data['payment_method'],
                    'payment_status' => 'pending',
                    'booking_status' => $isCash ? 'confirmed' : 'pending',
                    'special_instructions' => $data['special_instructions'] ?? null,
                    'qr_token' => hash('sha256', $pnr . '|' . Str::random(24)),
                    'confirmed_at' => $isCash ? now() : null,
                ]);

                $seatMapByCode = $schedule->vehicle->seats->keyBy('seat_code');

                foreach ($lockedSeats as $sSeat) {
                    $seatExtra = (float) ($seatMapByCode[$sSeat->seat_code]?->extra_fare ?? 0);
                    $sSeat->update([
                        'status' => $isCash ? 'booked' : 'locked',
                        'booking_id' => $booking->id,
                        'locked_by_token' => $isCash ? null : ($token ?: Str::uuid()),
                        'locked_until' => $isCash ? null : now()->addMinutes(10),
                    ]);

                    BookingSeat::create([
                        'booking_id' => $booking->id,
                        'schedule_seat_id' => $sSeat->id,
                        'seat_code' => $sSeat->seat_code,
                        'fare' => $quote['fare_per_seat'] + $seatExtra,
                    ]);
                }

                foreach ($data['passengers'] as $passenger) {
                    BookingPassenger::create([
                        'booking_id' => $booking->id,
                        'seat_code' => $passenger['seat_code'],
                        'full_name' => $passenger['full_name'],
                        'age' => $passenger['age'] ?? null,
                        'gender' => $passenger['gender'] ?? null,
                        'phone' => $passenger['phone'] ?? $data['contact_phone'],
                    ]);
                }

                Payment::create([
                    'booking_id' => $booking->id,
                    'gateway' => $data['payment_method'],
                    'amount' => $quote['total_amount'],
                    'currency' => 'INR',
                    'status' => $isCash ? 'pending_cash' : 'created',
                ]);

                return $booking;
            });
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 409);
        }

        if ($booking->booking_status === 'confirmed') {
            $notifications->sendBookingNotification($booking, 'booking_confirmed');
        }

        $booking->load(['schedule.route', 'schedule.vehicle', 'schedule.driver', 'passengers', 'seats', 'latestPayment']);

        return response()->json([
            'booking' => $booking,
            'message' => $booking->booking_status === 'confirmed'
                ? 'Booking confirmed! Pay cash directly to the driver upon boarding.'
                : 'Booking created. Complete Razorpay payment to confirm your seats.',
        ], 201);
    }

    public function createRazorpayOrder(int $id, RazorpayService $razorpay): JsonResponse
    {
        $booking = Booking::with('latestPayment')->findOrFail($id);

        if ($booking->payment_status === 'paid') {
            return response()->json(['message' => 'This booking is already paid.'], 422);
        }

        if (!$razorpay->isConfigured()) {
            return response()->json([
                'message' => 'Razorpay gateway keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server. Use Pay Cash to Driver or configure Razorpay keys in backend/.env.',
                'configured' => false,
            ], 503);
        }

        try {
            $order = $razorpay->createOrder((float) $booking->total_amount, $booking->pnr, [
                'booking_id' => (string) $booking->id,
                'pnr' => $booking->pnr,
            ]);

            $payment = $booking->latestPayment ?? Payment::create([
                'booking_id' => $booking->id,
                'gateway' => 'razorpay',
                'amount' => $booking->total_amount,
                'currency' => 'INR',
                'status' => 'created',
            ]);

            $payment->update([
                'razorpay_order_id' => $order['id'],
                'raw_payload' => $order,
            ]);

            return response()->json([
                'configured' => true,
                'key_id' => $razorpay->getKeyId(),
                'order_id' => $order['id'],
                'amount' => $order['amount'],
                'currency' => $order['currency'],
                'booking_id' => $booking->id,
                'pnr' => $booking->pnr,
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function verifyRazorpayPayment(
        Request $request,
        int $id,
        RazorpayService $razorpay,
        NotificationService $notifications
    ): JsonResponse {
        $data = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        $booking = Booking::with('latestPayment')->findOrFail($id);

        if (!$razorpay->verifyPaymentSignature(
            $data['razorpay_order_id'],
            $data['razorpay_payment_id'],
            $data['razorpay_signature']
        )) {
            return response()->json(['message' => 'Payment signature verification failed.'], 400);
        }

        DB::transaction(function () use ($booking, $data) {
            $payment = Payment::where('booking_id', $booking->id)
                ->where('razorpay_order_id', $data['razorpay_order_id'])
                ->lockForUpdate()
                ->firstOrFail();

            $payment->update([
                'razorpay_payment_id' => $data['razorpay_payment_id'],
                'razorpay_signature' => $data['razorpay_signature'],
                'status' => 'captured',
                'paid_at' => now(),
            ]);

            $booking->update([
                'payment_status' => 'paid',
                'booking_status' => 'confirmed',
                'confirmed_at' => now(),
            ]);

            ScheduleSeat::where('booking_id', $booking->id)->update([
                'status' => 'booked',
                'locked_by_token' => null,
                'locked_until' => null,
            ]);
        });

        $notifications->sendBookingNotification($booking->fresh(), 'booking_confirmed');
        $notifications->sendBookingNotification($booking->fresh(), 'payment_confirmed');

        return response()->json([
            'message' => 'Payment verified and booking confirmed.',
            'booking' => $booking->fresh(['schedule.route', 'schedule.vehicle', 'schedule.driver', 'passengers', 'seats', 'latestPayment']),
        ]);
    }

    public function razorpayWebhook(Request $request, RazorpayService $razorpay, NotificationService $notifications): JsonResponse
    {
        $signature = $request->header('X-Razorpay-Signature', '');
        $payload = $request->getContent();

        if (!$razorpay->verifyWebhookSignature($payload, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 400);
        }

        $event = $request->input('event');
        $entity = $request->input('payload.payment.entity', []);
        $orderId = $entity['order_id'] ?? null;

        if ($event === 'payment.captured' && $orderId) {
            $payment = Payment::where('razorpay_order_id', $orderId)->first();
            if ($payment && $payment->status !== 'captured') {
                DB::transaction(function () use ($payment, $entity) {
                    $payment->update([
                        'razorpay_payment_id' => $entity['id'] ?? $payment->razorpay_payment_id,
                        'status' => 'captured',
                        'paid_at' => now(),
                        'raw_payload' => $entity,
                    ]);
                    $payment->booking->update([
                        'payment_status' => 'paid',
                        'booking_status' => 'confirmed',
                        'confirmed_at' => now(),
                    ]);
                    ScheduleSeat::where('booking_id', $payment->booking_id)->update([
                        'status' => 'booked',
                        'locked_by_token' => null,
                        'locked_until' => null,
                    ]);
                });
                $notifications->sendBookingNotification($payment->booking->fresh(), 'booking_confirmed');
            }
        }

        return response()->json(['status' => 'ok']);
    }

    public function lookupBooking(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pnr' => ['required', 'string', 'max:24'],
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
        ]);

        $booking = Booking::with([
            'schedule.route.stops' => fn ($q) => $q->orderBy('stop_order'),
            'schedule.vehicle',
            'schedule.driver:id,full_name,phone,rating',
            'schedule.tripUpdates',
            'passengers',
            'seats',
            'latestPayment',
            'cancellation.refund',
        ])
            ->where('pnr', strtoupper(trim($data['pnr'])))
            ->where('contact_phone', trim($data['phone']))
            ->first();

        if (!$booking) {
            return response()->json(['message' => 'No booking found matching this PNR and mobile number.'], 404);
        }

        return response()->json(['booking' => $booking]);
    }

    public function show(Request $request, string $idOrPnr): JsonResponse
    {
        $user = $this->resolveOptionalUser($request);
        $phone = $request->query('phone');

        $query = Booking::with([
            'schedule.route.stops' => fn ($q) => $q->orderBy('stop_order'),
            'schedule.vehicle',
            'schedule.driver:id,full_name,phone,rating',
            'schedule.tripUpdates',
            'passengers',
            'seats',
            'latestPayment',
            'cancellation.refund',
        ]);

        $booking = is_numeric($idOrPnr)
            ? $query->where('id', (int) $idOrPnr)->first()
            : $query->where('pnr', strtoupper($idOrPnr))->first();

        if (!$booking) {
            return response()->json(['message' => 'Booking not found.'], 404);
        }

        // Authorization check: admin/dispatcher, owning user, or matching phone lookup
        $isAdmin = $user && $user->hasRole(['admin', 'dispatcher']);
        $isOwner = $user && ($booking->user_id === $user->id || $booking->contact_phone === $user->phone);
        $isPhoneVerified = $phone && $booking->contact_phone === $phone;

        if (!$isAdmin && !$isOwner && !$isPhoneVerified) {
            // Allow immediate confirmation view when matching qr_token query param is passed
            if ($request->query('token') !== $booking->qr_token) {
                return response()->json(['message' => 'Verify your mobile number to view this booking.'], 403);
            }
        }

        return response()->json(['booking' => $booking]);
    }

    public function downloadTicketPdf(Request $request, string $idOrPnr, TicketPdfService $pdfService)
    {
        $user = $this->resolveOptionalUser($request);
        $phone = $request->query('phone');
        $qrToken = $request->query('token');

        $booking = is_numeric($idOrPnr)
            ? Booking::findOrFail((int) $idOrPnr)
            : Booking::where('pnr', strtoupper($idOrPnr))->firstOrFail();

        $isAdmin = $user && $user->hasRole(['admin', 'dispatcher', 'driver']);
        $isOwner = $user && ($booking->user_id === $user->id || $booking->contact_phone === $user->phone);
        $isPhoneMatch = $phone && $booking->contact_phone === $phone;
        $isTokenMatch = $qrToken && hash_equals($booking->qr_token, $qrToken);

        if (!$isAdmin && !$isOwner && !$isPhoneMatch && !$isTokenMatch) {
            return response()->json(['message' => 'Unauthorized ticket download.'], 403);
        }

        $pdf = $pdfService->renderPdf($booking);
        return $pdf->download("CabFlow-Ticket-{$booking->pnr}.pdf");
    }

    public function requestCancellation(
        Request $request,
        int $id,
        BookingPricingService $pricing,
        RazorpayService $razorpay,
        NotificationService $notifications
    ): JsonResponse {
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:4', 'max:400'],
            'phone' => ['nullable', 'string'],
        ]);

        $user = $this->resolveOptionalUser($request);
        $booking = Booking::with(['schedule', 'latestPayment', 'seats'])->findOrFail($id);

        $isAdmin = $user && $user->hasRole(['admin', 'dispatcher']);
        $isOwner = $user && ($booking->user_id === $user->id || $booking->contact_phone === $user->phone);
        $isPhoneMatch = !empty($data['phone']) && $booking->contact_phone === $data['phone'];

        if (!$isAdmin && !$isOwner && !$isPhoneMatch) {
            return response()->json(['message' => 'Unauthorized cancellation request.'], 403);
        }

        if (in_array($booking->booking_status, ['cancelled', 'completed'], true)) {
            return response()->json(['message' => "Cannot cancel a booking that is already {$booking->booking_status}."], 422);
        }

        $calc = $pricing->calculateCancellationRefund($booking);
        if (!$calc['eligible']) {
            return response()->json(['message' => $calc['reason']], 422);
        }

        $result = DB::transaction(function () use ($booking, $data, $calc, $user, $razorpay) {
            $cancellation = Cancellation::create([
                'booking_id' => $booking->id,
                'requested_by_user_id' => $user?->id,
                'reason' => $data['reason'],
                'cancellation_fee' => $calc['cancellation_fee'],
                'refund_amount' => $calc['refund_amount'],
                'status' => $calc['refund_amount'] > 0 ? 'approved' : 'processed',
                'approved_at' => now(),
            ]);

            $booking->update([
                'booking_status' => 'cancelled',
                'cancelled_at' => now(),
            ]);

            // Release seats immediately back into schedule availability
            ScheduleSeat::where('booking_id', $booking->id)->update([
                'status' => 'available',
                'booking_id' => null,
                'locked_by_token' => null,
                'locked_until' => null,
            ]);

            $refund = null;
            if ($calc['refund_amount'] > 0 && $booking->payment_status === 'paid') {
                $payment = $booking->latestPayment;
                $refundStatus = 'pending';
                $gatewayRefundId = null;
                $gatewayResp = ['note' => 'Pending Razorpay refund or manual admin verification'];

                if ($payment && $payment->gateway === 'razorpay' && $payment->razorpay_payment_id && $razorpay->isConfigured()) {
                    try {
                        $resp = $razorpay->initiateRefund($payment->razorpay_payment_id, $calc['refund_amount'], [
                            'pnr' => $booking->pnr,
                        ]);
                        $gatewayRefundId = $resp['id'] ?? null;
                        $gatewayResp = $resp;
                        $refundStatus = ($resp['status'] ?? '') === 'processed' ? 'processed' : 'initiated';
                    } catch (\Throwable $e) {
                        $refundStatus = 'pending';
                        $gatewayResp = ['error' => $e->getMessage()];
                    }
                }

                $refund = Refund::create([
                    'cancellation_id' => $cancellation->id,
                    'booking_id' => $booking->id,
                    'payment_id' => $payment?->id,
                    'gateway_refund_id' => $gatewayRefundId,
                    'amount' => $calc['refund_amount'],
                    'status' => $refundStatus,
                    'gateway_response' => $gatewayResp,
                    'processed_at' => $refundStatus === 'processed' ? now() : null,
                ]);
            }

            AuditLogger::log('booking.cancelled', 'Booking', $booking->id, null, [
                'reason' => $data['reason'],
                'refund_amount' => $calc['refund_amount'],
            ], $user?->id);

            return ['cancellation' => $cancellation, 'refund' => $refund];
        });

        $notifications->sendBookingNotification($booking->fresh(), 'booking_cancelled');

        return response()->json([
            'message' => 'Booking cancelled and seats released back to inventory.',
            'cancellation' => $result['cancellation'],
            'refund' => $result['refund'],
            'booking' => $booking->fresh(['cancellation.refund', 'seats']),
        ]);
    }

    private function resolveOptionalUser(Request $request)
    {
        if ($request->user()) {
            return $request->user();
        }
        $bearer = $request->bearerToken();
        if (!$bearer) {
            return null;
        }
        $accessToken = PersonalAccessToken::findToken($bearer);
        return $accessToken?->tokenable;
    }
}
