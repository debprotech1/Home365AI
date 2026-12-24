<?php

namespace App\Models;

class AgentRule extends BaseDomainModel
{
    protected $table = 'agent_rules';

    protected $casts = [
        'enabled' => 'boolean',
    ];
}
