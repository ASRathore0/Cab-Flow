<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationLog extends Model
{
    protected $table = 'notifications';

    protected $fillable = [
        'user_id',
        'booking_id',
        'channel',
        'event_type',
        'recipient',
        'subject',
        'body',
        'status',
        'provider_response',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'provider_response' => 'array',
            'sent_at' => 'datetime',
        ];
    }
}
