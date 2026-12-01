<?php

declare(strict_types=1);

namespace App\Domains\Duas\Models;

use Database\Factories\DuaKeyAliasFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** @use HasFactory<DuaKeyAliasFactory> */
final class DuaKeyAlias extends Model
{
    /** @use HasFactory<DuaKeyAliasFactory> */
    use HasFactory;

    protected $table = 'dua_key_aliases';

    public $incrementing = false;

    public $timestamps = false;

    protected static function newFactory(): DuaKeyAliasFactory
    {
        return DuaKeyAliasFactory::new();
    }
}
