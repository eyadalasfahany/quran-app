<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prayer_fiqh_references', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->unsignedInteger('id');
            $table->unsignedInteger('item_id');
            $table->unsignedTinyInteger('position');
            $table->string('label_ar', 200);
            $table->string('label_en', 200);
            $table->text('quote_ar')->charset('utf8mb4')->collation('utf8mb4_0900_bin')->nullable();
            $table->text('quote_en')->charset('utf8mb4')->collation('utf8mb4_0900_ai_ci')->nullable();

            $table->primary(['resource_id', 'id']);
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
            $table->index(['resource_id', 'item_id'], 'prayer_fiqh_references_item_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prayer_fiqh_references');
    }
};
