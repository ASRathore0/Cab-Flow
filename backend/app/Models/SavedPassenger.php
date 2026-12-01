<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedPassenger extends Model
{
    protected $fillable = ['customer_id', 'name', 'age', 'gender', 'phone'];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
