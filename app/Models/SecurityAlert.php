<?php

namespace App\Models;

class SecurityAlert extends BaseDomainModel
{
    protected $table = 'security_alerts';

    protected $casts = [
        'verified' => 'boolean',
        'confirmations' => 'integer',
        'confirmed' => 'boolean',
    ];
}
