<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ADR 0140: the three options of each question (contract: quiz_options). `text` is source text, stored byte for byte. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quiz_options', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->unsignedInteger('question_id');
            $table->unsignedTinyInteger('position');
            $table->text('text')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->unsignedTinyInteger('is_right');

            $table->primary(['resource_id', 'id']);
            $table->index(['resource_id', 'question_id'], 'quiz_options_question_index');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_options');
    }
};
