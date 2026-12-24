<?php

namespace App\Models;

class ChildProfile extends BaseDomainModel
{
    protected $table = 'children';

    protected $casts = [
        'age' => 'integer',
        'reward_stars' => 'integer',
        'clubs' => 'array',
        'achievements' => 'array',
        'redeemed_rewards' => 'array',
    ];
}
