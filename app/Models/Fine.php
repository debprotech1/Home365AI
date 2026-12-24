<?php

namespace App\Models;

class Fine extends BaseDomainModel
{
    protected $table = 'fines';

    protected $casts = [
        'amount_at_risk' => 'float',
        'discounted_amount' => 'float',
        'whatsapp_alert' => 'boolean',
    ];
}
