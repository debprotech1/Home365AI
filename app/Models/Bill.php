<?php

namespace App\Models;

class Bill extends BaseDomainModel
{
    protected $table = 'bills';

    protected $casts = [
        'monthly_amount' => 'float',
        'due_day' => 'integer',
        'auto_pay' => 'boolean',
        'potential_saving_yearly' => 'float',
    ];
}
