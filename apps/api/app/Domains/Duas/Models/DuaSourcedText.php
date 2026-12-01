<?php

declare(strict_types=1);

namespace App\Domains\Duas\Models;

use Database\Factories\DuaSourcedTextFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** @use HasFactory<DuaSourcedTextFactory> */
final class DuaSourcedText extends Model
{
    /** @use HasFactory<DuaSourcedTextFactory> */
    use HasFactory;

    protected $table = 'dua_sourced_texts';

    public $incrementing = false;

    public $timestamps = false;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'excerpt_segments' => 'array',
            'imported_at' => 'immutable_datetime',
        ];
    }

    protected static function newFactory(): DuaSourcedTextFactory
    {
        return DuaSourcedTextFactory::new();
    }
}
