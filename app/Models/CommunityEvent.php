<?php

namespace App\Models;

class CommunityEvent extends BaseDomainModel
{
    protected $table = 'community_events';

    protected $casts = [
        'attendees' => 'integer',
    ];
}
