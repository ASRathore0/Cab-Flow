<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Schedule extends Model
{
    protected $fillable = [
        'route_id',
        'vehicle_id',
        'driver_id',
        'departure_date',
        'departure_time',
        'arrival_time',
        'fare_per_seat',
        'seat_capacity',
        'is_recurring',
        'recurrence_days',
        'booking_closed',
        'status',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'departure_date' => 'date:Y-m-d',
            'fare_per_seat' => 'decimal:2',
            'is_recurring' => 'boolean',
            'recurrence_days' => 'array',
            'booking_closed' => 'boolean',
        ];
    }

    public function route(): BelongsTo
    {
        return $this->belongsTo(Route::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function scheduleSeats(): HasMany
    {
        return $this->hasMany(ScheduleSeat::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function tripUpdates(): HasMany
    {
        return $this->hasMany(TripUpdate::class)->latest();
    }
}
