<?php

namespace App\Models;

class GeoArea extends BaseDomainModel
{
    protected $table = 'geo_areas';

    protected $casts = [
        'lat' => 'float',
        'lng' => 'float',
    ];
}
