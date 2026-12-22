<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * How many readers earned each badge, per day, platform and proof (ADR 0137). One row per badge and day, never one per
 * reader. Nothing links two badges to one reader.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usage_badge_totals', function (Blueprint $table): void {
            $table->id();
            $table->date('date');
            $table->string('platform', 10);
            $table->boolean('proven');
            $table->string('badge_id', 64);
            $table->unsignedInteger('earned')->default(0);
            $table->timestamps(6);

            $table->unique(['date', 'platform', 'proven', 'badge_id'], 'usage_badge_totals_day_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('usage_badge_totals');
    }
};
