<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PricingRule extends Model
{
    protected $fillable = [
        'route_id',
        'pickup_stop_id',
        'drop_stop_id',
        'name',
        'rule_type',
        'fare_override',
        'discount_percent',
        'discount_flat',
        'promo_code',
        'min_seats',
        'valid_from',
        'valid_until',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'fare_override' => 'decimal:2',
            'discount_percent' => 'decimal:2',
            'discount_flat' => 'decimal:2',
            'valid_from' => 'date:Y-m-d',
            'valid_until' => 'date:Y-m-d',
            'is_active' => 'boolean',
        ];
    }

    public function route(): BelongsTo
    {
        return $this->belongsTo(Route::class);
    }
}
