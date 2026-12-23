<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prayer_fiqh_items', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->unsignedInteger('topic_id');
            $table->string('slug', 64);
            $table->unsignedSmallInteger('position');
            $table->string('kind', 16);
            $table->unsignedInteger('parent_item_id')->nullable();
            $table->string('title_ar', 200)->nullable();
            $table->string('title_en', 200)->nullable();
            $table->mediumText('body_ar')->charset('utf8mb4')->collation('utf8mb4_0900_bin');
            $table->mediumText('body_en')->charset('utf8mb4')->collation('utf8mb4_0900_ai_ci');

            $table->primary(['resource_id', 'id']);
            $table->unique(['resource_id', 'slug'], 'prayer_fiqh_items_resource_slug_unique');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
            $table->index(['resource_id', 'topic_id'], 'prayer_fiqh_items_topic_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prayer_fiqh_items');
    }
};
