<?php

namespace App\Models;

class LatestUpdate extends BaseDomainModel
{
    protected $table = 'latest_updates';

    protected $casts = [
        'read' => 'boolean',
    ];
}
