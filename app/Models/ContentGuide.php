<?php

namespace App\Models;

class ContentGuide extends BaseDomainModel
{
    protected $table = 'content_guides';

    protected $casts = [
        'key_facts' => 'array',
        'sections' => 'array',
        'faqs' => 'array',
    ];
}
