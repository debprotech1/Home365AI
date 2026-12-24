<?php

namespace App\Models;

class Listing extends BaseDomainModel
{
    protected $table = 'listings';

    protected $casts = [
        'price' => 'float',
        'saved' => 'boolean',
        'verified' => 'boolean',
        'featured' => 'boolean',
        'specs' => 'array',
        'inquiries' => 'integer',
        'gallery' => 'array',
    ];
}
