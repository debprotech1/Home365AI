<?php

namespace App\Models;

class Payment extends BaseDomainModel
{
    protected $table = 'payments';

    protected $casts = [
        'amount' => 'float',
        'fulfilled' => 'boolean',
    ];
}
