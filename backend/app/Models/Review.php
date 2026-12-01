<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Review extends Model
{
    protected $fillable = [
        'booking_id',
        'customer_id',
        'route_id',
        'passenger_name',
        'city',
        'rating',
        'comment',
        'is_approved',
    ];

    protected function casts(): array
    {
        return ['is_approved' => 'boolean'];
    }

    public function route(): BelongsTo
    {
        return $this->belongsTo(Route::class);
    }
}
