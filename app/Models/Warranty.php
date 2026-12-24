<?php

namespace App\Models;

class Warranty extends BaseDomainModel
{
    protected $table = 'warranties';

    protected $casts = [
        'warranty_years' => 'integer',
        'auto_assign_enabled' => 'boolean',
        'auto_assign_days_before' => 'integer',
    ];
}
