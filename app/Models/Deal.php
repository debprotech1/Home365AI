<?php

namespace App\Models;

class Deal extends BaseDomainModel
{
    protected $table = 'deals';

    protected $casts = [
        'estimated_saving' => 'float',
        'claims' => 'integer',
    ];
}
