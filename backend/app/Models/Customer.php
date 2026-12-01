<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model
{
    protected $fillable = [
        'user_id',
        'full_name',
        'phone',
        'email',
        'emergency_contact',
        'default_pickup_stop',
        'referral_code',
        'referred_by',
        'is_blocked',
    ];

    protected function casts(): array
    {
        return ['is_blocked' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function savedPassengers(): HasMany
    {
        return $this->hasMany(SavedPassenger::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }
}
