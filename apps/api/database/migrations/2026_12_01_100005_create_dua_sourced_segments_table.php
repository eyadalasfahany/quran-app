<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// ADR 0105 addendum (step 7, Quran quotes inside a dua). Ordered segments of a sourced dua: `text` segments are
// byte-exact source text, `quran` segments carry a verse span (and word range) rendered from our Quran text.
// Separate from azkar_segments on purpose: the Duas pack must not change the Azkar tables or their pack.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dua_sourced_segments', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('item_id');
            $table->unsignedInteger('position');
            $table->string('kind', 16);
            $table->mediumText('text_ar')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->unsignedInteger('quran_surah')->nullable();
            $table->unsignedInteger('quran_verse_from')->nullable();
            $table->unsignedInteger('quran_verse_to')->nullable();
            $table->unsignedSmallInteger('word_from')->nullable();
            $table->unsignedSmallInteger('word_to')->nullable();

            $table->primary(['resource_id', 'item_id', 'position']);
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dua_sourced_segments');
    }
};
