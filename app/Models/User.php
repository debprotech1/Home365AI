<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    protected $fillable = [
        'public_id',
        'name',
        'email',
        'password',
        'household_name',
        'user_type',
        'residency_type',
        'postcode',
        'town',
        'whatsapp_number',
        'membership_tier',
        'billing_cycle',
        'suspended',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'suspended' => 'boolean',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->user_type === 'admin';
    }

    public function toApiArray(): array
    {
        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'email' => $this->email,
            'householdName' => $this->household_name,
            'userType' => $this->user_type,
            'residencyType' => $this->residency_type,
            'postcode' => $this->postcode,
            'town' => $this->town,
            'whatsappNumber' => $this->whatsapp_number,
            'membershipTier' => $this->membership_tier,
            'billingCycle' => $this->billing_cycle,
            'suspended' => (bool) $this->suspended,
            'createdAt' => $this->created_at?->toIso8601String() ?? now()->toIso8601String(),
        ];
    }
}
