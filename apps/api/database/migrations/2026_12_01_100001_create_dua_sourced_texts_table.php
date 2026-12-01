<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// ADR 0105 (plan docs/plans/duas-v2.md, step 6). A dua text taken from a source (Masnun, Sunnah hisn, HadeethEnc excerpt).
// text_ar_raw is the source bytes (server only); text_ar is the display text; both are byte-for-byte source text.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dua_sourced_texts', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('item_id');
            $table->string('origin', 16);
            $table->mediumText('text_ar_raw')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->mediumText('text_ar')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->mediumText('instruction_ar')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->mediumText('text_en')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->mediumText('reference')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->mediumText('reference_raw')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->mediumText('text_search');
            $table->foreignId('source_id');
            $table->string('source_key', 96);
            $table->char('source_text_sha256', 64);
            $table->char('excerpt_sha256', 64)->nullable();
            $table->json('excerpt_segments')->nullable();
            $table->string('source_version', 64);
            $table->dateTime('imported_at', 6);

            $table->primary(['resource_id', 'item_id']);
            $table->unique(['source_id', 'source_key'], 'dua_sourced_texts_source_key_unique');
            $table->index(['resource_id', 'origin'], 'dua_sourced_texts_origin_index');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
            $table->foreign('source_id')->references('id')->on('content_sources')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dua_sourced_texts');
    }
};
