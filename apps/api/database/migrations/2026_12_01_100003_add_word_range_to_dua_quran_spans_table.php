<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// ADR 0105 (plan docs/plans/duas-v2.md, step 6). Same meaning as the Azkar word range (ADR 0093): null means whole verses.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('dua_quran_spans', function (Blueprint $table): void {
            $table->unsignedSmallInteger('word_from')->nullable()->after('verse_to');
            $table->unsignedSmallInteger('word_to')->nullable()->after('word_from');
        });
    }

    public function down(): void
    {
        Schema::table('dua_quran_spans', function (Blueprint $table): void {
            $table->dropColumn(['word_from', 'word_to']);
        });
    }
};
