<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prayer_fiqh_topics', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->string('slug', 64);
            $table->unsignedTinyInteger('position');
            $table->string('title_ar', 200);
            $table->string('title_en', 200);
            $table->text('summary_ar')->nullable();
            $table->text('summary_en')->nullable();

            $table->primary(['resource_id', 'id']);
            $table->unique(['resource_id', 'slug'], 'prayer_fiqh_topics_resource_slug_unique');
            $table->unique(['resource_id', 'position'], 'prayer_fiqh_topics_resource_position_unique');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prayer_fiqh_topics');
    }
};
