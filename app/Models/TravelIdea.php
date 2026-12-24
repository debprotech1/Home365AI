<?php

namespace App\Models;

class TravelIdea extends BaseDomainModel
{
    protected $table = 'travel_ideas';

    protected $casts = [
        'estimated_budget' => 'float',
        'saved' => 'boolean',
        'highlights' => 'array',
    ];
}
