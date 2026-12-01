<?php

namespace App\Services;

use App\Models\Schedule;
use App\Models\ScheduleSeat;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SeatLockService
{
    /**
     * Release expired seat reservations across a schedule (or all schedules).
     */
    public function releaseExpiredLocks(?int $scheduleId = null): int
    {
        $query = ScheduleSeat::where('status', 'locked')
            ->where('locked_until', '<', now());

        if ($scheduleId !== null) {
            $query->where('schedule_id', $scheduleId);
        }

        return $query->update([
            'status' => 'available',
            'locked_by_token' => null,
            'locked_until' => null,
        ]);
    }

    /**
     * Initialize schedule_seats from the vehicle's seat layout if missing.
     */
    public function ensureScheduleSeats(Schedule $schedule): void
    {
        if ($schedule->scheduleSeats()->exists()) {
            return;
        }

        $vehicleSeats = $schedule->vehicle()->with('seats')->first()?->seats ?? collect();
        foreach ($vehicleSeats as $vSeat) {
            ScheduleSeat::firstOrCreate(
                ['schedule_id' => $schedule->id, 'seat_code' => $vSeat->seat_code],
                [
                    'vehicle_seat_id' => $vSeat->id,
                    'status' => $vSeat->is_bookable ? 'available' : 'blocked',
                ]
            );
        }
    }

    /**
     * Lock selected seats atomically inside a DB transaction using row-level FOR UPDATE locks.
     */
    public function lockSeats(Schedule $schedule, array $seatCodes, ?string $existingToken = null): array
    {
        $holdMinutes = (int) Setting::getValue('seat_hold_minutes', config('app.seat_hold_minutes', 5));
        if ($holdMinutes < 1) {
            $holdMinutes = 5;
        }

        $token = $existingToken ?: (string) Str::uuid();
        $lockedUntil = Carbon::now()->addMinutes($holdMinutes);

        return DB::transaction(function () use ($schedule, $seatCodes, $token, $lockedUntil) {
            $this->ensureScheduleSeats($schedule);

            // Release previously expired locks for this schedule
            $this->releaseExpiredLocks($schedule->id);

            // Release any previous locks owned by this same hold token that are no longer in selection
            ScheduleSeat::where('schedule_id', $schedule->id)
                ->where('status', 'locked')
                ->where('locked_by_token', $token)
                ->whereNotIn('seat_code', $seatCodes)
                ->update([
                    'status' => 'available',
                    'locked_by_token' => null,
                    'locked_until' => null,
                ]);

            $seats = ScheduleSeat::where('schedule_id', $schedule->id)
                ->whereIn('seat_code', $seatCodes)
                ->lockForUpdate()
                ->get();

            if ($seats->count() !== count($seatCodes)) {
                throw new RuntimeException('One or more selected seats do not exist on this vehicle.');
            }

            foreach ($seats as $seat) {
                $isOwnedByCaller = $seat->status === 'locked' && $seat->locked_by_token === $token;
                if ($seat->status !== 'available' && !$isOwnedByCaller) {
                    throw new RuntimeException("Seat {$seat->seat_code} is no longer available.");
                }
            }

            ScheduleSeat::whereIn('id', $seats->pluck('id'))
                ->update([
                    'status' => 'locked',
                    'locked_by_token' => $token,
                    'locked_until' => $lockedUntil,
                ]);

            return [
                'lock_token' => $token,
                'locked_until' => $lockedUntil->toIso8601String(),
                'seat_codes' => $seatCodes,
            ];
        });
    }

    public function releaseByToken(int $scheduleId, string $token): int
    {
        return ScheduleSeat::where('schedule_id', $scheduleId)
            ->where('status', 'locked')
            ->where('locked_by_token', $token)
            ->update([
                'status' => 'available',
                'locked_by_token' => null,
                'locked_until' => null,
            ]);
    }
}
