<?php

namespace App\Services;

use App\Models\AdminAuditLog;
use App\Models\BaseDomainModel;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PortalHelpers
{
    public static function makeId(string $prefix): string
    {
        return $prefix.'-'.substr(str_replace('-', '', (string) Str::uuid()), 0, 10);
    }

    public static function cleanString(mixed $val, int $max = 300): string
    {
        return Str::limit(trim((string) ($val ?? '')), $max, '');
    }

    public static function normalizeUserType(?string $raw, bool $allowAdmin = false): string
    {
        $val = strtolower(trim((string) $raw));
        if ($allowAdmin && $val === 'admin') {
            return 'admin';
        }
        if ($val === 'local_trader' || $val === 'trader') {
            return 'local_trader';
        }

        return 'member';
    }

    public static function buildWaLink(string $phone, string $message): string
    {
        $digits = preg_replace('/[^\d]/', '', $phone) ?: '447700900123';

        return 'https://wa.me/'.$digits.'?text='.rawurlencode($message);
    }

    /**
     * @param  class-string<BaseDomainModel>  $modelClass
     */
    public static function uniqueSlug(string $modelClass, string $source, ?string $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'item';
        $candidate = $base;
        $n = 2;
        while (
            $modelClass::query()
                ->where('slug', $candidate)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $candidate = "{$base}-{$n}";
            $n++;
        }

        return $candidate;
    }

    public static function logAdminAction(?Request $request, string $action, string $summary): AdminAuditLog
    {
        $actor = $request?->user()?->email ?? 'admin@home365.uk';

        return AdminAuditLog::create([
            'id' => self::makeId('aud'),
            'actor' => $actor,
            'action' => $action,
            'summary' => self::cleanString($summary, 400),
            'created_at_iso' => now()->toIso8601String(),
        ]);
    }
}
