<?php

namespace App\Models;

class JobLossChecklistItem extends BaseDomainModel
{
    protected $table = 'job_loss_checklist_items';

    protected $casts = [
        'completed' => 'boolean',
    ];
}
