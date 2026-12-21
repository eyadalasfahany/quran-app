<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ADR 0124 decision 12: the timings of a riwayah other than Hafs, keyed by the riwayah's own (chapter, ayah). Ayah 0 is the
 * unnumbered basmala of a riwayah that has one. The set row is taybah_timing_sets, shared with taybah_recitation_timings.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('taybah_riwayah_timings', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->unsignedBigInteger('recitation_id');
            $table->unsignedTinyInteger('chapter_id');
            $table->unsignedSmallInteger('ayah');
            $table->unsignedInteger('start_ms');
            $table->unsignedInteger('end_ms');
            $table->json('segments')->nullable();

            $table->primary(['recitation_id', 'chapter_id', 'ayah']);
            $table->foreign('recitation_id')->references('id')->on('recitations')->cascadeOnDelete();
        });

        DB::statement('alter table `taybah_riwayah_timings` add constraint `taybah_riwayah_timings_start_before_end` check (`start_ms` < `end_ms`)');
    }

    public function down(): void
    {
        Schema::dropIfExists('taybah_riwayah_timings');
    }
};
