<?php

namespace App\Models;

class ServiceProvider extends BaseDomainModel
{
    protected $table = 'service_providers';

    protected $casts = [
        'rating' => 'float',
        'review_count' => 'integer',
        'starting_price' => 'float',
        'reviews' => 'array',
        'warranty_partner' => 'boolean',
        'accepting_jobs' => 'boolean',
        'featured' => 'boolean',
    ];
}
