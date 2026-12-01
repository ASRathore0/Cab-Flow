<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RouteStop extends Model
{
    protected $fillable = [
        'route_id',
        'stop_name',
        'city',
        'stop_order',
        'arrival_offset_minutes',
        'fare_from_origin',
        'fare_to_destination',
        'latitude',
        'longitude',
        'landmark',
        'is_pickup',
        'is_drop',
    ];

    protected function casts(): array
    {
        return [
            'fare_from_origin' => 'decimal:2',
            'fare_to_destination' => 'decimal:2',
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'is_pickup' => 'boolean',
            'is_drop' => 'boolean',
        ];
    }

    public function route(): BelongsTo
    {
        return $this->belongsTo(Route::class);
    }
}
