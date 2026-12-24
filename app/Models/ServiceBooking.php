<?php

namespace App\Models;

class ServiceBooking extends BaseDomainModel
{
    protected $table = 'service_bookings';

    protected $casts = [
        'deposit_paid' => 'boolean',
    ];
}
