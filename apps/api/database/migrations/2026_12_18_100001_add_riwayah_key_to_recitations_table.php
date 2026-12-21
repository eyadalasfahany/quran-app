<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ADR 0124 decision 11: the riwayah of a recitation, the key of its mushaf and timing table (the same keys as
 * svg_mushafs.key). Existing rows (QF, MP3Quran, Way2Quran) are hafs; the default keeps QF sync, which does not
 * set the column, at hafs too.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recitations', function (Blueprint $table): void {
            $table->string('riwayah_key', 16)->nullable()->default('hafs')->after('qirat');
        });

        DB::table('recitations')->whereNull('riwayah_key')->update(['riwayah_key' => 'hafs']);
    }

    public function down(): void
    {
        Schema::table('recitations', function (Blueprint $table): void {
            $table->dropColumn('riwayah_key');
        });
    }
};
