<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('word_meanings', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->unsignedInteger('verse_id');
            $table->unsignedSmallInteger('ordinal');
            $table->unsignedInteger('first_verse_id');
            $table->unsignedSmallInteger('first_position');
            $table->unsignedInteger('last_verse_id');
            $table->unsignedSmallInteger('last_position');
            $table->text('word')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->text('meaning')->charset('utf8mb4')->collation('utf8mb4_0900_bin');

            $table->primary(['resource_id', 'id']);
            $table->index(['resource_id', 'verse_id'], 'word_meanings_verse_index');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('word_meanings');
    }
};
