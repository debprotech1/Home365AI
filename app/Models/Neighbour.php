<?php

namespace App\Models;

class Neighbour extends BaseDomainModel
{
    protected $table = 'neighbours';

    protected $casts = [
        'interests' => 'array',
        'mutual_count' => 'integer',
    ];
}
