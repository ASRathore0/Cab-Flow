<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Cancellation extends Model
{
    protected $fillable = [
        'booking_id',
        'requested_by_user_id',
        'reason',
        'cancellation_fee',
        'refund_amount',
        'status',
        'admin_note',
        'approved_by',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'cancellation_fee' => 'decimal:2',
            'refund_amount' => 'decimal:2',
            'approved_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function refund(): HasOne
    {
        return $this->hasOne(Refund::class);
    }
}
