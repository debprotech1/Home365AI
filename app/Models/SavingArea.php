<?php

namespace App\Models;

class SavingArea extends BaseDomainModel
{
    protected $table = 'saving_areas';

    protected $casts = [
        'checklist' => 'array',
    ];
}
