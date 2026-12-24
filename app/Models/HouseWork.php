<?php

namespace App\Models;

class HouseWork extends BaseDomainModel
{
    protected $table = 'house_works';

    protected $casts = [
        'estimated_cost' => 'float',
        'completed' => 'boolean',
    ];
}
