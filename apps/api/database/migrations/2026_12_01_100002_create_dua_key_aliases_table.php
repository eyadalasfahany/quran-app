<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// ADR 0105 (plan docs/plans/duas-v2.md, step 6): an old favourite key points at its new dua_key.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dua_key_aliases', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->foreignId('resource_id');
            $table->string('old_key', 191);
            $table->string('new_key', 191);

            $table->primary(['resource_id', 'old_key']);
            $table->index(['resource_id', 'new_key'], 'dua_key_aliases_new_key_index');
            $table->foreign('resource_id')->references('id')->on('resources')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dua_key_aliases');
    }
};
