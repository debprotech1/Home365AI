<?php

namespace App\Models;

class SavingsGoal extends BaseDomainModel
{
    protected $table = 'savings_goals';

    protected $casts = [
        'target_amount' => 'float',
        'current_amount' => 'float',
        'monthly_contribution' => 'float',
    ];
}
