<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{
    protected $fillable = [
        'registration_number',
        'model',
        'vehicle_type',
        'seat_capacity',
        'has_ac',
        'seat_layout_config',
        'photo_url',
        'amenities',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'has_ac' => 'boolean',
            'seat_layout_config' => 'array',
            'amenities' => 'array',
        ];
    }

    public function seats(): HasMany
    {
        return $this->hasMany(VehicleSeat::class)->orderBy('row_index')->orderBy('col_index');
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }
}
