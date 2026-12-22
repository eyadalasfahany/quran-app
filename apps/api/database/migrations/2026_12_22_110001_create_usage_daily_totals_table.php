<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Daily totals of the readers' reports (ADR 0137). One row per day, platform, proof and metric, added up on arrival.
 * No row ever holds one reader: no install id, key id, proof, pass or address.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usage_daily_totals', function (Blueprint $table): void {
            $table->id();
            $table->date('date');
            $table->string('platform', 10);
            $table->boolean('proven');
            $table->string('metric', 40);
            $table->unsignedBigInteger('value')->default(0);
            $table->unsignedInteger('reports')->default(0);
            $table->timestamps(6);

            $table->unique(['date', 'platform', 'proven', 'metric'], 'usage_daily_totals_day_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('usage_daily_totals');
    }
};
