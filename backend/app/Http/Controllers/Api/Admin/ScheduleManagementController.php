<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\DriverAssignment;
use App\Models\Schedule;
use App\Models\Vehicle;
use App\Services\AuditLogger;
use App\Services\SeatLockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ScheduleManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Schedule::with(['route', 'vehicle', 'driver'])
            ->withCount([
                'scheduleSeats as available_seats_count' => fn ($q) => $q->where('status', 'available'),
                'scheduleSeats as booked_seats_count' => fn ($q) => $q->where('status', 'booked'),
            ]);

        if ($request->filled('date')) {
            $query->where('departure_date', $request->query('date'));
        }
        if ($request->filled('route_id')) {
            $query->where('route_id', $request->query('route_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        return response()->json($query->orderBy('departure_date')->orderBy('departure_time')->paginate(25));
    }

    public function store(Request $request, SeatLockService $seatLocks): JsonResponse
    {
        $data = $request->validate([
            'route_id' => ['required', 'exists:routes,id'],
            'vehicle_id' => ['required', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'exists:drivers,id'],
            'departure_date' => ['required', 'date'],
            'departure_time' => ['required', 'string'],
            'arrival_time' => ['nullable', 'string'],
            'fare_per_seat' => ['required', 'numeric', 'min:1'],
            'seat_capacity' => ['nullable', 'integer', 'min:1', 'max:20'],
            'is_recurring' => ['boolean'],
            'days_to_generate' => ['nullable', 'integer', 'min:1', 'max:30'],
            'notes' => ['nullable', 'string'],
        ]);

        $vehicle = Vehicle::findOrFail($data['vehicle_id']);
        $capacity = $data['seat_capacity'] ?? $vehicle->seat_capacity;
        $daysCount = !empty($data['is_recurring']) ? (int) ($data['days_to_generate'] ?? 7) : 1;
        $startDate = Carbon::parse($data['departure_date']);

        $created = DB::transaction(function () use ($data, $capacity, $daysCount, $startDate, $seatLocks) {
            $schedules = [];
            for ($i = 0; $i < $daysCount; $i++) {
                $date = $startDate->copy()->addDays($i)->format('Y-m-d');
                $schedule = Schedule::create([
                    'route_id' => $data['route_id'],
                    'vehicle_id' => $data['vehicle_id'],
                    'driver_id' => $data['driver_id'] ?? null,
                    'departure_date' => $date,
                    'departure_time' => $data['departure_time'],
                    'arrival_time' => $data['arrival_time'] ?? null,
                    'fare_per_seat' => $data['fare_per_seat'],
                    'seat_capacity' => $capacity,
                    'is_recurring' => (bool) ($data['is_recurring'] ?? false),
                    'status' => 'scheduled',
                    'notes' => $data['notes'] ?? null,
                ]);
                $seatLocks->ensureScheduleSeats($schedule);

                if (!empty($data['driver_id'])) {
                    DriverAssignment::create([
                        'schedule_id' => $schedule->id,
                        'driver_id' => $data['driver_id'],
                        'vehicle_id' => $data['vehicle_id'],
                        'assigned_by' => auth()->id(),
                    ]);
                }
                $schedules[] = $schedule->load(['route', 'vehicle', 'driver']);
            }
            AuditLogger::log('schedule.created', 'Schedule', $schedules[0]->id, null, ['count' => count($schedules)]);
            return $schedules;
        });

        return response()->json(['schedules' => $created, 'message' => count($created) . ' schedule(s) created.'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $schedule = Schedule::findOrFail($id);
        $data = $request->validate([
            'vehicle_id' => ['sometimes', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'exists:drivers,id'],
            'departure_date' => ['sometimes', 'date'],
            'departure_time' => ['sometimes', 'string'],
            'arrival_time' => ['nullable', 'string'],
            'fare_per_seat' => ['sometimes', 'numeric', 'min:1'],
            'seat_capacity' => ['sometimes', 'integer', 'min:1'],
            'booking_closed' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'in:scheduled,boarding,started,completed,cancelled'],
            'notes' => ['nullable', 'string'],
        ]);

        $old = $schedule->toArray();
        $schedule->update($data);

        if (array_key_exists('driver_id', $data) && $data['driver_id']) {
            DriverAssignment::where('schedule_id', $schedule->id)->where('status', 'active')->update(['status' => 'reassigned']);
            DriverAssignment::create([
                'schedule_id' => $schedule->id,
                'driver_id' => $data['driver_id'],
                'vehicle_id' => $schedule->vehicle_id,
                'assigned_by' => auth()->id(),
            ]);
        }

        AuditLogger::log('schedule.updated', 'Schedule', $schedule->id, $old, $schedule->fresh()->toArray());
        return response()->json(['schedule' => $schedule->fresh(['route', 'vehicle', 'driver'])]);
    }
}
