<?php

namespace App\Models;

class SavingsTip extends BaseDomainModel
{
    protected $table = 'savings_tips';

    protected $casts = [
        'estimated_yearly_saving' => 'float',
        'applied' => 'boolean',
    ];
}
