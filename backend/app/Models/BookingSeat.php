<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BookingSeat extends Model
{
    protected $fillable = ['booking_id', 'schedule_seat_id', 'seat_code', 'fare'];

    protected function casts(): array
    {
        return ['fare' => 'decimal:2'];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function scheduleSeat(): BelongsTo
    {
        return $this->belongsTo(ScheduleSeat::class);
    }
}
