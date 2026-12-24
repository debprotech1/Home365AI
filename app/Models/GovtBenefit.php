<?php

namespace App\Models;

class GovtBenefit extends BaseDomainModel
{
    protected $table = 'govt_benefits';

    protected $casts = [
        'estimated_yearly_value' => 'float',
    ];
}
