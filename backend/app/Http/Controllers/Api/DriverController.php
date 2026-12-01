<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingPassenger;
use App\Models\Schedule;
use App\Models\TripUpdate;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DriverController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->with('assignedVehicle')->firstOrFail();
        $today = now()->format('Y-m-d');

        $todayTrips = Schedule::with(['route', 'vehicle', 'bookings' => fn ($q) => $q->where('booking_status', '!=', 'cancelled')])
            ->where('driver_id', $driver->id)
            ->where('departure_date', $today)
            ->orderBy('departure_time')
            ->get();

        $upcomingCount = Schedule::where('driver_id', $driver->id)
            ->where('departure_date', '>', $today)
            ->whereIn('status', ['scheduled', 'boarding'])
            ->count();

        $completedCount = Schedule::where('driver_id', $driver->id)
            ->where('status', 'completed')
            ->count();

        return response()->json([
            'driver' => $driver,
            'stats' => [
                'today_trips_count' => $todayTrips->count(),
                'upcoming_count' => $upcomingCount,
                'completed_count' => $completedCount,
            ],
            'today_trips' => $todayTrips,
        ]);
    }

    public function trips(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $filter = $request->query('filter', 'upcoming');
        $today = now()->format('Y-m-d');

        $query = Schedule::with(['route.stops', 'vehicle', 'bookings' => fn ($q) => $q->where('booking_status', '!=', 'cancelled')])
            ->where('driver_id', $driver->id);

        if ($filter === 'today') {
            $query->where('departure_date', $today);
        } elseif ($filter === 'completed') {
            $query->where('status', 'completed');
        } else {
            $query->where('departure_date', '>=', $today)->whereIn('status', ['scheduled', 'boarding', 'started']);
        }

        return response()->json([
            'trips' => $query->orderBy('departure_date')->orderBy('departure_time')->get(),
        ]);
    }

    public function tripDetail(Request $request, int $id): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $schedule = Schedule::with([
            'route.stops' => fn ($q) => $q->orderBy('stop_order'),
            'vehicle.seats',
            'scheduleSeats',
            'bookings' => fn ($q) => $q->where('booking_status', '!=', 'cancelled')->with(['passengers', 'seats', 'latestPayment']),
            'tripUpdates',
        ])
            ->where('driver_id', $driver->id)
            ->findOrFail($id);

        return response()->json(['trip' => $schedule]);
    }

    public function verifyQr(Request $request, int $scheduleId): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $schedule = Schedule::where('driver_id', $driver->id)->findOrFail($scheduleId);

        $data = $request->validate([
            'code' => ['required', 'string'], // PNR or JSON QR payload or qr_token
            'mark_boarded' => ['nullable', 'boolean'],
        ]);

        $raw = trim($data['code']);
        $pnr = $raw;
        $token = null;

        if (str_starts_with($raw, '{')) {
            $decoded = json_decode($raw, true);
            $pnr = $decoded['pnr'] ?? $raw;
            $token = $decoded['token'] ?? null;
        }

        $booking = Booking::with(['passengers', 'seats'])
            ->where('schedule_id', $schedule->id)
            ->where(function ($q) use ($pnr, $token) {
                $q->where('pnr', strtoupper($pnr));
                if ($token) {
                    $q->orWhere('qr_token', $token);
                }
            })
            ->first();

        if (!$booking) {
            return response()->json(['verified' => false, 'message' => 'Ticket not found on this assigned trip.'], 404);
        }

        if ($booking->booking_status === 'cancelled') {
            return response()->json(['verified' => false, 'message' => 'This booking was cancelled.'], 422);
        }

        if (!empty($data['mark_boarded'])) {
            $booking->update(['booking_status' => 'boarded']);
            $booking->passengers()->update(['boarding_status' => 'boarded']);
            if ($booking->payment_method === 'cash' && $booking->payment_status === 'pending') {
                $booking->update(['payment_status' => 'paid']);
                $booking->latestPayment?->update(['status' => 'collected_cash', 'paid_at' => now()]);
            }
        }

        return response()->json([
            'verified' => true,
            'booking' => $booking->fresh(['passengers', 'seats', 'latestPayment']),
            'message' => 'Ticket verified for seats: ' . $booking->seats->pluck('seat_code')->implode(', '),
        ]);
    }

    public function updatePassengerBoarding(Request $request, int $scheduleId, int $passengerId): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $schedule = Schedule::where('driver_id', $driver->id)->findOrFail($scheduleId);

        $data = $request->validate([
            'boarding_status' => ['required', 'in:pending,boarded,no_show'],
            'collect_cash' => ['nullable', 'boolean'],
        ]);

        $passenger = BookingPassenger::whereHas('booking', fn ($q) => $q->where('schedule_id', $schedule->id))
            ->findOrFail($passengerId);

        $passenger->update(['boarding_status' => $data['boarding_status']]);

        $booking = $passenger->booking;
        if ($data['boarding_status'] === 'boarded') {
            $booking->update(['booking_status' => 'boarded']);
        } elseif ($data['boarding_status'] === 'no_show') {
            $allNoShow = $booking->passengers()->where('boarding_status', '!=', 'no_show')->doesntExist();
            if ($allNoShow) {
                $booking->update(['booking_status' => 'no_show']);
            }
        }

        if (!empty($data['collect_cash']) && $booking->payment_method === 'cash') {
            $booking->update(['payment_status' => 'paid']);
            $booking->latestPayment?->update(['status' => 'collected_cash', 'paid_at' => now()]);
        }

        return response()->json([
            'message' => 'Passenger status updated.',
            'passenger' => $passenger->fresh(),
            'booking' => $booking->fresh(['passengers', 'latestPayment']),
        ]);
    }

    public function updateTripStatus(Request $request, int $id, NotificationService $notifications): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $schedule = Schedule::with('bookings')->where('driver_id', $driver->id)->findOrFail($id);

        $data = $request->validate([
            'status' => ['required', 'in:boarding,started,completed'],
            'message' => ['nullable', 'string', 'max:300'],
        ]);

        $allowedTransitions = [
            'scheduled' => ['boarding'],
            'boarding' => ['started'],
            'started' => ['completed'],
        ];

        $current = $schedule->status;
        if (!in_array($data['status'], $allowedTransitions[$current] ?? [], true)) {
            return response()->json([
                'message' => "Invalid transition from {$current} to {$data['status']}. Follow Scheduled -> Boarding -> Started -> Completed.",
            ], 422);
        }

        DB::transaction(function () use ($schedule, $driver, $data, $notifications) {
            $schedule->update(['status' => $data['status']]);

            TripUpdate::create([
                'schedule_id' => $schedule->id,
                'driver_id' => $driver->id,
                'status' => $data['status'],
                'message' => $data['message'] ?? ('Trip status updated to ' . ucfirst($data['status']) . ' by driver.'),
            ]);

            if ($data['status'] === 'completed') {
                foreach ($schedule->bookings()->whereIn('booking_status', ['confirmed', 'boarded'])->get() as $booking) {
                    $booking->update(['booking_status' => 'completed']);
                    $notifications->sendBookingNotification($booking, 'trip_completed');
                }
            }

            AuditLogger::log('driver.trip_status', 'Schedule', $schedule->id, ['status' => $schedule->status], ['status' => $data['status']], auth()->id());
        });

        return response()->json([
            'message' => 'Trip status updated to ' . ucfirst($data['status']),
            'trip' => $schedule->fresh(['tripUpdates']),
        ]);
    }

    public function reportIssue(Request $request, int $id): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $schedule = Schedule::where('driver_id', $driver->id)->findOrFail($id);

        $data = $request->validate([
            'issue_type' => ['required', 'string', 'max:64'],
            'message' => ['required', 'string', 'min:5', 'max:500'],
        ]);

        $update = TripUpdate::create([
            'schedule_id' => $schedule->id,
            'driver_id' => $driver->id,
            'status' => $schedule->status,
            'issue_type' => $data['issue_type'],
            'message' => $data['message'],
        ]);

        AuditLogger::log('driver.issue_reported', 'Schedule', $schedule->id, null, $data, auth()->id(), $request);

        return response()->json(['message' => 'Issue reported to dispatch.', 'update' => $update], 201);
    }
}
