<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ADR 0140: the quiz questions (contract: quiz_questions). `text` is source text, stored byte for byte in the binary
 * collation; `text_search` is the derived normalised form. question_key is permanent: phones store it, so it is a
 * bounded string here (MySQL cannot index unbounded text in a unique key).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quiz_questions', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->string('question_key', 64);
            $table->unsignedInteger('category_id');
            $table->unsignedTinyInteger('difficulty');
            $table->text('text')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->text('text_search');
            $table->string('verse_key', 7)->nullable();
            $table->text('explanation')->nullable();
            $table->text('explanation_source')->nullable();

            $table->primary(['resource_id', 'id']);
            $table->unique(['resource_id', 'question_key'], 'quiz_questions_key_unique');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_questions');
    }
};
