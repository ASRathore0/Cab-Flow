<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\ScheduleSeat;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BookingManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Booking::with([
            'schedule.route',
            'schedule.vehicle',
            'schedule.driver',
            'seats',
            'passengers',
            'latestPayment',
            'cancellation.refund',
        ]);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('pnr', 'like', "%{$search}%")
                    ->orWhere('contact_name', 'like', "%{$search}%")
                    ->orWhere('contact_phone', 'like', "%{$search}%");
            });
        }
        if ($status = $request->query('booking_status')) {
            $query->where('booking_status', $status);
        }
        if ($paymentStatus = $request->query('payment_status')) {
            $query->where('payment_status', $paymentStatus);
        }
        if ($date = $request->query('date')) {
            $query->whereHas('schedule', fn ($q) => $q->where('departure_date', $date));
        }

        return response()->json($query->latest()->paginate(20));
    }

    public function updateStatus(Request $request, int $id, NotificationService $notifications): JsonResponse
    {
        $booking = Booking::with('latestPayment')->findOrFail($id);
        $data = $request->validate([
            'booking_status' => ['sometimes', 'in:pending,confirmed,boarded,completed,cancelled,no_show'],
            'payment_status' => ['sometimes', 'in:pending,paid,failed,refunded,partially_refunded'],
        ]);

        $old = $booking->only(['booking_status', 'payment_status']);

        DB::transaction(function () use ($booking, $data) {
            $booking->update($data);

            if (($data['booking_status'] ?? null) === 'confirmed') {
                $booking->update(['confirmed_at' => $booking->confirmed_at ?? now()]);
                ScheduleSeat::where('booking_id', $booking->id)->update(['status' => 'booked', 'locked_until' => null]);
            }

            if (($data['booking_status'] ?? null) === 'cancelled') {
                $booking->update(['cancelled_at' => now()]);
                ScheduleSeat::where('booking_id', $booking->id)->update([
                    'status' => 'available',
                    'booking_id' => null,
                    'locked_by_token' => null,
                    'locked_until' => null,
                ]);
            }

            if (($data['payment_status'] ?? null) === 'paid' && $booking->latestPayment) {
                $booking->latestPayment->update([
                    'status' => $booking->payment_method === 'cash' ? 'collected_cash' : 'captured',
                    'paid_at' => now(),
                ]);
            }
        });

        AuditLogger::log('admin.booking_updated', 'Booking', $booking->id, $old, $data);

        if (($data['booking_status'] ?? null) === 'confirmed') {
            $notifications->sendBookingNotification($booking->fresh(), 'booking_confirmed');
        }

        return response()->json(['booking' => $booking->fresh(['schedule.route', 'seats', 'passengers', 'latestPayment'])]);
    }

    public function resendConfirmation(int $id, NotificationService $notifications): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $logs = $notifications->sendBookingNotification($booking, 'booking_confirmed');
        return response()->json(['message' => 'Confirmation notification triggered.', 'logs' => $logs]);
    }

    public function payments(Request $request): JsonResponse
    {
        $query = Payment::with('booking:id,pnr,contact_name,contact_phone,total_amount,booking_status');
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        return response()->json($query->latest()->paginate(25));
    }

    public function refunds(): JsonResponse
    {
        return response()->json(
            Refund::with(['booking:id,pnr,contact_name,contact_phone,payment_method,total_amount', 'cancellation'])
                ->latest()
                ->paginate(25)
        );
    }

    public function processRefund(Request $request, int $refundId, RazorpayService $razorpay, NotificationService $notifications): JsonResponse
    {
        $refund = Refund::with(['booking', 'payment'])->findOrFail($refundId);
        $data = $request->validate([
            'action' => ['required', 'in:gateway_refund,mark_manual_processed,mark_failed'],
            'reference_id' => ['nullable', 'string', 'max:80'],
        ]);

        if ($refund->status === 'processed') {
            return response()->json(['message' => 'Refund already processed.'], 422);
        }

        if ($data['action'] === 'gateway_refund') {
            $payment = $refund->payment;
            if (!$payment || !$payment->razorpay_payment_id) {
                return response()->json(['message' => 'No Razorpay payment ID linked to this refund.'], 422);
            }
            if (!$razorpay->isConfigured()) {
                return response()->json(['message' => 'Razorpay API credentials are not configured; cannot run live gateway refund.'], 503);
            }
            $resp = $razorpay->initiateRefund($payment->razorpay_payment_id, (float) $refund->amount, ['pnr' => $refund->booking->pnr]);
            $refund->update([
                'gateway_refund_id' => $resp['id'] ?? null,
                'status' => ($resp['status'] ?? '') === 'processed' ? 'processed' : 'initiated',
                'gateway_response' => $resp,
                'processed_at' => ($resp['status'] ?? '') === 'processed' ? now() : null,
            ]);
            $refund->booking->update(['payment_status' => 'refunded']);
        } elseif ($data['action'] === 'mark_manual_processed') {
            if (empty($data['reference_id'])) {
                return response()->json(['message' => 'Provide bank/UPI reference ID to verify manual refund completion.'], 422);
            }
            $refund->update([
                'gateway_refund_id' => $data['reference_id'],
                'status' => 'processed',
                'gateway_response' => ['manual_reference' => $data['reference_id'], 'verified_by' => auth()->id()],
                'processed_at' => now(),
            ]);
            $refund->booking->update(['payment_status' => 'refunded']);
        } else {
            $refund->update(['status' => 'failed']);
        }

        AuditLogger::log('admin.refund_updated', 'Refund', $refund->id, null, $refund->fresh()->toArray());
        $notifications->sendBookingNotification($refund->booking, 'refund_updated');

        return response()->json(['refund' => $refund->fresh()]);
    }
}
