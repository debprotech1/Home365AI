<?php

namespace App\Models;

class AgentRun extends BaseDomainModel
{
    protected $table = 'agent_runs';

    protected $casts = [
        'mutated' => 'boolean',
        'steps' => 'array',
    ];
}
