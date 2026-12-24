<?php

namespace App\Models;

class Discussion extends BaseDomainModel
{
    protected $table = 'discussions';

    protected $casts = [
        'upvotes' => 'integer',
        'upvoted' => 'boolean',
        'replies' => 'array',
    ];
}
