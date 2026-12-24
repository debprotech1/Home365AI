<?php

namespace App\Models;

class MembershipPlan extends BaseDomainModel
{
    protected $table = 'membership_plans';

    protected $casts = [
        'monthly_price' => 'float',
        'annual_price' => 'float',
        'features' => 'array',
    ];
}
