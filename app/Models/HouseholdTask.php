<?php

namespace App\Models;

class HouseholdTask extends BaseDomainModel
{
    protected $table = 'household_tasks';

    protected $casts = [
        'completed' => 'boolean',
        'stars' => 'integer',
    ];
}
