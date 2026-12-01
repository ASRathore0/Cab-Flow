<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScheduleSeat extends Model
{
    protected $fillable = [
        'schedule_id',
        'vehicle_seat_id',
        'seat_code',
        'status',
        'locked_by_token',
        'locked_until',
        'booking_id',
    ];

    protected function casts(): array
    {
        return [
            'locked_until' => 'datetime',
        ];
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(Schedule::class);
    }

    public function vehicleSeat(): BelongsTo
    {
        return $this->belongsTo(VehicleSeat::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
