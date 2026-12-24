<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

class PortalSetting extends Model
{
    protected $table = 'portal_settings';

    protected $primaryKey = 'key';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['key', 'value', 'is_encrypted'];

    protected $casts = [
        'is_encrypted' => 'boolean',
    ];

    public static function getJson(string $key, mixed $default = null): mixed
    {
        try {
            $row = static::find($key);
        } catch (\Throwable) {
            return $default;
        }
        if (! $row || $row->value === null) {
            return $default;
        }
        $raw = $row->value;
        if ($row->is_encrypted) {
            try {
                $raw = Crypt::decryptString($raw);
            } catch (\Throwable) {
                return $default;
            }
        }
        $decoded = json_decode($raw, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $default;
    }

    public static function setJson(string $key, mixed $value, bool $encrypt = false): void
    {
        $encoded = json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        static::updateOrCreate(
            ['key' => $key],
            [
                'value' => $encrypt ? Crypt::encryptString($encoded) : $encoded,
                'is_encrypted' => $encrypt,
            ]
        );
    }
}
