<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleSeat extends Model
{
    protected $fillable = [
        'vehicle_id',
        'seat_code',
        'seat_label',
        'row_index',
        'col_index',
        'seat_type',
        'is_bookable',
        'extra_fare',
    ];

    protected function casts(): array
    {
        return [
            'is_bookable' => 'boolean',
            'extra_fare' => 'decimal:2',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
