<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Review;
use App\Models\Route;
use App\Models\RouteStop;
use App\Models\Schedule;
use App\Models\Setting;
use App\Models\Vehicle;
use App\Services\BookingPricingService;
use App\Services\SeatLockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicTripController extends Controller
{
    public function homeMeta(): JsonResponse
    {
        $routes = Route::with(['stops' => fn ($q) => $q->orderBy('stop_order')])
            ->where('is_active', true)
            ->get();

        $allStops = RouteStop::whereHas('route', fn ($q) => $q->where('is_active', true))
            ->select('stop_name', 'city', 'landmark', 'latitude', 'longitude')
            ->distinct()
            ->orderBy('stop_name')
            ->get()
            ->unique('stop_name')
            ->values();

        $reviews = Review::with('route:id,name')
            ->where('is_approved', true)
            ->latest()
            ->limit(6)
            ->get();

        $settings = Setting::whereIn('key', [
            'company_name',
            'support_phone',
            'support_whatsapp',
            'support_email',
            'office_address',
            'allow_guest_booking',
            'allow_cash_payment',
            'seat_hold_minutes',
            'free_cancellation_hours',
            'cancellation_fee_percent',
            'late_cancellation_fee_percent',
        ])->get()->mapWithKeys(fn ($s) => [$s->key => Setting::getValue($s->key)]);

        $vehicles = Vehicle::where('status', 'active')
            ->withMin(['schedules' => fn ($q) => $q->where('departure_date', '>=', now()->format('Y-m-d'))->whereIn('status', ['scheduled', 'boarding'])], 'fare_per_seat')
            ->get();

        return response()->json([
            'routes' => $routes,
            'stops' => $allStops,
            'vehicles' => $vehicles,
            'reviews' => $reviews,
            'settings' => $settings,
            'google_maps_configured' => !empty(config('services.google_maps.api_key')),
            'google_maps_api_key' => config('services.google_maps.api_key') ?: null,
        ]);
    }

    public function searchTrips(Request $request, SeatLockService $seatLocks): JsonResponse
    {
        $seatLocks->releaseExpiredLocks();

        $from = trim((string) $request->query('from', ''));
        $to = trim((string) $request->query('to', ''));
        $date = $request->query('date', now()->format('Y-m-d'));
        $passengers = max(1, (int) $request->query('passengers', 1));
        $timeSlot = $request->query('time_slot'); // morning, afternoon, evening
        $vehicleType = $request->query('vehicle_type');
        $maxFare = $request->query('max_fare');
        $sort = $request->query('sort', 'departure_asc');

        $query = Schedule::with([
            'route.stops' => fn ($q) => $q->orderBy('stop_order'),
            'vehicle.seats',
            'driver:id,full_name,rating',
            'scheduleSeats',
        ])
            ->where('departure_date', $date)
            ->whereIn('status', ['scheduled', 'boarding'])
            ->where('booking_closed', false)
            ->whereHas('route', fn ($q) => $q->where('is_active', true));

        if ($vehicleType) {
            $query->whereHas('vehicle', fn ($q) => $q->where('vehicle_type', 'like', "%{$vehicleType}%"));
        }

        if ($maxFare) {
            $query->where('fare_per_seat', '<=', (float) $maxFare);
        }

        if ($timeSlot === 'morning') {
            $query->whereTime('departure_time', '<', '12:00:00');
        } elseif ($timeSlot === 'afternoon') {
            $query->whereTime('departure_time', '>=', '12:00:00')->whereTime('departure_time', '<', '17:00:00');
        } elseif ($timeSlot === 'evening') {
            $query->whereTime('departure_time', '>=', '17:00:00');
        }

        $schedules = $query->get();

        $results = $schedules->filter(function (Schedule $schedule) use ($from, $to, $passengers) {
            $stops = $schedule->route->stops;

            if ($from !== '' && $to !== '') {
                $fromStop = $stops->first(fn ($s) => stripos($s->stop_name, $from) !== false || stripos($s->city, $from) !== false);
                $toStop = $stops->last(fn ($s) => stripos($s->stop_name, $to) !== false || stripos($s->city, $to) !== false);
                if (!$fromStop || !$toStop || $fromStop->stop_order >= $toStop->stop_order) {
                    return false;
                }
            } elseif ($from !== '') {
                $fromStop = $stops->first(fn ($s) => stripos($s->stop_name, $from) !== false || stripos($s->city, $from) !== false);
                if (!$fromStop) {
                    return false;
                }
            } elseif ($to !== '') {
                $toStop = $stops->last(fn ($s) => stripos($s->stop_name, $to) !== false || stripos($s->city, $to) !== false);
                if (!$toStop) {
                    return false;
                }
            }

            $availableCount = $schedule->scheduleSeats->where('status', 'available')->count();
            return $availableCount >= $passengers;
        })->map(function (Schedule $schedule) use ($from, $to) {
            $availableCount = $schedule->scheduleSeats->where('status', 'available')->count();
            $stops = $schedule->route->stops;
            $matchedFrom = $from !== '' ? $stops->first(fn ($s) => stripos($s->stop_name, $from) !== false || stripos($s->city, $from) !== false) : $stops->first();
            $matchedTo = $to !== '' ? $stops->last(fn ($s) => stripos($s->stop_name, $to) !== false || stripos($s->city, $to) !== false) : $stops->last();

            return [
                'id' => $schedule->id,
                'departure_date' => $schedule->departure_date->format('Y-m-d'),
                'departure_time' => substr((string) $schedule->departure_time, 0, 5),
                'arrival_time' => $schedule->arrival_time ? substr((string) $schedule->arrival_time, 0, 5) : null,
                'fare_per_seat' => (float) $schedule->fare_per_seat,
                'seat_capacity' => $schedule->seat_capacity,
                'available_seats' => $availableCount,
                'status' => $schedule->status,
                'matched_pickup' => $matchedFrom,
                'matched_drop' => $matchedTo,
                'route' => $schedule->route,
                'vehicle' => $schedule->vehicle,
                'driver' => $schedule->driver,
            ];
        })->values();

        if ($sort === 'fare_asc') {
            $results = $results->sortBy('fare_per_seat')->values();
        } elseif ($sort === 'seats_desc') {
            $results = $results->sortByDesc('available_seats')->values();
        } else {
            $results = $results->sortBy('departure_time')->values();
        }

        return response()->json([
            'trips' => $results,
            'count' => $results->count(),
            'filters' => [
                'from' => $from,
                'to' => $to,
                'date' => $date,
                'passengers' => $passengers,
            ],
        ]);
    }

    public function showTrip(int $id, SeatLockService $seatLocks): JsonResponse
    {
        $seatLocks->releaseExpiredLocks($id);

        $schedule = Schedule::with([
            'route.stops' => fn ($q) => $q->orderBy('stop_order'),
            'vehicle.seats',
            'driver:id,full_name,phone,rating',
            'scheduleSeats.vehicleSeat',
        ])->findOrFail($id);

        $seatLocks->ensureScheduleSeats($schedule);
        $schedule->load('scheduleSeats.vehicleSeat');

        return response()->json([
            'trip' => [
                'id' => $schedule->id,
                'departure_date' => $schedule->departure_date->format('Y-m-d'),
                'departure_time' => substr((string) $schedule->departure_time, 0, 5),
                'arrival_time' => $schedule->arrival_time ? substr((string) $schedule->arrival_time, 0, 5) : null,
                'fare_per_seat' => (float) $schedule->fare_per_seat,
                'seat_capacity' => $schedule->seat_capacity,
                'available_seats' => $schedule->scheduleSeats->where('status', 'available')->count(),
                'status' => $schedule->status,
                'booking_closed' => $schedule->booking_closed,
                'route' => $schedule->route,
                'vehicle' => $schedule->vehicle,
                'driver' => $schedule->driver,
                'seats' => $this->formatSeatGrid($schedule),
                'hold_minutes' => (int) Setting::getValue('seat_hold_minutes', 5),
                'allow_cash_payment' => (bool) Setting::getValue('allow_cash_payment', true),
                'allow_guest_booking' => (bool) Setting::getValue('allow_guest_booking', true),
            ],
        ]);
    }

    public function getSeats(int $id, SeatLockService $seatLocks): JsonResponse
    {
        $seatLocks->releaseExpiredLocks($id);
        $schedule = Schedule::with(['vehicle', 'scheduleSeats.vehicleSeat'])->findOrFail($id);
        $seatLocks->ensureScheduleSeats($schedule);
        $schedule->load('scheduleSeats.vehicleSeat');

        return response()->json([
            'schedule_id' => $schedule->id,
            'seat_layout_config' => $schedule->vehicle->seat_layout_config,
            'hold_minutes' => (int) Setting::getValue('seat_hold_minutes', 5),
            'seats' => $this->formatSeatGrid($schedule),
        ]);
    }

    public function lockSeats(Request $request, int $id, SeatLockService $seatLocks): JsonResponse
    {
        $data = $request->validate([
            'seat_codes' => ['required', 'array', 'min:1', 'max:6'],
            'seat_codes.*' => ['required', 'string', 'max:16'],
            'lock_token' => ['nullable', 'string', 'max:80'],
        ]);

        $schedule = Schedule::findOrFail($id);
        if ($schedule->booking_closed || in_array($schedule->status, ['cancelled', 'completed'], true)) {
            return response()->json(['message' => 'Bookings are closed for this trip.'], 422);
        }

        try {
            $lock = $seatLocks->lockSeats($schedule, array_values(array_unique($data['seat_codes'])), $data['lock_token'] ?? null);
            return response()->json($lock);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 409);
        }
    }

    public function releaseSeats(Request $request, int $id, SeatLockService $seatLocks): JsonResponse
    {
        $data = $request->validate([
            'lock_token' => ['required', 'string', 'max:80'],
        ]);

        $released = $seatLocks->releaseByToken($id, $data['lock_token']);
        return response()->json(['released' => $released]);
    }

    public function quotePrice(Request $request, BookingPricingService $pricing): JsonResponse
    {
        $data = $request->validate([
            'schedule_id' => ['required', 'exists:schedules,id'],
            'pickup_stop_id' => ['required', 'exists:route_stops,id'],
            'drop_stop_id' => ['required', 'exists:route_stops,id'],
            'seat_codes' => ['required', 'array', 'min:1'],
            'seat_codes.*' => ['required', 'string'],
            'promo_code' => ['nullable', 'string', 'max:32'],
        ]);

        $schedule = Schedule::with('vehicle.seats')->findOrFail($data['schedule_id']);
        $pickup = RouteStop::findOrFail($data['pickup_stop_id']);
        $drop = RouteStop::findOrFail($data['drop_stop_id']);

        if ($pickup->route_id !== $schedule->route_id || $drop->route_id !== $schedule->route_id || $pickup->stop_order >= $drop->stop_order) {
            return response()->json(['message' => 'Invalid pickup and drop stop order for this route.'], 422);
        }

        $quote = $pricing->calculateFare($schedule, $pickup, $drop, count($data['seat_codes']), $data['promo_code'] ?? null);

        // Add any seat-specific extra fare (e.g. front co-driver window seat)
        $extraFare = (float) $schedule->vehicle->seats
            ->whereIn('seat_code', $data['seat_codes'])
            ->sum('extra_fare');

        $quote['seat_extra_fare'] = round($extraFare, 2);
        $quote['subtotal'] = round($quote['subtotal'] + $extraFare, 2);
        $quote['total_amount'] = round($quote['total_amount'] + $extraFare, 2);

        return response()->json($quote);
    }

    public function submitReview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'passenger_name' => ['required', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:80'],
            'route_id' => ['nullable', 'exists:routes,id'],
            'booking_id' => ['nullable', 'exists:bookings,id'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['required', 'string', 'min:10', 'max:600'],
        ]);

        $review = Review::create([
            'booking_id' => $data['booking_id'] ?? null,
            'customer_id' => $request->user()?->customer?->id,
            'route_id' => $data['route_id'] ?? null,
            'passenger_name' => $data['passenger_name'],
            'city' => $data['city'] ?? null,
            'rating' => $data['rating'],
            'comment' => $data['comment'],
            'is_approved' => true,
        ]);

        return response()->json(['review' => $review, 'message' => 'Thank you for your feedback!'], 201);
    }

    private function formatSeatGrid(Schedule $schedule): array
    {
        return $schedule->scheduleSeats
            ->sortBy(fn ($ss) => sprintf('%02d-%02d', $ss->vehicleSeat->row_index, $ss->vehicleSeat->col_index))
            ->values()
            ->map(fn ($ss) => [
                'id' => $ss->id,
                'seat_code' => $ss->seat_code,
                'seat_label' => $ss->vehicleSeat->seat_label,
                'row_index' => $ss->vehicleSeat->row_index,
                'col_index' => $ss->vehicleSeat->col_index,
                'seat_type' => $ss->vehicleSeat->seat_type,
                'is_bookable' => $ss->vehicleSeat->is_bookable,
                'extra_fare' => (float) $ss->vehicleSeat->extra_fare,
                'status' => $ss->status,
                'locked_until' => $ss->locked_until?->toIso8601String(),
                'locked_by_token' => $ss->locked_by_token,
            ])
            ->all();
    }
}
