<?php

namespace App\Models;

class ConsumerRight extends BaseDomainModel
{
    protected $table = 'consumer_rights';

    protected $casts = [
        'key_rights' => 'array',
    ];
}
