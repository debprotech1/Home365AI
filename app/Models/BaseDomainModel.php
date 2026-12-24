<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

abstract class BaseDomainModel extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $guarded = [];

    /**
     * Map snake_case DB column names to specific camelCase API keys where needed.
     *
     * @var array<string, string>
     */
    protected array $apiColumnMap = [
        'created_at_iso' => 'createdAt',
        'updated_at_iso' => 'updatedAt',
        'trigger_text' => 'trigger',
    ];

    public function toApiArray(): array
    {
        $attrs = $this->toArray();
        unset($attrs['created_at'], $attrs['updated_at']);

        $result = [];
        foreach ($attrs as $key => $val) {
            $apiKey = $this->apiColumnMap[$key] ?? Str::camel($key);
            if ($val === null && in_array($apiKey, ['notes', 'description', 'summary', 'receiptNote', 'bio'], true)) {
                $val = '';
            }
            $result[$apiKey] = $val;
        }

        return $result;
    }

    public static function allApi(?string $orderBy = null, string $direction = 'desc'): array
    {
        $query = static::query();
        if ($orderBy) {
            $query->orderBy($orderBy, $direction);
        }

        return $query->get()->map(fn (self $m) => $m->toApiArray())->values()->all();
    }
}
