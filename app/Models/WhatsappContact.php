<?php

namespace App\Models;

class WhatsappContact extends BaseDomainModel
{
    protected $table = 'whatsapp_contacts';

    protected $casts = [
        'group' => 'boolean',
        'tags' => 'array',
    ];
}
